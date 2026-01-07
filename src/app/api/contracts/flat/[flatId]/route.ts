import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/contracts/flat/[flatId] - Get all contracts for a specific flat
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ flatId: string }> }
) {
  try {
    const { flatId } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');
    const include_history = searchParams.get('include_history') === 'true';

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Verify user has access to this flat
    const { data: flatData, error: flatError } = await supabase
      .from('flats')
      .select(`
        id,
        apartment:apartments!flats_apartment_id_fkey(
          landlord_id
        )
      `)
      .eq('id', flatId)
      .single();

    if (flatError || !flatData) {
      return NextResponse.json(
        { error: 'Flat not found' },
        { status: 404 }
      );
    }

    // Check permissions
    if (user_type === 'landlord') {
      if (flatData.apartment && Array.isArray(flatData.apartment) && flatData.apartment.length > 0 && flatData.apartment[0].landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only view contracts for your own properties' },
          { status: 403 }
        );
      }
    } else if (user_type === 'tenant') {
      // Check if tenant has a contract for this flat
      const { data: contractCheck } = await supabase
        .from('tenant_contracts')
        .select('id')
        .eq('flat_id', flatId)
        .eq('tenant_id', user_id)
        .limit(1);

      if (!contractCheck || contractCheck.length === 0) {
        return NextResponse.json(
          { error: 'You can only view contracts for flats you have contracts with' },
          { status: 403 }
        );
      }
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
        landlord:user_profiles!tenant_contracts_landlord_id_fkey(
          id,
          full_name,
          email,
          phone_number
        )
      `)
      .eq('flat_id', flatId);

    // Apply status filter
    if (!include_history) {
      // By default, only show active contracts unless history is requested
      query = query.eq('status', 'active');
    }

    // Order by creation date (newest first)
    query = query.order('created_at', { ascending: false });

    const { data: contracts, error } = await query;

    if (error) {
      console.error('Error fetching flat contracts:', error);
      return NextResponse.json(
        { error: 'Failed to fetch contracts' },
        { status: 500 }
      );
    }

    return NextResponse.json({ contracts });

  } catch (error) {
    console.error('Error in flat contracts GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
