import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/maintenance-requests/[id] - Get single maintenance request with details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: 'Maintenance request ID is required' },
        { status: 400 }
      );
    }

    // Fetch maintenance request with related data
    const { data: maintenanceRequest, error } = await supabase
      .from('maintenance_requests')
      .select(`
        *,
        tenant:user_profiles!maintenance_requests_tenant_id_fkey(
          id,
          full_name,
          email,
          phone_number
        ),
        flat:flats!maintenance_requests_flat_id_fkey(
          id,
          number,
          bhk,
          apartment:apartments!flats_apartment_id_fkey(
            id,
            name,
            category,
            full_address
          )
        )
      `)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Maintenance request not found' },
          { status: 404 }
        );
      }
      console.error('Error fetching maintenance request:', error);
      return NextResponse.json(
        { error: 'Failed to fetch maintenance request' },
        { status: 500 }
      );
    }

    return NextResponse.json({ maintenanceRequest });

  } catch (error) {
    console.error('Get maintenance request API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/maintenance-requests/[id] - Update maintenance request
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
        { error: 'Maintenance request ID is required' },
        { status: 400 }
      );
    }

    // Extract fields
    const title = formData.get('request_title') as string; // Map to existing 'title' field
    const priority = formData.get('priority') as string;
    const description = formData.get('description') as string;
    const status = formData.get('status') as string;
    const landlord_note = formData.get('landlord_note') as string;
    const user_id = formData.get('user_id') as string;
    const user_type = formData.get('user_type') as string;
    
    // Handle media files (for tenant updates)
    const mediaFiles = formData.getAll('media_files') as File[];
    const delete_media = formData.get('delete_media') === 'true';

    // Validation
    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'user_id and user_type are required' },
        { status: 400 }
      );
    }

    // Get existing maintenance request
    const { data: existingRequest } = await supabase
      .from('maintenance_requests')
      .select('*')
      .eq('id', id)
      .single();

    if (!existingRequest) {
      return NextResponse.json(
        { error: 'Maintenance request not found' },
        { status: 404 }
      );
    }

    // Check permissions based on user type
    if (user_type === 'tenant') {
      // Tenants can only update their own requests (description, media, priority, title)
      if (existingRequest.tenant_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only update your own maintenance requests' },
          { status: 403 }
        );
      }

      // Tenants cannot change status or landlord notes
      if (status || landlord_note) {
        return NextResponse.json(
          { error: 'Tenants cannot change status or landlord notes' },
          { status: 403 }
        );
      }

      // Validate priority if provided
      if (priority) {
        const validPriorities = ['low', 'medium', 'high', 'urgent'];
        if (!validPriorities.includes(priority)) {
          return NextResponse.json(
            { error: `Priority must be one of: ${validPriorities.join(', ')}` },
            { status: 400 }
          );
        }
      }

    } else if (user_type === 'landlord') {
      // Landlords can update status and add notes
      if (!status) {
        return NextResponse.json(
          { error: 'Status is required for landlord updates' },
          { status: 400 }
        );
      }

      // Validate status
      const validStatuses = ['pending', 'accepted', 'rejected', 'in_progress', 'completed'];
      if (!validStatuses.includes(status)) {
        return NextResponse.json(
          { error: `Status must be one of: ${validStatuses.join(', ')}` },
          { status: 400 }
        );
      }

      // Check if landlord owns the apartment (via flat)
      const { data: flat } = await supabase
        .from('flats')
        .select('apartment_id')
        .eq('id', existingRequest.flat_id)
        .single();

      if (!flat) {
        return NextResponse.json(
          { error: 'Flat not found' },
          { status: 404 }
        );
      }

      const { data: apartment } = await supabase
        .from('apartments')
        .select('landlord_id')
        .eq('id', flat.apartment_id)
        .single();

      if (!apartment || apartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only update maintenance requests for your own apartments' },
          { status: 403 }
        );
      }

      // Landlords cannot change tenant-specific fields
      if (title || priority || description) {
        return NextResponse.json(
          { error: 'Landlords cannot change request title, priority, or description' },
          { status: 403 }
        );
      }

    } else if (user_type === 'admin') {
      // Admins can update everything
      // No additional validation needed
    } else {
      return NextResponse.json(
        { error: 'Invalid user type' },
        { status: 400 }
      );
    }

    // Handle media file management for tenants
    let mediaUrls = existingRequest.media_urls || [];
    if (user_type === 'tenant') {
      if (delete_media) {
        // Delete existing media files from storage
        if (mediaUrls.length > 0) {
          // Get apartment_id for file deletion
          const { data: flat } = await supabase
            .from('flats')
            .select('apartment_id')
            .eq('id', existingRequest.flat_id)
            .single();

          if (flat) {
            for (const url of mediaUrls) {
              try {
                const fileName = url.split('/').pop();
                if (fileName) {
                  await supabase.storage
                    .from('property-media')
                    .remove([`maintenance/${flat.apartment_id}/${fileName}`]);
                }
              } catch (error) {
                console.error('Error deleting file from storage:', error);
              }
            }
          }
        }
        mediaUrls = [];
      }

      // Upload new media files
      if (mediaFiles && mediaFiles.length > 0) {
        // Get apartment_id for file upload
        const { data: flat } = await supabase
          .from('flats')
          .select('apartment_id')
          .eq('id', existingRequest.flat_id)
          .single();

        if (!flat) {
          return NextResponse.json(
            { error: 'Flat not found' },
            { status: 404 }
          );
        }

        for (const file of mediaFiles) {
          if (file.size > 0) {
            // Validate file size (10MB limit)
            if (file.size > 10 * 1024 * 1024) {
              return NextResponse.json(
                { error: 'Media files must be less than 10MB each' },
                { status: 400 }
              );
            }

            // Validate file type (images only)
            const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
            if (!validTypes.includes(file.type)) {
              return NextResponse.json(
                { error: 'Only JPEG, PNG, and WebP images are allowed' },
                { status: 400 }
              );
            }

            // Upload file to Supabase storage
            const fileName = `maintenance/${flat.apartment_id}/${Date.now()}_${file.name}`;
            const { error: fileError } = await supabase.storage
              .from('property-media')
              .upload(fileName, file, {
                contentType: file.type,
                cacheControl: '3600'
              });

            if (fileError) {
              console.error('Error uploading media file:', fileError);
              return NextResponse.json(
                { error: 'Failed to upload media file' },
                { status: 500 }
              );
            }

            // Get file public URL
            const fileUrl = supabase.storage
              .from('property-media')
              .getPublicUrl(fileName).data.publicUrl;
            
            mediaUrls.push(fileUrl);
          }
        }
      }
    }

    // Prepare update data
    const updateData: Record<string, unknown> = {};
    
    if (user_type === 'tenant') {
      if (title) updateData.title = title;
      if (priority) updateData.priority = priority;
      if (description) updateData.description = description;
      updateData.media_urls = mediaUrls;
    } else if (user_type === 'landlord') {
      updateData.status = status;
      if (landlord_note) updateData.notes = landlord_note; // Use existing 'notes' field
    } else if (user_type === 'admin') {
      if (title) updateData.title = title;
      if (priority) updateData.priority = priority;
      if (description) updateData.description = description;
      if (status) updateData.status = status;
      if (landlord_note) updateData.notes = landlord_note;
      updateData.media_urls = mediaUrls;
    }

    // Update maintenance request
    const { data: maintenanceRequest, error } = await supabase
      .from('maintenance_requests')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating maintenance request:', error);
      return NextResponse.json(
        { error: 'Failed to update maintenance request' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Maintenance request updated successfully',
      maintenanceRequest
    });

  } catch (error) {
    console.error('Update maintenance request API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/maintenance-requests/[id] - Delete maintenance request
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
        { error: 'Maintenance request ID is required' },
        { status: 400 }
      );
    }

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Get existing maintenance request
    const { data: existingRequest } = await supabase
      .from('maintenance_requests')
      .select('*')
      .eq('id', id)
      .single();

    if (!existingRequest) {
      return NextResponse.json(
        { error: 'Maintenance request not found' },
        { status: 404 }
      );
    }

    // Check permissions
    if (user_type === 'tenant') {
      // Tenants can only delete their own requests
      if (existingRequest.tenant_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only delete your own maintenance requests' },
          { status: 403 }
        );
      }
    } else if (user_type === 'landlord') {
      // Landlords can delete requests for their apartments (via flat)
      const { data: flat } = await supabase
        .from('flats')
        .select('apartment_id')
        .eq('id', existingRequest.flat_id)
        .single();

      if (!flat) {
        return NextResponse.json(
          { error: 'Flat not found' },
          { status: 404 }
        );
      }

      const { data: apartment } = await supabase
        .from('apartments')
        .select('landlord_id')
        .eq('id', flat.apartment_id)
        .single();

      if (!apartment || apartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only delete maintenance requests for your own apartments' },
          { status: 403 }
        );
      }
    } else if (user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Invalid user type' },
        { status: 400 }
      );
    }

    // Delete media files from storage
    if (existingRequest.media_urls && existingRequest.media_urls.length > 0) {
      // Get apartment_id for file deletion
      const { data: flat } = await supabase
        .from('flats')
        .select('apartment_id')
        .eq('id', existingRequest.flat_id)
        .single();

      if (flat) {
        for (const url of existingRequest.media_urls) {
          try {
            const fileName = url.split('/').pop();
            if (fileName) {
              await supabase.storage
                .from('property-media')
                .remove([`maintenance/${flat.apartment_id}/${fileName}`]);
            }
          } catch (error) {
            console.error('Error deleting file from storage:', error);
          }
        }
      }
    }

    // Delete maintenance request
    const { error } = await supabase
      .from('maintenance_requests')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting maintenance request:', error);
      return NextResponse.json(
        { error: 'Failed to delete maintenance request' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Maintenance request deleted successfully'
    });

  } catch (error) {
    console.error('Delete maintenance request API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
