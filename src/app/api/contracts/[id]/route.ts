import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/contracts/[id] - Get specific contract details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Build query with detailed information
    const query = supabase
      .from('tenant_contracts')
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
        updated_at,
        signed_contract_document_id,
        signed_document:documents!tenant_contracts_signed_contract_document_id_fkey(
          id,
          name,
          document_url,
          verification_status,
          verified_by,
          verified_at,
          uploaded_at
        ),
        tenant:user_profiles!tenant_contracts_tenant_id_fkey(
          id,
          full_name,
          email,
          phone_number,
          whatsapp_number,
          status
        ),
        flat:flats!tenant_contracts_flat_id_fkey(
          id,
          number,
          bhk,
          floor,
          rent_amount,
          flat_type,
          furniture,
          apartment:apartments!flats_apartment_id_fkey(
            id,
            name,
            full_address,
            amenities
          )
        ),
        landlord:user_profiles!tenant_contracts_landlord_id_fkey(
          id,
          full_name,
          email,
          phone_number,
          status
        )
      `)
      .eq('id', id)
      .single();

    const { data: contract, error } = await query;

    if (error) {
      console.error('Error fetching contract:', error);
      return NextResponse.json(
        { error: 'Contract not found' },
        { status: 404 }
      );
    }

    // Check permissions
    if (user_type === 'landlord' && contract.landlord_id !== user_id) {
      return NextResponse.json(
        { error: 'You can only view your own contracts' },
        { status: 403 }
      );
    }

    if (user_type === 'tenant' && contract.tenant_id !== user_id) {
      return NextResponse.json(
        { error: 'You can only view your own contracts' },
        { status: 403 }
      );
    }

    return NextResponse.json({ contract });

  } catch (error) {
    console.error('Error in contract GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/contracts/[id] - Update contract details
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      contract_start_date,
      contract_end_date,
      rent_amount,
      advance_received,
      security_deposit,
      rent_increment_percentage,
      last_rent_increment_date,
      status,
      user_id,
      user_type
    } = body;

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to update contracts
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can update contracts' },
        { status: 403 }
      );
    }

    // Get existing contract to check permissions
    const { data: existingContract, error: fetchError } = await supabase
      .from('tenant_contracts')
      .select('landlord_id, status')
      .eq('id', id)
      .single();

    if (fetchError || !existingContract) {
      return NextResponse.json(
        { error: 'Contract not found' },
        { status: 404 }
      );
    }

    // Check permissions
    if (user_type === 'landlord' && existingContract.landlord_id !== user_id) {
      return NextResponse.json(
        { error: 'You can only update your own contracts' },
        { status: 403 }
      );
    }

    // Validate dates if provided
    if (contract_start_date && contract_end_date) {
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
    }

    // Validate rent amount if provided
    if (rent_amount !== undefined && rent_amount <= 0) {
      return NextResponse.json(
        { error: 'Rent amount must be greater than 0' },
        { status: 400 }
      );
    }

    // Validate status if provided
    if (status && !['active', 'expired', 'terminated'].includes(status)) {
      return NextResponse.json(
        { error: 'Invalid status. Must be active, expired, or terminated' },
        { status: 400 }
      );
    }

    // Build update object with only provided fields
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString()
    };

    if (contract_start_date) updateData.contract_start_date = contract_start_date;
    if (contract_end_date) updateData.contract_end_date = contract_end_date;
    if (rent_amount !== undefined) updateData.rent_amount = parseFloat(rent_amount);
    if (advance_received !== undefined) updateData.advance_received = parseFloat(advance_received);
    if (security_deposit !== undefined) updateData.security_deposit = parseFloat(security_deposit);
    if (rent_increment_percentage !== undefined) updateData.rent_increment_percentage = parseFloat(rent_increment_percentage);
    if (last_rent_increment_date !== undefined) updateData.last_rent_increment_date = last_rent_increment_date;
    if (status) updateData.status = status;

    // Update the contract
    const { data: updatedContract, error: updateError } = await supabase
      .from('tenant_contracts')
      .update(updateData)
      .eq('id', id)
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

    if (updateError) {
      console.error('Error updating contract:', updateError);
      return NextResponse.json(
        { error: 'Failed to update contract' },
        { status: 500 }
      );
    }

    // If status is being changed to terminated or expired, update flat status
    if (status && ['terminated', 'expired'].includes(status)) {
      const { error: updateFlatError } = await supabase
        .from('flats')
        .update({ 
          current_tenant_id: null,
          status: 'vacant'
        })
        .eq('id', updatedContract.flat_id);

      if (updateFlatError) {
        console.error('Error updating flat status:', updateFlatError);
        // Don't fail the request, just log the error
      }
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

// DELETE /api/contracts/[id] - Delete contract (soft delete by changing status)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');
    const hard_delete = searchParams.get('hard_delete') === 'true';

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to delete contracts
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can delete contracts' },
        { status: 403 }
      );
    }

    // Get existing contract to check permissions
    const { data: existingContract, error: fetchError } = await supabase
      .from('tenant_contracts')
      .select('landlord_id, flat_id, tenant_id, status')
      .eq('id', id)
      .single();

    if (fetchError || !existingContract) {
      return NextResponse.json(
        { error: 'Contract not found' },
        { status: 404 }
      );
    }

    // Check permissions
    if (user_type === 'landlord' && existingContract.landlord_id !== user_id) {
      return NextResponse.json(
        { error: 'You can only delete your own contracts' },
        { status: 403 }
      );
    }

    if (hard_delete && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only admins can perform hard delete' },
        { status: 403 }
      );
    }

    if (hard_delete) {
      // Hard delete - remove from database
      const { error: deleteError } = await supabase
        .from('tenant_contracts')
        .delete()
        .eq('id', id);

      if (deleteError) {
        console.error('Error deleting contract:', deleteError);
        return NextResponse.json(
          { error: 'Failed to delete contract' },
          { status: 500 }
        );
      }

      // Update flat status to vacant
      const { error: updateFlatError } = await supabase
        .from('flats')
        .update({ 
          current_tenant_id: null,
          status: 'vacant'
        })
        .eq('id', existingContract.flat_id);

      if (updateFlatError) {
        console.error('Error updating flat status:', updateFlatError);
        // Don't fail the request, just log the error
      }

      return NextResponse.json({
        message: 'Contract deleted successfully'
      });
    } else {
      // Soft delete - change status to terminated
      const { data: updatedContract, error: updateError } = await supabase
        .from('tenant_contracts')
        .update({ 
          status: 'terminated',
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select('id, status')
        .single();

      if (updateError) {
        console.error('Error updating contract status:', updateError);
        return NextResponse.json(
          { error: 'Failed to terminate contract' },
          { status: 500 }
        );
      }

      // Update flat status to vacant
      const { error: updateFlatError } = await supabase
        .from('flats')
        .update({ 
          current_tenant_id: null,
          status: 'vacant'
        })
        .eq('id', existingContract.flat_id);

      if (updateFlatError) {
        console.error('Error updating flat status:', updateFlatError);
        // Don't fail the request, just log the error
      }

      return NextResponse.json({
        message: 'Contract terminated successfully',
        contract: updatedContract
      });
    }

  } catch (error) {
    console.error('Error in contract deletion:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
