import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/flats/requests/landlord - Get all pending flat requests for landlord's apartments
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id') as string | null;
    const user_type = searchParams.get('user_type') as string | null;

    if (!user_id || !user_type) {
      return NextResponse.json({ error: 'user_id and user_type are required' }, { status: 400 });
    }

    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json({ error: 'Only landlords and admins can view flat requests' }, { status: 403 });
    }

    // Get all apartments owned by this landlord
    const { data: apartments, error: aptError } = await supabaseAdmin
      .from('apartments')
      .select('id')
      .eq('landlord_id', user_id);

    if (aptError) {
      console.error('Error fetching landlord apartments:', aptError);
      return NextResponse.json({ error: 'Failed to fetch apartments' }, { status: 500 });
    }

    if (!apartments || apartments.length === 0) {
      return NextResponse.json({ requests: [] });
    }

    const apartmentIds = apartments.map(apt => apt.id);

    // Get all flats with pending requests from landlord's apartments
    const { data: flatsWithRequests, error: flatsError } = await supabaseAdmin
      .from('flats')
      .select(`
        id,
        number,
        request_status,
        request_date,
        flat_requested_by,
        apartment_id,
        apartments!flats_apartment_id_fkey(
          id,
          name,
          full_address
        ),
        requesting_tenant:user_profiles!flats_flat_requested_by_fkey(
          id,
          full_name,
          email,
          phone_number
        )
      `)
      .in('apartment_id', apartmentIds)
      .eq('request_status', 'pending')
      .not('flat_requested_by', 'is', null)
      .order('request_date', { ascending: false });

    if (flatsError) {
      console.error('Error fetching flat requests:', flatsError);
      return NextResponse.json({ error: 'Failed to fetch flat requests' }, { status: 500 });
    }

    // Transform the data
    const requests = (flatsWithRequests || []).map(flat => ({
      flat_id: flat.id,
      flat_number: flat.number,
      request_date: flat.request_date,
      request_status: flat.request_status,
      apartment: Array.isArray(flat.apartments) && flat.apartments.length > 0 
        ? flat.apartments[0] 
        : flat.apartments,
      tenant: flat.requesting_tenant
    }));

    return NextResponse.json({ requests });

  } catch (error) {
    console.error('Flat requests API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

