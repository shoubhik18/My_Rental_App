import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/flats - List flats with optional filtering
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const apartment_id = searchParams.get('apartment_id');
    const status = searchParams.get('status');
    const flat_type = searchParams.get('flat_type');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    let query = supabase
      .from('flats')
      .select(`
        *,
        apartment:apartments!flats_apartment_id_fkey(
          id,
          name,
          category,
          full_address
        ),
        current_tenant:user_profiles!flats_current_tenant_id_fkey(
          id,
          full_name,
          email,
          phone_number
        )
      `, { count: 'exact' });

    // Apply filters
    if (apartment_id) {
      query = query.eq('apartment_id', apartment_id);
    }
    if (status) {
      query = query.eq('status', status);
    }
    if (flat_type) {
      query = query.eq('flat_type', flat_type);
    }

    // Apply pagination
    query = query.range(offset, offset + limit - 1);

    const { data: flats, error, count } = await query;

    if (error) {
      console.error('Error fetching flats:', error);
      return NextResponse.json(
        { error: 'Failed to fetch flats' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      flats: flats || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit)
      }
    });

  } catch (error) {
    console.error('Flats API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/flats - Create new flat (landlords and admins only)
export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Handle multipart form data for file uploads
    const formData = await request.formData();
    
    // Extract text fields
    const number = formData.get('number') as string;
    const bhk = parseInt(formData.get('bhk') as string);
    const floor = formData.get('floor') as string;
    const rent_amount = parseFloat(formData.get('rent_amount') as string) || 0;
    const advance_amount = parseFloat(formData.get('advance_amount') as string) || 0;
    const flat_type = formData.get('flat_type') as string;
    const furniture_list = formData.get('furniture_list') === 'true';
    const number_of_tenants = parseInt(formData.get('number_of_tenants') as string) || 1;
    // Get apartment_id from form data or query params
    const apartment_id = formData.get('apartment_id') as string || searchParams.get('apartment_id');
    const user_id = formData.get('user_id') as string;
    const user_type = formData.get('user_type') as string;
    
    // Optional tenant assignment fields
    const current_tenant_id = formData.get('current_tenant_id') as string;
    
    // Handle utilities array
    const utilities = formData.getAll('utilities') as string[];
    const validUtilities = utilities.filter(util => util.trim() !== '');
    
    // Handle furniture items (comma-separated values)
    const furnitureItems = (formData.get('furniture') as string)?.split(',').map(item => item.trim()).filter(Boolean) || [];
    
    // Handle image files
    const flatImages = formData.getAll('flat_images') as File[];

    // Validation
    if (!number || !bhk || !apartment_id || !user_id || !user_type) {
      return NextResponse.json(
        { error: 'Number, BHK, apartment_id, user_id, and user_type are required' },
        { status: 400 }
      );
    }

    // Determine flat status based on tenant assignment
    const flatStatus = current_tenant_id ? 'occupied' : 'vacant';

    // Validate flat_type
    const validFlatTypes = ['furnished', 'semi-furnished', 'unfurnished'];
    if (flat_type && !validFlatTypes.includes(flat_type)) {
      return NextResponse.json(
        { error: `Flat type must be one of: ${validFlatTypes.join(', ')}` },
        { status: 400 }
      );
    }

    // Check if user has permission to create flats
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can create flats' },
        { status: 403 }
      );
    }

    // For landlords, ensure they can only create flats in their own apartments
    if (user_type === 'landlord') {
      const { data: apartment } = await supabase
        .from('apartments')
        .select('landlord_id')
        .eq('id', apartment_id)
        .single();

      if (!apartment || apartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only create flats in your own apartments' },
          { status: 403 }
        );
      }
    }

    // Check if flat number already exists in the apartment
    const { data: existingFlat } = await supabase
      .from('flats')
      .select('id')
      .eq('apartment_id', apartment_id)
      .eq('number', number)
      .single();

    if (existingFlat) {
      return NextResponse.json(
        { error: 'Flat number already exists in this apartment' },
        { status: 400 }
      );
    }

    // Handle image uploads
    const flatImageUrls: string[] = [];
    
    if (flatImages && flatImages.length > 0) {
      for (const image of flatImages) {
        if (image.size > 0) {
          // Validate file size (10MB limit)
          if (image.size > 10 * 1024 * 1024) {
            return NextResponse.json(
              { error: 'Flat images must be less than 10MB each' },
              { status: 400 }
            );
          }

          // Upload image to Supabase storage
          const imageFileName = `flats/${apartment_id}/${Date.now()}_${image.name}`;
          const { error: imageError } = await supabase.storage
            .from('property-media')
            .upload(imageFileName, image, {
              contentType: image.type,
              cacheControl: '3600'
            });

          if (imageError) {
            console.error('Error uploading flat image:', imageError);
            return NextResponse.json(
              { error: 'Failed to upload flat image' },
              { status: 500 }
            );
          }

          // Get image public URL
          const imageUrl = supabase.storage
            .from('property-media')
            .getPublicUrl(imageFileName).data.publicUrl;
          
          flatImageUrls.push(imageUrl);
        }
      }
    }

    // Create flat record
    const { data: flat, error } = await supabase
      .from('flats')
      .insert({
        number,
        bhk,
        status: flatStatus,
        floor,
        rent_amount,
        advance_amount,
        flat_type: flat_type || 'unfurnished',
        furniture_list: furniture_list || false,
        number_of_tenants,
        apartment_id,
        current_tenant_id: current_tenant_id || null,
        utilities: validUtilities,
        media_urls: flatImageUrls,
        furniture: furniture_list ? furnitureItems : []
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating flat:', error);
      return NextResponse.json(
        { error: 'Failed to create flat' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Flat created successfully',
      flat
    }, { status: 201 });

  } catch (error) {
    console.error('Create flat API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
