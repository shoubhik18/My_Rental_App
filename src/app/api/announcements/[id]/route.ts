import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/announcements/[id] - Get single announcement
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'user_id and user_type are required' },
        { status: 400 }
      );
    }

    // Get announcement
    const { data: announcement, error: announcementError } = await supabaseAdmin
      .from('announcements')
      .select(`
        *,
        created_by_profile:user_profiles!announcements_created_by_fkey(
          id,
          full_name,
          email
        )
      `)
      .eq('id', id)
      .single();

    if (announcementError || !announcement) {
      return NextResponse.json(
        { error: 'Announcement not found' },
        { status: 404 }
      );
    }

    // Check access based on user type
    if (user_type === 'landlord' || user_type === 'admin') {
      // Landlords can view their own announcements
      if (user_type === 'landlord' && announcement.created_by !== user_id) {
        return NextResponse.json(
          { error: 'You can only view your own announcements' },
          { status: 403 }
        );
      }
    } else if (user_type === 'tenant') {
      // Verify tenant has access to this announcement
      const { data: tenantFlat } = await supabaseAdmin
        .from('flats')
        .select(`
          id,
          apartment_id,
          floor,
          apartment:apartments!flats_apartment_id_fkey(
            id,
            landlord_id
          )
        `)
        .eq('current_tenant_id', user_id)
        .single();

      if (!tenantFlat) {
        return NextResponse.json(
          { error: 'Tenant not assigned to any flat' },
          { status: 403 }
        );
      }

      const apartment = Array.isArray(tenantFlat.apartment) ? tenantFlat.apartment[0] : tenantFlat.apartment;
      
      let hasAccess = false;
      if (announcement.target_type === 'all_apartments') {
        hasAccess = apartment?.landlord_id === announcement.created_by;
      } else if (announcement.target_type === 'specific_apartments') {
        const apartmentIds = announcement.target_data?.apartment_ids || [];
        hasAccess = apartmentIds.includes(tenantFlat.apartment_id);
      } else if (announcement.target_type === 'specific_floors') {
        const targetApartmentId = announcement.target_data?.apartment_id;
        const targetFloors = announcement.target_data?.floor_numbers || [];
        hasAccess = targetApartmentId === tenantFlat.apartment_id && 
                   targetFloors.includes(tenantFlat.floor?.toString());
      } else if (announcement.target_type === 'specific_flats') {
        const flatIds = announcement.target_data?.flat_ids || [];
        hasAccess = flatIds.includes(tenantFlat.id);
      }

      if (!hasAccess) {
        return NextResponse.json(
          { error: 'You do not have access to this announcement' },
          { status: 403 }
        );
      }

      // Check read status
      const { data: readRecord } = await supabaseAdmin
        .from('announcement_reads')
        .select('read_at')
        .eq('announcement_id', id)
        .eq('tenant_id', user_id)
        .single();

      return NextResponse.json({
        announcement: {
          ...announcement,
          is_read: !!readRecord,
          read_at: readRecord?.read_at || null
        }
      });
    }

    return NextResponse.json({
      announcement
    });

  } catch (error) {
    console.error('Get announcement error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}


