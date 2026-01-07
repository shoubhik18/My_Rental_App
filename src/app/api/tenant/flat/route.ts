import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/tenant/flat - Get tenant's current flat details and contract
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');

    if (!user_id) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      );
    }

    // Get tenant's current flat with apartment details
    const { data: flatData, error: flatError } = await supabase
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
      .eq('current_tenant_id', user_id)
      .single();

    if (flatError && flatError.code !== 'PGRST116') {
      console.error('Error fetching flat data:', flatError);
      return NextResponse.json(
        { error: 'Failed to fetch flat data' },
        { status: 500 }
      );
    }

    // If no flat assigned, return null
    if (!flatData) {
      return NextResponse.json({ flat: null, contract: null });
    }

    // Get tenant's contract for this flat
    const { data: contractData, error: contractError } = await supabase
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
        created_at
      `)
      .eq('tenant_id', user_id)
      .eq('flat_id', flatData.id)
      .eq('status', 'active')
      .single();

    // Log contract error but don't fail the request
    if (contractError && contractError.code !== 'PGRST116') {
      console.error('Error fetching contract data:', contractError);
    }

    // Transform the data
    console.log('Raw flat data from DB:', flatData);
    console.log('Media URLs from DB:', flatData.media_urls);
    console.log('Media URLs type:', typeof flatData.media_urls);
    console.log('Media URLs is array:', Array.isArray(flatData.media_urls));
    
    const transformedFlat = {
      id: flatData.id,
      number: flatData.number,
      bhk: flatData.bhk,
      status: flatData.status,
      floor: flatData.floor,
      rent_amount: flatData.rent_amount,
      furniture: flatData.furniture,
      flat_type: flatData.flat_type,
      media_urls: flatData.media_urls || [],
      apartment: flatData.apartments ? {
        id: (flatData.apartments as unknown as { id: string }).id,
        name: (flatData.apartments as unknown as { name: string }).name,
        full_address: (flatData.apartments as unknown as { full_address: string }).full_address,
        amenities: (flatData.apartments as unknown as { amenities: Record<string, boolean> }).amenities,
        main_image_url: (flatData.apartments as unknown as { main_image_url: string }).main_image_url,
        additional_images: (flatData.apartments as unknown as { additional_images: string[] }).additional_images || []
      } : null
    };
    
    console.log('Transformed flat data:', transformedFlat);
    console.log('Transformed media_urls:', transformedFlat.media_urls);

    const transformedContract = contractData ? {
      id: contractData.id,
      contract_start_date: contractData.contract_start_date,
      contract_end_date: contractData.contract_end_date,
      rent_amount: contractData.rent_amount,
      advance_received: contractData.advance_received,
      security_deposit: contractData.security_deposit,
      rent_increment_percentage: contractData.rent_increment_percentage,
      last_rent_increment_date: contractData.last_rent_increment_date,
      status: contractData.status,
      created_at: contractData.created_at
    } : null;

    return NextResponse.json({ 
      flat: transformedFlat, 
      contract: transformedContract 
    });

  } catch (error) {
    console.error('Tenant flat API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
