import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/employees - List employees with optional filtering
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');
    const apartment_id = searchParams.get('apartment_id');
    const status = searchParams.get('status');
    const role = searchParams.get('role');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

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
        { error: 'Only landlords and admins can view employees' },
        { status: 403 }
      );
    }

    let query = supabase
      .from('employees')
      .select(`
        *,
        apartment:apartments!employees_apartment_id_fkey(
          id,
          name,
          category,
          full_address,
          landlord_id
        )
      `, { count: 'exact' });

    // For landlords, show employees from their apartments OR unassigned employees
    if (user_type === 'landlord') {
      // First get all apartment IDs owned by this landlord
      const { data: landlordApartments } = await supabase
        .from('apartments')
        .select('id')
        .eq('landlord_id', user_id);

      if (landlordApartments && landlordApartments.length > 0) {
        const apartmentIds = landlordApartments.map(apt => apt.id);
        // Show employees assigned to landlord's apartments OR unassigned employees
        query = query.or(`apartment_id.in.(${apartmentIds.join(',')}),apartment_id.is.null`);
      } else {
        // If landlord has no apartments, show only unassigned employees
        query = query.is('apartment_id', null);
      }
    }

    // Apply additional filters
    if (apartment_id) {
      query = query.eq('apartment_id', apartment_id);
    }
    if (status) {
      query = query.eq('status', status);
    }
    if (role) {
      // Support comma-separated roles (e.g., "watchman,security")
      const roles = role.split(',').map(r => r.trim());
      if (roles.length === 1) {
        query = query.eq('role', roles[0]);
      } else {
        query = query.in('role', roles);
      }
    }

    // Apply pagination
    query = query.range(offset, offset + limit - 1);

    const { data: employees, error, count } = await query;

    if (error) {
      console.error('Error fetching employees:', error);
      return NextResponse.json(
        { error: 'Failed to fetch employees' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      employees: employees || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit)
      }
    });

  } catch (error) {
    console.error('Employees API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/employees - Create new employee (landlords and admins only)
export async function POST(request: NextRequest) {
  try {
    // Handle multipart form data for file uploads
    const formData = await request.formData();
    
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
    
    // Handle ID proof file
    const id_proof = formData.get('id_proof') as File;

    // Validation (email is optional)
    if (!employee_id || !full_name || !role || !phone_number || !joining_date || !emergency_contact_name || !emergency_contact_number || !user_id || !user_type) {
      return NextResponse.json(
        { error: 'Employee ID, full name, role, phone number, joining date, emergency contact details, user_id, and user_type are required' },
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

    if (!id_proof || id_proof.size === 0) {
      return NextResponse.json(
        { error: 'ID proof document is required' },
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

    // Check if user has permission to create employees
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can create employees' },
        { status: 403 }
      );
    }

    // For landlords, ensure they can only create employees in their own apartments (if apartment is assigned)
    if (user_type === 'landlord' && apartment_id) {
      const { data: apartment } = await supabase
        .from('apartments')
        .select('landlord_id')
        .eq('id', apartment_id)
        .single();

      if (!apartment || apartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only create employees in your own apartments' },
          { status: 403 }
        );
      }
    }

    // Handle ID proof file upload
    let idProofUrl = '';
    if (id_proof && id_proof.size > 0) {
      // Validate file size (10MB limit)
      if (id_proof.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'ID proof file must be less than 10MB' },
          { status: 400 }
        );
      }

      // Upload file to Supabase storage
      const fileName = `employees/${user_id}/${Date.now()}_${id_proof.name}`;
        const { error: fileError } = await supabase.storage
        .from('documents')
        .upload(fileName, id_proof, {
          contentType: id_proof.type,
          cacheControl: '3600'
        });

      if (fileError) {
        console.error('Error uploading ID proof file:', fileError);
        return NextResponse.json(
          { error: 'Failed to upload ID proof file' },
          { status: 500 }
        );
      }

      // Get file public URL
      idProofUrl = supabase.storage
        .from('documents')
        .getPublicUrl(fileName).data.publicUrl;
    }

    // Create employee record
    const { data: employee, error } = await supabase
      .from('employees')
      .insert({
        employee_id,
        full_name,
        status,
        shift_timings: shift_timings || null,
        role,
        email: email?.trim() || null,
        phone_number,
        joining_date: joining_date || null,
        apartment_id: apartment_id || null,
        salary: salary || 0,
        address: address || null,
        emergency_contact_name,
        emergency_contact_number
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating employee:', error);
      return NextResponse.json(
        { error: 'Failed to create employee' },
        { status: 500 }
      );
    }

    // Create document record for ID proof if file was uploaded
    if (idProofUrl) {
      const { error: docError } = await supabase
        .from('documents')
        .insert({
          name: 'Employee ID Proof',
          type: 'id_proof',
          document_url: idProofUrl,
          owner_id: user_id,
          entity_type: 'employee',
          entity_id: employee.id
        });

      if (docError) {
        console.error('Error creating document record:', docError);
        // Don't fail the entire request, just log the error
      }
    }

    return NextResponse.json({
      message: 'Employee created successfully',
      employee
    }, { status: 201 });

  } catch (error) {
    console.error('Create employee API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
