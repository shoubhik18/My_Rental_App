import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/flats/available - Get all vacant flats for tenant browsing
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    // Get all vacant flats with apartment details
    const { data: flatsData, error: flatsError } = await supabase
      .from('flats')
      .select(`
        id,
        number,
        bhk,
        status,
        floor,
        rent_amount,
        furniture,
        flat_type,
        media_urls,
        flat_requested_by,
        request_status,
        apartment_id,
        apartments!flats_apartment_id_fkey(
          id,
          name,
          full_address,
          amenities,
          main_image_url,
          additional_images
        )
      `)
      .eq('status', 'vacant')
      .range(offset, offset + limit - 1)
      .order('created_at', { ascending: false });

    if (flatsError) {
      console.error('Error fetching available flats:', flatsError);
      return NextResponse.json(
        { error: 'Failed to fetch available flats' },
        { status: 500 }
      );
    }

    // Get total count for pagination
    const { count, error: countError } = await supabase
      .from('flats')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'vacant');

    if (countError) {
      console.error('Error fetching flats count:', countError);
    }

    // Transform the data
    const transformedFlats = flatsData?.map(flat => ({
      id: flat.id,
      number: flat.number,
      bhk: flat.bhk,
      status: flat.status,
      floor: flat.floor,
      rent_amount: flat.rent_amount,
      furniture: flat.furniture,
      flat_type: flat.flat_type,
      media_urls: flat.media_urls || [],
      flat_requested_by: flat.flat_requested_by,
      request_status: flat.request_status,
      apartment: flat.apartments && Array.isArray(flat.apartments) && flat.apartments.length > 0 ? {
        id: flat.apartments[0].id,
        name: flat.apartments[0].name,
        full_address: flat.apartments[0].full_address,
        amenities: flat.apartments[0].amenities,
        main_image_url: flat.apartments[0].main_image_url,
        additional_images: flat.apartments[0].additional_images || []
      } : null
    })) || [];

    return NextResponse.json({
      flats: transformedFlats,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit)
      }
    });

  } catch (error) {
    console.error('Available flats API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
