import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/apartments/search - Search apartments with filters
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Search parameters
    const query = searchParams.get('q') || '';
    const category = searchParams.get('category');
    const minRent = searchParams.get('min_rent');
    const maxRent = searchParams.get('max_rent');
    const bhk = searchParams.get('bhk');
    const location = searchParams.get('location');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    
    // User context (for role-based filtering)
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');
    
    const offset = (page - 1) * limit;

    // Build base query for apartments
    let apartmentQuery = supabase
      .from('apartments')
      .select(`
        *,
        landlord:user_profiles!apartments_landlord_id_fkey(
          id,
          full_name,
          email,
          phone_number
        )
      `);

    // Apply role-based filtering
    if (user_type === 'landlord') {
      // Landlords can only see their own apartments
      apartmentQuery = apartmentQuery.eq('landlord_id', user_id);
    } else if (user_type === 'tenant') {
      // Tenants can see all apartments (for browsing)
      // No additional filtering needed
    } else if (user_type === 'admin') {
      // Admins can see all apartments
      // No additional filtering needed
    } else {
      return NextResponse.json(
        { error: 'Invalid user type' },
        { status: 400 }
      );
    }

    // Apply text search
    if (query) {
      apartmentQuery = apartmentQuery.or(`name.ilike.%${query}%,full_address.ilike.%${query}%`);
    }

    // Apply category filter
    if (category) {
      apartmentQuery = apartmentQuery.eq('category', category);
    }

    // Apply location filter
    if (location) {
      apartmentQuery = apartmentQuery.ilike('full_address', `%${location}%`);
    }

    // Apply amenity filters
    const amenityFilters = searchParams.get('amenities');
    if (amenityFilters) {
      const amenities = amenityFilters.split(',');
      amenities.forEach(amenity => {
        switch(amenity.trim()) {
          case 'lift':
            apartmentQuery = apartmentQuery.eq('lift_available', true);
            break;
          case 'security':
            apartmentQuery = apartmentQuery.eq('security_available', true);
            break;
          case 'power_backup':
            apartmentQuery = apartmentQuery.eq('power_backup_available', true);
            break;
          case 'water_supply':
            apartmentQuery = apartmentQuery.eq('water_supply_available', true);
            break;
          case 'parking':
            apartmentQuery = apartmentQuery.eq('parking_available', true);
            break;
        }
      });
    }

    // Get apartments first
    const { data: apartments, error: apartmentsError } = await apartmentQuery;

    if (apartmentsError) {
      console.error('Error fetching apartments for search:', apartmentsError);
      return NextResponse.json(
        { error: 'Failed to search apartments' },
        { status: 500 }
      );
    }

    // Get apartment IDs for flat filtering
    const apartmentIds = apartments?.map(apt => apt.id) || [];

    // Build flat query with filters
    let flatQuery = supabase
      .from('flats')
      .select(`
        *,
        apartment:apartments!flats_apartment_id_fkey(
          id,
          name,
          full_address,
          category,
          amenities
        )
      `)
      .in('apartment_id', apartmentIds);

    // Apply flat-specific filters
    if (minRent) {
      flatQuery = flatQuery.gte('rent_amount', parseFloat(minRent));
    }
    if (maxRent) {
      flatQuery = flatQuery.lte('rent_amount', parseFloat(maxRent));
    }
    if (bhk) {
      flatQuery = flatQuery.eq('bhk', parseInt(bhk));
    }

    // For tenants, only show vacant flats
    if (user_type === 'tenant') {
      flatQuery = flatQuery.eq('status', 'vacant');
    }

    // Apply pagination to flats
    flatQuery = flatQuery.range(offset, offset + limit - 1);

    const { data: flats, error: flatsError, count } = await flatQuery;

    if (flatsError) {
      console.error('Error fetching flats for search:', flatsError);
      return NextResponse.json(
        { error: 'Failed to search flats' },
        { status: 500 }
      );
    }

    // Get total count for pagination
    let totalCount = 0;
    if (count === null) {
      const { count: total } = await supabase
        .from('flats')
        .select('*', { count: 'exact', head: true })
        .in('apartment_id', apartmentIds);
      totalCount = total || 0;
    } else {
      totalCount = count;
    }

    // Group flats by apartment for better organization
    const apartmentsWithFlats = apartments?.map(apartment => {
      const apartmentFlats = flats?.filter(flat => flat.apartment_id === apartment.id) || [];
      return {
        ...apartment,
        flats: apartmentFlats
      };
    }).filter(apt => apt.flats.length > 0); // Only show apartments with matching flats

    // Apply pagination to final results
    const paginatedResults = apartmentsWithFlats?.slice(offset, offset + limit) || [];

    return NextResponse.json({
      results: paginatedResults,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit)
      },
      filters: {
        query,
        category,
        minRent,
        maxRent,
        bhk,
        location
      }
    });

  } catch (error) {
    console.error('Apartment search API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
