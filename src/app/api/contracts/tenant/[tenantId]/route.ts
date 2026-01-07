import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/contracts/tenant/[tenantId] - Get all contracts for a specific tenant
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');
    const status = searchParams.get('status');
    const include_history = searchParams.get('include_history') === 'true';

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check permissions
    if (user_type === 'tenant' && tenantId !== user_id) {
      return NextResponse.json(
        { error: 'You can only view your own contracts' },
        { status: 403 }
      );
    }

    if (user_type === 'landlord') {
      // Verify landlord has contracts with this tenant
      const { data: contractCheck } = await supabase
        .from('tenant_contracts')
        .select('id')
        .eq('tenant_id', tenantId)
        .eq('landlord_id', user_id)
        .limit(1);

      if (!contractCheck || contractCheck.length === 0) {
        return NextResponse.json(
          { error: 'You can only view contracts for your own tenants' },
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
      `)
      .eq('tenant_id', tenantId);

    // Apply status filter
    if (status) {
      query = query.eq('status', status);
    } else if (!include_history) {
      // By default, only show active contracts unless history is requested
      query = query.eq('status', 'active');
    }

    // Order by creation date (newest first)
    query = query.order('created_at', { ascending: false });

    const { data: contracts, error } = await query;

    if (error) {
      console.error('Error fetching tenant contracts:', error);
      return NextResponse.json(
        { error: 'Failed to fetch contracts' },
        { status: 500 }
      );
    }

    return NextResponse.json({ contracts });

  } catch (error) {
    console.error('Error in tenant contracts GET:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
