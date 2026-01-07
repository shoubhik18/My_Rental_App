import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/announcements/tenant - Get tenant's announcements with read status
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'user_id and user_type are required' },
        { status: 400 }
      );
    }

    if (user_type !== 'tenant') {
      return NextResponse.json(
        { error: 'Only tenants can access this endpoint' },
        { status: 403 }
      );
    }

    // Get tenant's current flat assignment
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
      // Tenant not assigned to any flat - return empty list
      return NextResponse.json({
        announcements: [],
        unread_count: 0
      });
    }

    const apartment = Array.isArray(tenantFlat.apartment) ? tenantFlat.apartment[0] : tenantFlat.apartment;
    const landlordId = apartment?.landlord_id;

    if (!landlordId) {
      return NextResponse.json({
        announcements: [],
        unread_count: 0
      });
    }

    // Get all announcements that target this tenant
    // This is complex because we need to check multiple targeting conditions
    const { data: allAnnouncements, error: announcementsError } = await supabaseAdmin
      .from('announcements')
      .select('*')
      .eq('created_by', landlordId)
      .order('created_at', { ascending: false });

    if (announcementsError) {
      console.error('Error fetching announcements:', announcementsError);
      return NextResponse.json(
        { error: 'Failed to fetch announcements' },
        { status: 500 }
      );
    }

    // Filter announcements based on targeting
    const targetedAnnouncements = (allAnnouncements || []).filter(announcement => {
      if (announcement.target_type === 'all_apartments') {
        return true; // All apartments of this landlord
      } else if (announcement.target_type === 'specific_apartments') {
        const apartmentIds = announcement.target_data?.apartment_ids || [];
        return apartmentIds.includes(tenantFlat.apartment_id);
      } else if (announcement.target_type === 'specific_floors') {
        const targetApartmentId = announcement.target_data?.apartment_id;
        const targetFloors = announcement.target_data?.floor_numbers || [];
        return targetApartmentId === tenantFlat.apartment_id && 
               targetFloors.includes(tenantFlat.floor?.toString());
      } else if (announcement.target_type === 'specific_flats') {
        const flatIds = announcement.target_data?.flat_ids || [];
        return flatIds.includes(tenantFlat.id);
      }
      return false;
    });

    // Get read status for these announcements
    const announcementIds = targetedAnnouncements.map(a => a.id);
    let readStatuses: Record<string, boolean> = {};

    if (announcementIds.length > 0) {
      const { data: reads } = await supabaseAdmin
        .from('announcement_reads')
        .select('announcement_id')
        .in('announcement_id', announcementIds)
        .eq('tenant_id', user_id);

      readStatuses = (reads || []).reduce((acc, read) => {
        acc[read.announcement_id] = true;
        return acc;
      }, {} as Record<string, boolean>);
    }

    // Get creator profile for each announcement
    const landlordIds = [...new Set(targetedAnnouncements.map(a => a.created_by))];
    const { data: landlords } = await supabaseAdmin
      .from('user_profiles')
      .select('id, full_name, email')
      .in('id', landlordIds);

    const landlordMap = (landlords || []).reduce((acc, landlord) => {
      acc[landlord.id] = landlord;
      return acc;
    }, {} as Record<string, { id: string; full_name: string; email: string }>);

    // Combine announcements with read status and creator info
    const announcementsWithStatus = targetedAnnouncements.map(announcement => ({
      ...announcement,
      is_read: readStatuses[announcement.id] || false,
      created_by_profile: landlordMap[announcement.created_by] || null
    }));

    // Calculate unread count
    const unreadCount = announcementsWithStatus.filter(a => !a.is_read).length;

    return NextResponse.json({
      announcements: announcementsWithStatus,
      unread_count: unreadCount
    });

  } catch (error) {
    console.error('Get tenant announcements error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}


