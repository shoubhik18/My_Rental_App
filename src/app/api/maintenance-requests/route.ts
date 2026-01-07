import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/maintenance-requests - List maintenance requests with filtering
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tenant_id = searchParams.get('tenant_id');
    const flat_id = searchParams.get('flat_id');
    const apartment_id = searchParams.get('apartment_id');
    const status = searchParams.get('status');
    const priority = searchParams.get('priority');
    const user_type = searchParams.get('user_type');
    const user_id = searchParams.get('user_id');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    console.log('Maintenance API called with params:', {
      user_type,
      user_id,
      apartment_id,
      tenant_id,
      status,
      priority,
      page,
      limit
    });

    let query = supabase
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
      `, { count: 'exact' });

    // Apply filters based on user type
    if (user_type === 'tenant' && tenant_id) {
      // Tenants can only see their own requests
      query = query.eq('tenant_id', tenant_id);
      console.log('Filtering for tenant:', tenant_id);
    } else if (user_type === 'landlord') {
      if (apartment_id) {
        // If specific apartment_id is provided, get all flats in that apartment first
        const { data: apartmentFlats } = await supabase
          .from('flats')
          .select('id')
          .eq('apartment_id', apartment_id);
        
        if (apartmentFlats && apartmentFlats.length > 0) {
          const flatIds = apartmentFlats.map(flat => flat.id);
          query = query.in('flat_id', flatIds);
        } else {
          // If apartment has no flats, return empty result
          return NextResponse.json({
            maintenanceRequests: [],
            pagination: {
              page,
              limit,
              total: 0,
              totalPages: 0
            }
          });
        }
      } else if (user_id) {
        // If no apartment_id but user_id is provided, get all apartments owned by this landlord
        // First, get all apartments owned by this landlord
        const { data: landlordApartments } = await supabase
          .from('apartments')
          .select('id')
          .eq('landlord_id', user_id);
        
        console.log('Landlord apartments found:', landlordApartments);
        
        if (landlordApartments && landlordApartments.length > 0) {
          const apartmentIds = landlordApartments.map(apt => apt.id);
          
          // Get all flats in these apartments
          const { data: landlordFlats } = await supabase
            .from('flats')
            .select('id')
            .in('apartment_id', apartmentIds);
          
          console.log('Landlord flats found:', landlordFlats);
          
          if (landlordFlats && landlordFlats.length > 0) {
            const flatIds = landlordFlats.map(flat => flat.id);
            // Filter maintenance requests for these flats
            query = query.in('flat_id', flatIds);
          } else {
            // If landlord has no flats, return empty result
            return NextResponse.json({
              maintenanceRequests: [],
              pagination: {
                page,
                limit,
                total: 0,
                totalPages: 0
              }
            });
          }
        } else {
          // If landlord has no apartments, return empty result
          return NextResponse.json({
            maintenanceRequests: [],
            pagination: {
              page,
              limit,
              total: 0,
              totalPages: 0
            }
          });
        }
      } else {
        return NextResponse.json(
          { error: 'For landlords, either apartment_id or user_id is required' },
          { status: 400 }
        );
      }
    } else if (user_type === 'admin') {
      // Admins can see all requests
      // No additional filtering needed
    } else {
      console.log('Invalid parameters received:', {
        user_type,
        tenant_id,
        user_id,
        apartment_id
      });
      return NextResponse.json(
        { error: 'Invalid user type or missing parameters' },
        { status: 400 }
      );
    }

    // Apply additional filters
    if (status) {
      query = query.eq('status', status);
    }
    if (priority) {
      query = query.eq('priority', priority);
    }
    if (flat_id) {
      query = query.eq('flat_id', flat_id);
    }

    // Apply pagination
    query = query.order('created_at', { ascending: false });
    query = query.range(offset, offset + limit - 1);

    const { data: maintenanceRequests, error, count } = await query;

    console.log('Maintenance requests query result:', {
      count: maintenanceRequests?.length,
      total: count,
      error: error?.message
    });

    if (error) {
      console.error('Error fetching maintenance requests:', error);
      return NextResponse.json(
        { error: 'Failed to fetch maintenance requests' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      maintenanceRequests: maintenanceRequests || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit)
      }
    });

  } catch (error) {
    console.error('Maintenance requests API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/maintenance-requests - Create new maintenance request (tenants only)
export async function POST(request: NextRequest) {
  try {
    // Handle multipart form data for file uploads
    const formData = await request.formData();
    
    // Extract text fields
    const tenant_id = formData.get('tenant_id') as string;
    const flat_id = formData.get('flat_id') as string;
    const title = formData.get('request_title') as string; // Map to existing 'title' field
    const priority = formData.get('priority') as string;
    const description = formData.get('description') as string;
    
    // Handle media files
    const mediaFiles = formData.getAll('media_files') as File[];

    // Validation
    if (!tenant_id || !flat_id || !title || !priority || !description) {
      return NextResponse.json(
        { error: 'tenant_id, flat_id, request_title, priority, and description are required' },
        { status: 400 }
      );
    }

    // Validate priority
    const validPriorities = ['low', 'medium', 'high', 'urgent'];
    if (!validPriorities.includes(priority)) {
      return NextResponse.json(
        { error: `Priority must be one of: ${validPriorities.join(', ')}` },
        { status: 400 }
      );
    }

    // Verify tenant exists and has access to the flat
    const { data: tenant } = await supabase
      .from('user_profiles')
      .select('user_type')
      .eq('id', tenant_id)
      .single();

    if (!tenant || tenant.user_type !== 'tenant') {
      return NextResponse.json(
        { error: 'Invalid tenant ID or user type' },
        { status: 400 }
      );
    }

    // Verify flat exists and get apartment_id for file storage
    const { data: flat } = await supabase
      .from('flats')
      .select('apartment_id')
      .eq('id', flat_id)
      .single();

    if (!flat) {
      return NextResponse.json(
        { error: 'Invalid flat ID' },
        { status: 400 }
      );
    }

    // Handle media file uploads
    const mediaUrls: string[] = [];
    if (mediaFiles && mediaFiles.length > 0) {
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

    // Create maintenance request record using existing table structure
    const { data: maintenanceRequest, error } = await supabase
      .from('maintenance_requests')
      .insert({
        tenant_id,
        flat_id,
        title, // Use existing 'title' field
        description,
        priority,
        status: 'pending',
        media_urls: mediaUrls,
        notes: null, // Will be used for landlord notes
        assigned_to: null,
        estimated_cost: null,
        actual_cost: null
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating maintenance request:', error);
      return NextResponse.json(
        { error: 'Failed to create maintenance request' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Maintenance request created successfully',
      maintenanceRequest
    }, { status: 201 });

  } catch (error) {
    console.error('Create maintenance request API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
