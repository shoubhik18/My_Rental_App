import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// PUT /api/announcements/[id]/read - Mark announcement as read
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { user_id, user_type } = body;

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'user_id and user_type are required' },
        { status: 400 }
      );
    }

    if (user_type !== 'tenant') {
      return NextResponse.json(
        { error: 'Only tenants can mark announcements as read' },
        { status: 403 }
      );
    }

    // Verify announcement exists and tenant has access to it
    const { data: announcement, error: announcementError } = await supabaseAdmin
      .from('announcements')
      .select('*')
      .eq('id', id)
      .single();

    if (announcementError || !announcement) {
      return NextResponse.json(
        { error: 'Announcement not found' },
        { status: 404 }
      );
    }

    // Verify tenant has access to this announcement by checking their flat assignment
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
    
    // Check if announcement targets this tenant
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

    // Check if already read
    const { data: existingRead } = await supabaseAdmin
      .from('announcement_reads')
      .select('id')
      .eq('announcement_id', id)
      .eq('tenant_id', user_id)
      .single();

    if (existingRead) {
      // Already marked as read
      return NextResponse.json({
        message: 'Announcement already marked as read',
        read: true
      });
    }

    // Mark as read
    const { error: readError } = await supabaseAdmin
      .from('announcement_reads')
      .insert({
        announcement_id: id,
        tenant_id: user_id
      });

    if (readError) {
      console.error('Error marking announcement as read:', readError);
      return NextResponse.json(
        { error: 'Failed to mark announcement as read' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Announcement marked as read',
      read: true
    });

  } catch (error) {
    console.error('Mark announcement as read error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}


