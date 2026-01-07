import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/apartments/[id] - Get single apartment with details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: 'Apartment ID is required' },
        { status: 400 }
      );
    }

    // Fetch apartment with related data
    const { data: apartment, error } = await supabase
      .from('apartments')
      .select(`
        *,
        landlord:user_profiles!apartments_landlord_id_fkey(
          id,
          full_name,
          email,
          phone_number,
          whatsapp_number
        ),
        flats(
          id,
          number,
          bhk,
          status,
          floor,
          rent_amount,
          furniture_list,
          flat_type,
          utilities,
          advance_amount,
          number_of_tenants,
          current_tenant_id,
          media_urls,
          flat_requested_by,
          request_status,
          request_date,
          tenant:user_profiles!flats_current_tenant_id_fkey(
            id,
            full_name,
            email,
            phone_number
          ),
          requesting_tenant:user_profiles!flats_flat_requested_by_fkey(
            id,
            full_name,
            email,
            phone_number
          )
        ),
        employees(
          id,
          employee_id,
          full_name,
          role,
          status,
          phone_number,
          email
        ),
        utilities(
          id,
          utility_name,
          due_date,
          amount,
          status,
          responsible_party
        )
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Apartment not found' },
          { status: 404 }
        );
      }
      console.error('Error fetching apartment:', error);
      return NextResponse.json(
        { error: 'Failed to fetch apartment' },
        { status: 500 }
      );
    }

    return NextResponse.json({ apartment });

  } catch (error) {
    console.error('Get apartment API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/apartments/[id] - Update apartment (landlords and admins only)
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
        { error: 'Apartment ID is required' },
        { status: 400 }
      );
    }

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
    const watchman_id = formData.get('watchman_id') as string;
    const watchman_shift_timings = formData.get('watchman_shift_timings') as string;
    const user_id = formData.get('user_id') as string;
    const user_type = formData.get('user_type') as string;
    
    // Handle image files and deletion requests
    const mainImage = formData.get('main_image') as File;
    const additionalImages = formData.getAll('additional_images') as File[];
    const deleteMainImage = formData.get('delete_main_image') === 'true';
    const deleteAdditionalImages = formData.get('delete_additional_images') === 'true';
    const keepExistingImages = formData.get('keep_existing_images') === 'true';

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
        { status: 400 }
      );
    }

    // Get user info from form data (in production, verify JWT token)

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to update this apartment
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can update apartments' },
        { status: 403 }
      );
    }

    // For landlords, ensure they can only update their own apartments
    if (user_type === 'landlord') {
      const { data: existingApartment } = await supabase
        .from('apartments')
        .select('landlord_id')
        .eq('id', id)
        .single();

      if (!existingApartment || existingApartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only update your own apartments' },
          { status: 403 }
        );
      }
    }

    // Get existing apartment data to handle image management
    const { data: existingApartment } = await supabase
      .from('apartments')
      .select('main_image_url, additional_images')
      .eq('id', id)
      .single();

    if (!existingApartment) {
      return NextResponse.json(
        { error: 'Apartment not found' },
        { status: 404 }
      );
    }

    // Handle image uploads and deletions
    let mainImageUrl = existingApartment.main_image_url;
    let additionalImageUrls = existingApartment.additional_images || [];

    // Handle main image deletion or replacement
    if (deleteMainImage) {
      // Delete existing main image from storage if it exists
      if (existingApartment.main_image_url) {
        try {
          // Extract file path from URL for deletion
          const urlParts = existingApartment.main_image_url.split('/');
          const fileName = urlParts[urlParts.length - 1];
          const filePath = `apartments/${user_id}/${fileName}`;
          
          const { error: deleteError } = await supabase.storage
            .from('property-media')
            .remove([filePath]);
          
          if (deleteError) {
            console.error('Error deleting old main image:', deleteError);
          }
        } catch (error) {
          console.error('Error processing main image deletion:', error);
        }
      }
      mainImageUrl = null;
    } else if (mainImage && mainImage.size > 0) {
      // Delete old main image before uploading new one
      if (existingApartment.main_image_url) {
        try {
          const urlParts = existingApartment.main_image_url.split('/');
          const fileName = urlParts[urlParts.length - 1];
          const filePath = `apartments/${user_id}/${fileName}`;
          
          await supabase.storage
            .from('property-media')
            .remove([filePath]);
        } catch (error) {
          console.error('Error deleting old main image:', error);
        }
      }

      // Validate file size (10MB limit)
      if (mainImage.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Main image must be less than 10MB' },
          { status: 400 }
        );
      }

      // Upload new main image to Supabase storage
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
      mainImageUrl = supabase.storage
        .from('property-media')
        .getPublicUrl(mainImageFileName).data.publicUrl;
    }

    // Handle additional images deletion or replacement
    if (deleteAdditionalImages) {
      // Delete all existing additional images from storage
      if (existingApartment.additional_images && existingApartment.additional_images.length > 0) {
        try {
          const filesToDelete = existingApartment.additional_images.map((url: string) => {
            const urlParts = url.split('/');
            const fileName = urlParts[urlParts.length - 1];
            return `apartments/${user_id}/${fileName}`;
          });
          
          const { error: deleteError } = await supabase.storage
            .from('property-media')
            .remove(filesToDelete);
          
          if (deleteError) {
            console.error('Error deleting additional images:', deleteError);
          }
        } catch (error) {
          console.error('Error processing additional images deletion:', error);
        }
      }
      additionalImageUrls = [];
    } else if (additionalImages.length > 0) {
      // If new additional images are provided, replace all existing ones
      if (!keepExistingImages) {
        // Delete all existing additional images
        if (existingApartment.additional_images && existingApartment.additional_images.length > 0) {
          try {
            const filesToDelete = existingApartment.additional_images.map((url: string) => {
              const urlParts = url.split('/');
              const fileName = urlParts[urlParts.length - 1];
              return `apartments/${user_id}/${fileName}`;
            });
            
            await supabase.storage
              .from('property-media')
              .remove(filesToDelete);
          } catch (error) {
            console.error('Error deleting old additional images:', error);
          }
        }
        additionalImageUrls = [];
      }

      // Upload new additional images
      for (const img of additionalImages) {
        if (img.size > 0) {
          // Validate file size (10MB limit)
          if (img.size > 10 * 1024 * 1024) {
            return NextResponse.json(
              { error: 'Additional images must be less than 10MB each' },
              { status: 400 }
            );
          }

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
    }

    // Prepare update data
    const updateData = {
      name,
      category,
      full_address,
      map_link: map_link || null,
      area_sqft: area_sqft || null,
      // Specific amenity fields
      lift_available: lift_available || false,
      security_available: security_available || false,
      power_backup_available: power_backup_available || false,
      water_supply_available: water_supply_available || false,
      parking_available: parking_available || false,
      main_image_url: mainImageUrl,
      additional_images: additionalImageUrls,
      updated_at: new Date().toISOString()
    };

    // Update apartment
    const { data: apartment, error } = await supabase
      .from('apartments')
      .update(updateData)
      .eq('id', id)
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
      console.error('Error updating apartment:', error);
      return NextResponse.json(
        { error: 'Failed to update apartment' },
        { status: 500 }
      );
    }

    // Handle watchman assignment
    if (watchman_id) {
      // First, remove any existing watchman from this apartment
      await supabase
        .from('employees')
        .update({ apartment_id: null })
        .eq('apartment_id', id)
        .in('role', ['watchman', 'security']);

      // Assign the new watchman to this apartment
      const { error: watchmanError } = await supabase
        .from('employees')
        .update({ 
          apartment_id: id,
          shift_timings: watchman_shift_timings || null
        })
        .eq('id', watchman_id);

      if (watchmanError) {
        console.error('Error assigning watchman:', watchmanError);
        // Don't fail the entire request, just log the error
      }
    } else {
      // If no watchman selected, remove any existing watchman from this apartment
      await supabase
        .from('employees')
        .update({ apartment_id: null })
        .eq('apartment_id', id)
        .in('role', ['watchman', 'security']);
    }

    return NextResponse.json({
      message: 'Apartment updated successfully',
      apartment
    });

  } catch (error) {
    console.error('Update apartment API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/apartments/[id] - Delete apartment (landlords and admins only)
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
        { error: 'Apartment ID is required' },
        { status: 400 }
      );
    }

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to delete this apartment
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can delete apartments' },
        { status: 403 }
      );
    }

    // For landlords, ensure they can only delete their own apartments
    if (user_type === 'landlord') {
      const { data: existingApartment } = await supabase
        .from('apartments')
        .select('landlord_id')
        .eq('id', id)
        .single();

      if (!existingApartment || existingApartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only delete your own apartments' },
          { status: 403 }
        );
      }
    }

    // Check if apartment has active tenants
    const { data: flatIds } = await supabase
      .from('flats')
      .select('id')
      .eq('apartment_id', id);

    if (flatIds && flatIds.length > 0) {
      const flatIdArray = flatIds.map(f => f.id);
      const { data: activeContracts } = await supabase
        .from('tenant_contracts')
        .select('id')
        .eq('status', 'active')
        .in('flat_id', flatIdArray);

      if (activeContracts && activeContracts.length > 0) {
        return NextResponse.json(
          { error: 'Cannot delete apartment with active tenants. Please terminate all contracts first.' },
          { status: 400 }
        );
      }
    }

    // Delete apartment (this will cascade to flats due to foreign key constraints)
    const { error } = await supabase
      .from('apartments')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting apartment:', error);
      return NextResponse.json(
        { error: 'Failed to delete apartment' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Apartment deleted successfully'
    });

  } catch (error) {
    console.error('Delete apartment API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
