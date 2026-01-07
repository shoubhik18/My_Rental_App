import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// POST /api/tenants/[tenantId]/contract - Create new tenant contract
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    const body = await request.json();
    const { 
      flat_id, 
      contract_start_date, 
      contract_end_date, 
      rent_amount, 
      advance_received = 0, 
      security_deposit = 0,
      user_id, 
      user_type 
    } = body;

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to create tenant contract
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can create tenant contracts' },
        { status: 403 }
      );
    }

    // Validate required fields
    if (!flat_id || !contract_start_date || !contract_end_date || !rent_amount) {
      return NextResponse.json(
        { error: 'Flat ID, contract dates, and rent amount are required' },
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

    // Verify the flat belongs to the landlord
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

    if (user_type === 'landlord' && flatData.apartment && Array.isArray(flatData.apartment) && flatData.apartment.length > 0 && flatData.apartment[0].landlord_id !== user_id) {
      return NextResponse.json(
        { error: 'You can only create contracts for your own properties' },
        { status: 403 }
      );
    }

    // Check if tenant already has an active contract
    const { data: existingContract } = await supabase
      .from('tenant_contracts')
      .select('id, status')
      .eq('tenant_id', tenantId)
      .eq('status', 'active')
      .single();

    if (existingContract) {
      return NextResponse.json(
        { error: 'Tenant already has an active contract' },
        { status: 400 }
      );
    }

    // Create the contract
    const { data: newContract, error: createError } = await supabase
      .from('tenant_contracts')
      .insert({
        tenant_id: tenantId,
        flat_id,
        landlord_id: user_id,
        contract_start_date,
        contract_end_date,
        rent_amount: parseFloat(rent_amount),
        advance_received: parseFloat(advance_received),
        security_deposit: parseFloat(security_deposit),
        status: 'active'
      })
      .select(`
        id,
        contract_start_date,
        contract_end_date,
        rent_amount,
        advance_received,
        security_deposit,
        status
      `)
      .single();

    if (createError) {
      console.error('Error creating contract:', createError);
      return NextResponse.json(
        { error: 'Failed to create contract' },
        { status: 500 }
      );
    }

    // Update the flat's current_tenant_id
    const { error: updateFlatError } = await supabase
      .from('flats')
      .update({ 
        current_tenant_id: tenantId,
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
    });

  } catch (error) {
    console.error('Error in contract creation:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/tenants/[tenantId]/contract - Update tenant contract dates
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    const body = await request.json();
    const { contract_start_date, contract_end_date, user_id, user_type } = body;

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to update tenant contract
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can update tenant contracts' },
        { status: 403 }
      );
    }

    // Validate required fields
    if (!contract_start_date || !contract_end_date) {
      return NextResponse.json(
        { error: 'Contract start date and end date are required' },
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

    // For landlords, verify they own the property where this tenant has a contract
    if (user_type === 'landlord') {
      const { data: contractCheck } = await supabase
        .from('tenant_contracts')
        .select(`
          id,
          landlord_id,
          flat:flats!tenant_contracts_flat_id_fkey(
            apartment:apartments!flats_apartment_id_fkey(
              landlord_id
            )
          )
        `)
        .eq('tenant_id', tenantId)
        .eq('status', 'active')
        .single();

      if (!contractCheck || contractCheck.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only update contracts for your own tenants' },
          { status: 403 }
        );
      }
    }

    // Update the contract
    const { data: updatedContract, error: updateError } = await supabase
      .from('tenant_contracts')
      .update({
        contract_start_date,
        contract_end_date,
        updated_at: new Date().toISOString()
      })
      .eq('tenant_id', tenantId)
      .eq('status', 'active')
      .select(`
        id,
        contract_start_date,
        contract_end_date,
        rent_amount,
        status
      `)
      .single();

    if (updateError) {
      console.error('Error updating contract:', updateError);
      return NextResponse.json(
        { error: 'Failed to update contract' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Contract updated successfully',
      contract: updatedContract
    });

  } catch (error) {
    console.error('Error in contract update:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}