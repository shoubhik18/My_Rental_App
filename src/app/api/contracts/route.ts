import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/contracts - List all contracts with filtering and pagination
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');
    const status = searchParams.get('status');
    const landlord_id = searchParams.get('landlord_id');
    const tenant_id = searchParams.get('tenant_id');
    const flat_id = searchParams.get('flat_id');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const sort_by = searchParams.get('sort_by') || 'created_at';
    const sort_order = searchParams.get('sort_order') || 'desc';

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Build query
    let query = supabase
      .from('tenant_contracts')
      .select(`
        id,
        contract_start_date,
        contract_end_date,
        rent_amount,
        advance_received,
        security_deposit,
        rent_increment_percentage,
        last_rent_increment_date,
        status,
        created_at,
        updated_at,
        tenant:user_profiles!tenant_contracts_tenant_id_fkey(
          id,
          full_name,
          email,
          phone_number
        ),
        flat:flats!tenant_contracts_flat_id_fkey(
          id,
          number,
          bhk,
          floor,
          apartment:apartments!flats_apartment_id_fkey(
            id,
            name,
            full_address
          )
        ),
        landlord:user_profiles!tenant_contracts_landlord_id_fkey(
          id,
          full_name,
          email,
          phone_number
        )
      `);

    // Apply filters based on user type
    if (user_type === 'landlord') {
      query = query.eq('landlord_id', user_id);
    } else if (user_type === 'tenant') {
      query = query.eq('tenant_id', user_id);
    } else if (user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Invalid user type' },
        { status: 400 }
      );
    }

    // Apply additional filters
    if (status) {
      query = query.eq('status', status);
    }
    if (landlord_id) {
      query = query.eq('landlord_id', landlord_id);
    }
    if (tenant_id) {
      query = query.eq('tenant_id', tenant_id);
    }
    if (flat_id) {
      query = query.eq('flat_id', flat_id);
    }

    // Apply sorting
    query = query.order(sort_by, { ascending: sort_order === 'asc' });

    // Apply pagination
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

    const { data: contracts, error, count } = await query;

    if (error) {
      console.error('Error fetching contracts:', error);
      return NextResponse.json(
        { error: 'Failed to fetch contracts' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      contracts,
      pagination: {
        page,
        limit,
        total: count || 0,
        total_pages: Math.ceil((count || 0) / limit)
      }
    });

  } catch (error) {
    console.error('Error in contracts GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/contracts - Create new tenant contract
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      tenant_id,
      flat_id,
      landlord_id,
      contract_start_date,
      contract_end_date,
      rent_amount,
      advance_received = 0,
      security_deposit = 0,
      rent_increment_percentage = 0,
      last_rent_increment_date,
      status = 'active',
      user_id,
      user_type
    } = body;

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to create contracts
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can create contracts' },
        { status: 403 }
      );
    }

    // Validate required fields
    if (!tenant_id || !flat_id || !contract_start_date || !contract_end_date || !rent_amount) {
      return NextResponse.json(
        { error: 'Tenant ID, Flat ID, contract dates, and rent amount are required' },
        { status: 400 }
      );
    }

    // Validate date format and logic
    const startDate = new Date(contract_start_date);
    const endDate = new Date(contract_end_date);
    
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json(
        { error: 'Invalid date format' },
        { status: 400 }
      );
    }

    if (startDate >= endDate) {
      return NextResponse.json(
        { error: 'Contract end date must be after start date' },
        { status: 400 }
      );
    }

    // Validate rent amount
    if (rent_amount <= 0) {
      return NextResponse.json(
        { error: 'Rent amount must be greater than 0' },
        { status: 400 }
      );
    }

    // For landlords, verify they own the property
    if (user_type === 'landlord') {
      const { data: flatData, error: flatError } = await supabase
        .from('flats')
        .select(`
          id,
          apartment:apartments!flats_apartment_id_fkey(
            landlord_id
          )
        `)
        .eq('id', flat_id)
        .single();

      if (flatError || !flatData) {
        return NextResponse.json(
          { error: 'Flat not found' },
          { status: 404 }
        );
      }

      if (flatData.apartment && Array.isArray(flatData.apartment) && flatData.apartment.length > 0 && flatData.apartment[0].landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only create contracts for your own properties' },
          { status: 403 }
        );
      }
    }

    // Check if tenant already has an active contract
    const { data: existingContract } = await supabase
      .from('tenant_contracts')
      .select('id, status')
      .eq('tenant_id', tenant_id)
      .eq('status', 'active')
      .single();

    if (existingContract) {
      return NextResponse.json(
        { error: 'Tenant already has an active contract' },
        { status: 400 }
      );
    }

    // Check if flat is already occupied
    const { data: flatStatus } = await supabase
      .from('flats')
      .select('status, current_tenant_id')
      .eq('id', flat_id)
      .single();

    if (flatStatus?.status === 'occupied' && flatStatus?.current_tenant_id !== tenant_id) {
      return NextResponse.json(
        { error: 'Flat is already occupied by another tenant' },
        { status: 400 }
      );
    }

    // Create the contract
    const { data: newContract, error: createError } = await supabase
      .from('tenant_contracts')
      .insert({
        tenant_id,
        flat_id,
        landlord_id: user_type === 'landlord' ? user_id : landlord_id,
        contract_start_date,
        contract_end_date,
        rent_amount: parseFloat(rent_amount),
        advance_received: parseFloat(advance_received),
        security_deposit: parseFloat(security_deposit),
        rent_increment_percentage: parseFloat(rent_increment_percentage),
        last_rent_increment_date: last_rent_increment_date || null,
        status
      })
      .select(`
        id,
        tenant_id,
        flat_id,
        landlord_id,
        contract_start_date,
        contract_end_date,
        rent_amount,
        advance_received,
        security_deposit,
        rent_increment_percentage,
        last_rent_increment_date,
        status,
        created_at,
        updated_at
      `)
      .single();

    if (createError) {
      console.error('Error creating contract:', createError);
      return NextResponse.json(
        { error: 'Failed to create contract' },
        { status: 500 }
      );
    }

    // Update the flat's current_tenant_id and status
    const { error: updateFlatError } = await supabase
      .from('flats')
      .update({ 
        current_tenant_id: tenant_id,
        status: 'occupied'
      })
      .eq('id', flat_id);

    if (updateFlatError) {
      console.error('Error updating flat:', updateFlatError);
      // Don't fail the request, just log the error
    }

    return NextResponse.json({
      message: 'Contract created successfully',
      contract: newContract
    }, { status: 201 });

  } catch (error) {
    console.error('Error in contract creation:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
