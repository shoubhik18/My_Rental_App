import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/employees/[id] - Get individual employee details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');

    if (!id) {
      return NextResponse.json(
        { error: 'Employee ID is required' },
        { status: 400 }
      );
    }

    // Validate user authentication
    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 401 }
      );
    }

    // Check if user has permission to view employees
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can view employee details' },
        { status: 403 }
      );
    }

    // For landlords, first check if they own any apartments
    let apartmentIds: string[] = [];
    if (user_type === 'landlord') {
      const { data: landlordApartments } = await supabase
        .from('apartments')
        .select('id')
        .eq('landlord_id', user_id);

      if (landlordApartments && landlordApartments.length > 0) {
        apartmentIds = landlordApartments.map(apt => apt.id);
      } else {
        return NextResponse.json(
          { error: 'Employee not found or access denied' },
          { status: 404 }
        );
      }
    }

    // Build query
    let query = supabase
      .from('employees')
      .select(`
        *,
        apartment:apartments!employees_apartment_id_fkey(
          id,
          name,
          full_address
        )
      `)
      .eq('id', id);

    // For landlords, allow access to employees from their apartments OR unassigned employees
    if (user_type === 'landlord') {
      if (apartmentIds.length > 0) {
        query = query.or(`apartment_id.in.(${apartmentIds.join(',')}),apartment_id.is.null`);
      } else {
        // If landlord has no apartments, only allow access to unassigned employees
        query = query.is('apartment_id', null);
      }
    }

    const { data: employee, error } = await query.single();

    if (error) {
      console.error('Error fetching employee:', error);
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Employee not found' },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { error: 'Failed to fetch employee details' },
        { status: 500 }
      );
    }

    if (!employee) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      );
    }

    // Fetch employee documents
    const { data: documents, error: documentsError } = await supabase
      .from('documents')
      .select('*')
      .eq('entity_type', 'employee')
      .eq('entity_id', id)
      .order('uploaded_at', { ascending: false });

    if (documentsError) {
      console.error('Error fetching employee documents:', documentsError);
    }

    // Transform the data
    const transformedEmployee = {
      id: employee.id,
      employee_id: employee.employee_id,
      full_name: employee.full_name,
      email: employee.email,
      phone_number: employee.phone_number,
      status: employee.status,
      shift_timings: employee.shift_timings,
      role: employee.role,
      joining_date: employee.joining_date,
      salary: employee.salary,
      address: employee.address,
      emergency_contact_name: employee.emergency_contact_name,
      emergency_contact_number: employee.emergency_contact_number,
      apartment: employee.apartment ? {
        id: employee.apartment.id,
        name: employee.apartment.name,
        full_address: employee.apartment.full_address
      } : null,
      documents: documents || []
    };

    return NextResponse.json({
      employee: transformedEmployee
    });

  } catch (error) {
    console.error('Employee details API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/employees/[id] - Update employee details
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // Handle multipart form data for file uploads
    const formData = await request.formData();

    if (!id) {
      return NextResponse.json(
        { error: 'Employee ID is required' },
        { status: 400 }
      );
    }

    // Extract text fields
    const employee_id = formData.get('employee_id') as string;
    const full_name = formData.get('full_name') as string;
    const status = formData.get('status') as string || 'active';
    const shift_timings = formData.get('shift_timings') as string;
    const role = formData.get('role') as string;
    const email = formData.get('email') as string;
    const phone_number = formData.get('phone_number') as string;
    const joining_date = formData.get('joining_date') as string;
    const salary = parseFloat(formData.get('salary') as string) || 0;
    const address = formData.get('address') as string;
    const emergency_contact_name = formData.get('emergency_contact_name') as string;
    const emergency_contact_number = formData.get('emergency_contact_number') as string;
    const apartment_id = formData.get('apartment_id') as string;
    const user_id = formData.get('user_id') as string;
    const user_type = formData.get('user_type') as string;

    // Validation (email is optional)
    if (!employee_id || !full_name || !role || !phone_number || !emergency_contact_name || !emergency_contact_number || !user_id || !user_type) {
      return NextResponse.json(
        { error: 'Employee ID, full name, role, phone number, emergency contact details, user_id, and user_type are required' },
        { status: 400 }
      );
    }

    // Validate email format if provided
    if (email && email.trim() && !/\S+@\S+\.\S+/.test(email.trim())) {
      return NextResponse.json(
        { error: 'Please enter a valid email address' },
        { status: 400 }
      );
    }

    // Validate role
    const validRoles = ['watchman', 'security', 'maintenance', 'cleaner', 'manager'];
    if (!validRoles.includes(role)) {
      return NextResponse.json(
        { error: `Role must be one of: ${validRoles.join(', ')}` },
        { status: 400 }
      );
    }

    // Check if user has permission to update employees
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can update employees' },
        { status: 403 }
      );
    }

    // For landlords, ensure they can only update employees from their apartments (if apartment is assigned)
    if (user_type === 'landlord' && apartment_id) {
      const { data: apartment } = await supabase
        .from('apartments')
        .select('landlord_id')
        .eq('id', apartment_id)
        .single();

      if (!apartment || apartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only update employees in your own apartments' },
          { status: 403 }
        );
      }
    }

    // Update employee record
    const updateData: Record<string, unknown> = {
      employee_id,
      full_name,
      status,
      shift_timings: shift_timings || null,
      role,
      email: email?.trim() || null,
      phone_number,
      joining_date: joining_date || null,
      salary: salary || 0,
      address: address || null,
      emergency_contact_name,
      emergency_contact_number
    };

    // Get the current employee data to check previous apartment assignment
    const { data: currentEmployee } = await supabase
      .from('employees')
      .select('apartment_id, role')
      .eq('id', id)
      .single();

    // Handle apartment_id - can be null if employee is not assigned to any apartment
    if (apartment_id && apartment_id.trim() !== '') {
      updateData.apartment_id = apartment_id;
    } else {
      updateData.apartment_id = null;
    }

    const { data: employee, error } = await supabase
      .from('employees')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating employee:', error);
      return NextResponse.json(
        { error: 'Failed to update employee' },
        { status: 500 }
      );
    }

    // Handle watchman assignment - ensure only one watchman/security per apartment
    // The relationship is managed through employees.apartment_id, not apartments.watchman_id
    if (employee && (role === 'watchman' || role === 'security')) {
      // If assigning a watchman/security to an apartment, remove any existing watchman/security from that apartment
      if (apartment_id && apartment_id.trim() !== '') {
        await supabase
          .from('employees')
          .update({ apartment_id: null })
          .eq('apartment_id', apartment_id)
          .in('role', ['watchman', 'security'])
          .neq('id', id); // Don't unassign the current employee being updated
      }
      
      // If unassigning a watchman/security from an apartment, no additional action needed
      // The apartment_id is already set to null in the updateData above
    }

    // Fetch the updated employee with apartment data
    const { data: updatedEmployee, error: fetchError } = await supabase
      .from('employees')
      .select(`
        *,
        apartment:apartments!employees_apartment_id_fkey(
          id,
          name,
          full_address
        )
      `)
      .eq('id', id)
      .single();

    if (fetchError) {
      console.error('Error fetching updated employee:', fetchError);
      return NextResponse.json({
        message: 'Employee updated successfully',
        employee
      });
    }

    // Transform the updated employee data
    const transformedEmployee = {
      id: updatedEmployee.id,
      employee_id: updatedEmployee.employee_id,
      full_name: updatedEmployee.full_name,
      email: updatedEmployee.email,
      phone_number: updatedEmployee.phone_number,
      status: updatedEmployee.status,
      shift_timings: updatedEmployee.shift_timings,
      role: updatedEmployee.role,
      joining_date: updatedEmployee.joining_date,
      salary: updatedEmployee.salary,
      address: updatedEmployee.address,
      emergency_contact_name: updatedEmployee.emergency_contact_name,
      emergency_contact_number: updatedEmployee.emergency_contact_number,
      apartment: updatedEmployee.apartment ? {
        id: updatedEmployee.apartment.id,
        name: updatedEmployee.apartment.name,
        full_address: updatedEmployee.apartment.full_address
      } : null
    };

    return NextResponse.json({
      message: 'Employee updated successfully',
      employee: transformedEmployee
    });

  } catch (error) {
    console.error('Update employee API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}