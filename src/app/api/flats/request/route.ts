import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase-admin';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// POST /api/flats/request - Request a flat
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { tenant_id, flat_id } = body;

    if (!tenant_id || !flat_id) {
      return NextResponse.json(
        { error: 'Tenant ID and Flat ID are required' },
        { status: 400 }
      );
    }

    // Check if tenant already has a flat assigned
    const { data: existingFlat } = await supabase
      .from('flats')
      .select('id')
      .eq('current_tenant_id', tenant_id)
      .single();

    if (existingFlat) {
      return NextResponse.json(
        { error: 'You already have a flat assigned' },
        { status: 400 }
      );
    }

    // Check if tenant already has a pending request
    const { data: existingRequest } = await supabase
      .from('flats')
      .select('id, request_status')
      .eq('flat_requested_by', tenant_id)
      .eq('request_status', 'pending')
      .single();

    if (existingRequest) {
      return NextResponse.json(
        { error: 'You already have a pending flat request' },
        { status: 400 }
      );
    }

    // Check if flat is available and get apartment/landlord info
    const { data: flatData, error: flatError } = await supabase
      .from('flats')
      .select(`
        id, 
        number,
        status, 
        flat_requested_by,
        apartment_id,
        apartments!flats_apartment_id_fkey(
          id,
          name,
          landlord_id
        )
      `)
      .eq('id', flat_id)
      .single();

    if (flatError) {
      console.error('Error checking flat availability:', flatError);
      return NextResponse.json(
        { error: 'Flat not found' },
        { status: 404 }
      );
    }

    if (flatData.status !== 'vacant') {
      return NextResponse.json(
        { error: 'This flat is not available' },
        { status: 400 }
      );
    }

    if (flatData.flat_requested_by) {
      return NextResponse.json(
        { error: 'This flat has already been requested by another tenant' },
        { status: 400 }
      );
    }

    // Get tenant information for notification
    const { data: tenantData, error: tenantError } = await supabase
      .from('user_profiles')
      .select('id, full_name, email')
      .eq('id', tenant_id)
      .single();

    if (tenantError || !tenantData) {
      console.error('Error fetching tenant data:', tenantError);
      return NextResponse.json(
        { error: 'Failed to fetch tenant information' },
        { status: 500 }
      );
    }

    // Get apartment and landlord info
    const apartment = Array.isArray(flatData.apartments) ? flatData.apartments[0] : flatData.apartments;
    const landlordId = apartment?.landlord_id;

    if (!landlordId) {
      return NextResponse.json(
        { error: 'Landlord not found for this flat' },
        { status: 500 }
      );
    }

    // Create the flat request
    const { data: requestData, error: requestError } = await supabase
      .from('flats')
      .update({
        flat_requested_by: tenant_id,
        request_date: new Date().toISOString(),
        request_status: 'pending'
      })
      .eq('id', flat_id)
      .select()
      .single();

    if (requestError) {
      console.error('Error creating flat request:', requestError);
      return NextResponse.json(
        { error: 'Failed to create flat request' },
        { status: 500 }
      );
    }

    // Create notification for landlord
    try {
      await supabaseAdmin
        .from('notifications')
        .insert({
          user_id: landlordId,
          type: 'flat_request',
          title: 'New Flat Request',
          message: `${tenantData.full_name} has requested Flat ${flatData.number} in ${apartment?.name || 'your property'}`,
          data: {
            flat_id: flat_id,
            flat_number: flatData.number,
            apartment_id: apartment?.id,
            apartment_name: apartment?.name,
            tenant_id: tenant_id,
            tenant_name: tenantData.full_name,
            tenant_email: tenantData.email,
            request_date: requestData.request_date
          },
          is_read: false
        });
    } catch (notificationError) {
      // Log error but don't fail the request
      console.error('Error creating notification for landlord:', notificationError);
    }

    return NextResponse.json({
      message: 'Flat request submitted successfully',
      request: {
        flat_id: requestData.id,
        request_status: requestData.request_status,
        request_date: requestData.request_date
      }
    });

  } catch (error) {
    console.error('Flat request API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// GET /api/flats/request - Get tenant's flat request status
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tenant_id = searchParams.get('tenant_id');

    if (!tenant_id) {
      return NextResponse.json(
        { error: 'Tenant ID is required' },
        { status: 400 }
      );
    }

    // Get tenant's flat request
    const { data: requestData, error: requestError } = await supabase
      .from('flats')
      .select(`
        id,
        number,
        request_status,
        request_date,
        apartments!flats_apartment_id_fkey(
          id,
          name,
          full_address
        )
      `)
      .eq('flat_requested_by', tenant_id)
      .single();

    if (requestError && requestError.code !== 'PGRST116') {
      console.error('Error fetching flat request:', requestError);
      return NextResponse.json(
        { error: 'Failed to fetch flat request' },
        { status: 500 }
      );
    }

    if (!requestData) {
      return NextResponse.json({ request: null });
    }

    const transformedRequest = {
      flat_id: requestData.id,
      flat_number: requestData.number,
      request_status: requestData.request_status,
      request_date: requestData.request_date,
      apartment: requestData.apartments && Array.isArray(requestData.apartments) && requestData.apartments.length > 0 ? {
        id: requestData.apartments[0].id,
        name: requestData.apartments[0].name,
        full_address: requestData.apartments[0].full_address
      } : null
    };

    return NextResponse.json({ request: transformedRequest });

  } catch (error) {
    console.error('Get flat request API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
