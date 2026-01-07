import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/tenants/available - Get available tenants for flat assignment
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');
    const apartment_id = searchParams.get('apartment_id');

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to view tenants
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can view tenant information' },
        { status: 403 }
      );
    }

    // For landlords, ensure they can only view tenants for their own apartments
    if (user_type === 'landlord' && apartment_id) {
      const { data: apartment } = await supabase
        .from('apartments')
        .select('landlord_id')
        .eq('id', apartment_id)
        .single();

      if (!apartment || apartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only view tenants for your own apartments' },
          { status: 403 }
        );
      }
    }

    // Get all tenant profiles with basic information
    let query = supabase
      .from('user_profiles')
      .select(`
        id,
        full_name,
        email,
        phone_number,
        whatsapp_number,
        created_at
      `)
      .eq('user_type', 'tenant')
      .order('full_name');

    // Exclude tenants who are already assigned to ANY flat
    const { data: globallyOccupied } = await supabase
      .from('flats')
      .select('current_tenant_id')
      .not('current_tenant_id', 'is', null);

    if (globallyOccupied && globallyOccupied.length > 0) {
      const occupiedIds = globallyOccupied
        .map(f => f.current_tenant_id)
        .filter(Boolean);
      if (occupiedIds.length > 0) {
        query = query.not('id', 'in', `(${occupiedIds.join(',')})`);
      }
    }

    // Optional: if apartment_id is provided, we already excluded globally; no extra action needed here

    const { data: tenants, error } = await query;

    if (error) {
      console.error('Error fetching available tenants:', error);
      return NextResponse.json(
        { error: 'Failed to fetch available tenants' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      tenants: tenants || [],
      total: tenants?.length || 0
    });

  } catch (error) {
    console.error('Available tenants API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
