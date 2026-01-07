import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/flats/[id] - Get single flat with details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: 'Flat ID is required' },
        { status: 400 }
      );
    }

    // Fetch flat with related data
    const { data: flat, error } = await supabase
      .from('flats')
      .select(`
        *,
        apartment:apartments!flats_apartment_id_fkey(
          id,
          name,
          category,
          full_address,
          landlord:user_profiles!apartments_landlord_id_fkey(
            id,
            full_name,
            email,
            phone_number
          )
        ),
        current_tenant:user_profiles!flats_current_tenant_id_fkey(
          id,
          full_name,
          email,
          phone_number,
          whatsapp_number
        ),
        requesting_tenant:user_profiles!flats_flat_requested_by_fkey(
          id,
          full_name,
          email,
          phone_number,
          whatsapp_number
        ),
        tenant_contracts(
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
          updated_at
        )
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Flat not found' },
          { status: 404 }
        );
      }
      console.error('Error fetching flat:', error);
      return NextResponse.json(
        { error: 'Failed to fetch flat' },
        { status: 500 }
      );
    }

    return NextResponse.json({ flat });

  } catch (error) {
    console.error('Get flat API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/flats/[id] - Update flat (landlords and admins only)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // Handle multipart form data for file uploads
    const formData = await request.formData();

    if (!id) {
      return NextResponse.json(
        { error: 'Flat ID is required' },
        { status: 400 }
      );
    }

    // Extract text fields
    const number = formData.get('number') as string;
    const bhk = parseInt(formData.get('bhk') as string);
    const floor = formData.get('floor') as string;
    const rent_amount = parseFloat(formData.get('rent_amount') as string) || 0;
    const advance_amount = parseFloat(formData.get('advance_amount') as string) || 0;
    const flat_type = formData.get('flat_type') as string;
    const furniture_list = formData.get('furniture_list') === 'true';
    const number_of_tenants = parseInt(formData.get('number_of_tenants') as string) || 1;
    const current_tenant_id = formData.get('current_tenant_id') as string;
    const user_id = formData.get('user_id') as string;
    const user_type = formData.get('user_type') as string;
    
    // Handle arrays (comma-separated values)
    const furnitureItems = (formData.get('furniture') as string)?.split(',').map(item => item.trim()).filter(Boolean) || [];
    const utilities = (formData.get('utilities') as string)?.split(',').map(item => item.trim()).filter(Boolean) || [];
    
    // Handle image files and existing images
    const flatImages = formData.getAll('flat_images') as File[];
    const existingImages = formData.getAll('existing_images') as string[];

    // Validation
    if (!number || !bhk || !user_id || !user_type) {
      return NextResponse.json(
        { error: 'Number, BHK, user_id, and user_type are required' },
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

    // Check if user has permission to update this flat
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can update flats' },
        { status: 403 }
      );
    }

    // For landlords, ensure they can only update flats in their own apartments
    if (user_type === 'landlord') {
      const { data: existingFlat } = await supabase
        .from('flats')
        .select(`
          apartment_id,
          apartments!flats_apartment_id_fkey(landlord_id)
        `)
        .eq('id', id)
        .single();

      if (!existingFlat || (existingFlat.apartments as unknown as { landlord_id: string })?.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only update flats in your own apartments' },
          { status: 403 }
        );
      }
    }

    // Check if flat number already exists in the same apartment (excluding current flat)
    const { data: existingFlat } = await supabase
      .from('flats')
      .select('apartment_id')
      .eq('id', id)
      .single();

    if (existingFlat) {
      const { data: duplicateFlat } = await supabase
        .from('flats')
        .select('id')
        .eq('apartment_id', existingFlat.apartment_id)
        .eq('number', number)
        .neq('id', id)
        .single();

      if (duplicateFlat) {
        return NextResponse.json(
          { error: 'Flat number already exists in this apartment' },
          { status: 400 }
        );
      }
    }

    // Get existing flat data to handle image management
    const { data: existingFlatData } = await supabase
      .from('flats')
      .select('media_urls, apartment_id')
      .eq('id', id)
      .single();

    if (!existingFlatData) {
      return NextResponse.json(
        { error: 'Flat not found' },
        { status: 404 }
      );
    }

    // Handle image uploads and existing images
    const flatImageUrls = [...existingImages]; // Start with existing images to keep

    // Delete images that were removed (not in existingImages array)
    const originalImages = existingFlatData.media_urls || [];
    const imagesToDelete = originalImages.filter((img: string) => !existingImages.includes(img));
    
    for (const imageUrl of imagesToDelete) {
      try {
        const fileName = imageUrl.split('/').pop();
        if (fileName) {
          await supabase.storage
            .from('property-media')
            .remove([`flats/${existingFlatData.apartment_id}/${fileName}`]);
        }
      } catch (error) {
        console.error('Error deleting image from storage:', error);
      }
    }

    // Upload new images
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
          const imageFileName = `flats/${existingFlatData.apartment_id}/${Date.now()}_${image.name}`;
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

    // Update flat record
    const updateData: Record<string, unknown> = {
      number,
      bhk,
      status: flatStatus,
      floor,
      rent_amount,
      advance_amount,
      flat_type: flat_type || 'unfurnished',
      furniture_list: furniture_list || false,
      number_of_tenants,
      current_tenant_id: current_tenant_id || null,
      utilities,
      media_urls: flatImageUrls,
      furniture: furniture_list ? furnitureItems : []
    };

    const { data: flat, error } = await supabase
      .from('flats')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating flat:', error);
      return NextResponse.json(
        { error: 'Failed to update flat' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Flat updated successfully',
      flat
    });

  } catch (error) {
    console.error('Update flat API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/flats/[id] - Delete flat (landlords and admins only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');

    if (!id) {
      return NextResponse.json(
        { error: 'Flat ID is required' },
        { status: 400 }
      );
    }

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to delete this flat
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can delete flats' },
        { status: 403 }
      );
    }

    // For landlords, ensure they can only delete flats in their own apartments
    if (user_type === 'landlord') {
      const { data: existingFlat } = await supabase
        .from('flats')
        .select(`
          apartment_id,
          apartments!flats_apartment_id_fkey(landlord_id)
        `)
        .eq('id', id)
        .single();

      if (!existingFlat || (existingFlat.apartments as unknown as { landlord_id: string })?.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only delete flats in your own apartments' },
          { status: 403 }
        );
      }
    }

    // Check if flat has active tenants
    const { data: activeContracts } = await supabase
      .from('tenant_contracts')
      .select('id')
      .eq('flat_id', id)
      .eq('status', 'active');

    if (activeContracts && activeContracts.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete flat with active tenants. Please terminate all contracts first.' },
        { status: 400 }
      );
    }

    // Get flat images to delete from storage
    const { data: flat } = await supabase
      .from('flats')
      .select('media_urls, apartment_id')
      .eq('id', id)
      .single();

    if (flat && flat.media_urls && flat.media_urls.length > 0) {
      // Delete images from storage
      for (const imageUrl of flat.media_urls) {
        try {
          const fileName = imageUrl.split('/').pop();
          if (fileName) {
            await supabase.storage
              .from('property-media')
              .remove([`flats/${flat.apartment_id}/${fileName}`]);
          }
        } catch (error) {
          console.error('Error deleting image from storage:', error);
        }
      }
    }

    // Delete flat (this will cascade to tenant_contracts due to foreign key constraints)
    const { error } = await supabase
      .from('flats')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting flat:', error);
      return NextResponse.json(
        { error: 'Failed to delete flat' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Flat deleted successfully'
    });

  } catch (error) {
    console.error('Delete flat API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
