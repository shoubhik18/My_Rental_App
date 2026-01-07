import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/apartments - List apartments with role-based access
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const category = searchParams.get('category');
    const landlordId = searchParams.get('landlord_id');
    const withoutWatchman = searchParams.get('without_watchman') === 'true';
    
    const offset = (page - 1) * limit;

    // Build query based on filters
    let query = supabase
      .from('apartments')
      .select(`
        *,
        landlord:user_profiles!apartments_landlord_id_fkey(
          id,
          full_name,
          email,
          phone_number
        ),
        flats(
          id,
          number,
          bhk,
          status,
          rent_amount,
          flat_type,
          flat_requested_by,
          request_status,
          request_date
        )
      `)
      .order('created_at', { ascending: false });

    // Apply filters
    if (category) {
      query = query.eq('category', category);
    }
    if (landlordId) {
      query = query.eq('landlord_id', landlordId);
    }

    // Apply pagination
    query = query.range(offset, offset + limit - 1);

    const { data: apartments, error, count } = await query;

    if (error) {
      console.error('Error fetching apartments:', error);
      return NextResponse.json(
        { error: 'Failed to fetch apartments' },
        { status: 500 }
      );
    }

    // Get total count for pagination
    let totalCount = 0;
    if (count === null) {
      const { count: total } = await supabase
        .from('apartments')
        .select('*', { count: 'exact', head: true });
      totalCount = total || 0;
    } else {
      totalCount = count;
    }

    // Filter apartments without watchmen if requested
    let filteredApartments = apartments;
    if (withoutWatchman) {
      // Get all apartments with watchmen
      const { data: apartmentsWithWatchmen } = await supabase
        .from('employees')
        .select('apartment_id')
        .in('role', ['watchman', 'security'])
        .eq('status', 'active');

      const apartmentsWithWatchmenIds = apartmentsWithWatchmen?.map(emp => emp.apartment_id) || [];
      
      // Filter out apartments that have watchmen
      filteredApartments = apartments?.filter(apt => 
        !apartmentsWithWatchmenIds.includes(apt.id)
      ) || [];
    }

    return NextResponse.json({
      apartments: filteredApartments,
      pagination: {
        page,
        limit,
        total: withoutWatchman ? filteredApartments.length : totalCount,
        totalPages: withoutWatchman ? 1 : Math.ceil(totalCount / limit)
      }
    });

  } catch (error) {
    console.error('Apartments API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/apartments - Create new apartment (landlords and admins only)
export async function POST(request: NextRequest) {
  try {
    // Handle multipart form data for file uploads
    const formData = await request.formData();
    
    // Extract text fields
    const name = formData.get('name') as string;
    const category = (formData.get('category') as string)?.trim();
    const full_address = formData.get('full_address') as string;
    const map_link = formData.get('map_link') as string;
    const area_sqft = parseInt(formData.get('area_sqft') as string) || null;
    const lift_available = formData.get('lift_available') === 'true';
    const security_available = formData.get('security_available') === 'true';
    const power_backup_available = formData.get('power_backup_available') === 'true';
    const water_supply_available = formData.get('water_supply_available') === 'true';
    const parking_available = formData.get('parking_available') === 'true';
    const user_id = formData.get('user_id') as string;
    const user_type = formData.get('user_type') as string;
    const landlord_id = formData.get('landlord_id') as string;
    
    // Debug: Log received authentication data
    console.log('API received auth data:', { user_id, user_type, landlord_id });
    
    // Handle image files
    const mainImage = formData.get('main_image') as File;
    const additionalImages = formData.getAll('additional_images') as File[];

    // Validation
    if (!name || !full_address || !category) {
      return NextResponse.json(
        { error: 'Name, full_address, and category are required' },
        { status: 400 }
      );
    }

    // Validate category value
    const validCategories = ['residential', 'commercial'];
    if (!validCategories.includes(category)) {
      console.log('Category validation failed:', { 
        received: category, 
        receivedLength: category?.length, 
        validCategories 
      });
      return NextResponse.json(
        { error: `Category must be one of: ${validCategories.join(', ')}. Received: "${category}"` },
        { status: 500 }
      );
    }

    // Check if user has permission to create apartments
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can create apartments' },
        { status: 403 }
      );
    }

    // Validate main image is required
    if (!mainImage || mainImage.size === 0) {
      return NextResponse.json(
        { error: 'Main image is required' },
        { status: 400 }
      );
    }

    // Validate file size (10MB limit)
    if (mainImage.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Main image must be less than 10MB' },
        { status: 400 }
      );
    }

    // Validate additional images size
    for (const img of additionalImages) {
      if (img.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Additional images must be less than 10MB each' },
          { status: 400 }
        );
      }
    }

    // Upload main image to Supabase storage
    const mainImageFileName = `apartments/${user_id}/${Date.now()}_main_${mainImage.name}`;
          const { error: mainImageError } = await supabase.storage
      .from('property-media')
      .upload(mainImageFileName, mainImage, {
        contentType: mainImage.type,
        cacheControl: '3600'
      });

    if (mainImageError) {
      console.error('Error uploading main image:', mainImageError);
      return NextResponse.json(
        { error: 'Failed to upload main image' },
        { status: 500 }
      );
    }

    // Get main image public URL
    const mainImageUrl = supabase.storage
      .from('property-media')
      .getPublicUrl(mainImageFileName).data.publicUrl;

    // Upload additional images
    const additionalImageUrls: string[] = [];
    for (const img of additionalImages) {
      if (img.size > 0) {
        const fileName = `apartments/${user_id}/${Date.now()}_additional_${img.name}`;
          const { error: imgError } = await supabase.storage
          .from('property-media')
          .upload(fileName, img, {
            contentType: img.type,
            cacheControl: '3600'
          });

        if (!imgError) {
          const publicUrl = supabase.storage
            .from('property-media')
            .getPublicUrl(fileName).data.publicUrl;
          additionalImageUrls.push(publicUrl);
        }
      }
    }

    // Prepare apartment data
    const apartmentData = {
      name,
      category: category || 'residential',
      full_address,
      map_link: map_link || null,
      area_sqft: area_sqft || null,
      // Specific amenity fields
      lift_available: lift_available || false,
      security_available: security_available || false,
      power_backup_available: power_backup_available || false,
      water_supply_available: water_supply_available || false,
      parking_available: parking_available || false,
      landlord_id: user_type === 'landlord' ? user_id : landlord_id, // Admins can specify landlord_id
      main_image_url: mainImageUrl,
      additional_images: additionalImageUrls
    };

    // Insert apartment
    const { data: apartment, error } = await supabase
      .from('apartments')
      .insert(apartmentData)
      .select(`
        *,
        landlord:user_profiles!apartments_landlord_id_fkey(
          id,
          full_name,
          email,
          phone_number
        )
      `)
      .single();

    if (error) {
      console.error('Error creating apartment:', error);
      return NextResponse.json(
        { error: 'Failed to create apartment' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Apartment created successfully',
      apartment
    }, { status: 201 });

  } catch (error) {
    console.error('Create apartment API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
