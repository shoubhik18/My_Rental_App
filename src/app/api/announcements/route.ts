import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// POST /api/announcements - Create announcement (landlord only)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, message, target_type, target_data, priority, user_id, user_type } = body;

    // Validation
    if (!title || !message || !target_type || !user_id || !user_type) {
      return NextResponse.json(
        { error: 'Title, message, target_type, user_id, and user_type are required' },
        { status: 400 }
      );
    }

    // Validate user type
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can create announcements' },
        { status: 403 }
      );
    }

    // Validate target_type
    const validTargetTypes = ['all_apartments', 'specific_apartments', 'specific_floors', 'specific_flats'];
    if (!validTargetTypes.includes(target_type)) {
      return NextResponse.json(
        { error: `target_type must be one of: ${validTargetTypes.join(', ')}` },
        { status: 400 }
      );
    }

    // Validate priority
    const validPriorities = ['normal', 'high', 'urgent'];
    const announcementPriority = priority && validPriorities.includes(priority) ? priority : 'normal';

    // Validate target_data based on target_type
    if (target_type === 'specific_apartments') {
      if (!target_data || !target_data.apartment_ids || !Array.isArray(target_data.apartment_ids) || target_data.apartment_ids.length === 0) {
        return NextResponse.json(
          { error: 'apartment_ids array is required for specific_apartments target type' },
          { status: 400 }
        );
      }
      // Verify landlord owns these apartments
      if (user_type === 'landlord') {
        const { data: apartments } = await supabaseAdmin
          .from('apartments')
          .select('id, landlord_id')
          .in('id', target_data.apartment_ids);
        
        const invalidApartments = apartments?.filter(apt => apt.landlord_id !== user_id) || [];
        if (invalidApartments.length > 0) {
          return NextResponse.json(
            { error: 'You can only send announcements to your own apartments' },
            { status: 403 }
          );
        }
      }
    } else if (target_type === 'specific_floors') {
      if (!target_data || !target_data.apartment_id || !target_data.floor_numbers || !Array.isArray(target_data.floor_numbers) || target_data.floor_numbers.length === 0) {
        return NextResponse.json(
          { error: 'apartment_id and floor_numbers array are required for specific_floors target type' },
          { status: 400 }
        );
      }
      // Verify landlord owns this apartment
      if (user_type === 'landlord') {
        const { data: apartment } = await supabaseAdmin
          .from('apartments')
          .select('id, landlord_id')
          .eq('id', target_data.apartment_id)
          .single();
        
        if (!apartment || apartment.landlord_id !== user_id) {
          return NextResponse.json(
            { error: 'You can only send announcements to your own apartments' },
            { status: 403 }
          );
        }
      }
    } else if (target_type === 'specific_flats') {
      if (!target_data || !target_data.flat_ids || !Array.isArray(target_data.flat_ids) || target_data.flat_ids.length === 0) {
        return NextResponse.json(
          { error: 'flat_ids array is required for specific_flats target type' },
          { status: 400 }
        );
      }
      // Verify landlord owns these flats
      if (user_type === 'landlord') {
        const { data: flats } = await supabaseAdmin
          .from('flats')
          .select('id, apartment_id, apartment:apartments!flats_apartment_id_fkey(landlord_id)')
          .in('id', target_data.flat_ids);
        
        const invalidFlats = flats?.filter(flat => {
          const apartment = Array.isArray(flat.apartment) ? flat.apartment[0] : flat.apartment;
          return apartment?.landlord_id !== user_id;
        }) || [];
        
        if (invalidFlats.length > 0) {
          return NextResponse.json(
            { error: 'You can only send announcements to flats in your own apartments' },
            { status: 403 }
          );
        }
      }
    }

    // Create announcement
    const { data: announcement, error } = await supabaseAdmin
      .from('announcements')
      .insert({
        title: title.trim(),
        message: message.trim(),
        created_by: user_id,
        target_type,
        target_data: target_data || {},
        priority: announcementPriority
      })
      .select(`
        *,
        created_by_profile:user_profiles!announcements_created_by_fkey(
          id,
          full_name,
          email
        )
      `)
      .single();

    if (error) {
      console.error('Error creating announcement:', error);
      return NextResponse.json(
        { error: 'Failed to create announcement' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      announcement,
      message: 'Announcement created successfully'
    }, { status: 201 });

  } catch (error) {
    console.error('Create announcement error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// GET /api/announcements - Get landlord's announcements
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

    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can view announcements' },
        { status: 403 }
      );
    }

    // Get all announcements created by landlord
    const { data: announcements, error } = await supabaseAdmin
      .from('announcements')
      .select(`
        *,
        created_by_profile:user_profiles!announcements_created_by_fkey(
          id,
          full_name,
          email
        )
      `)
      .eq('created_by', user_id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching announcements:', error);
      return NextResponse.json(
        { error: 'Failed to fetch announcements' },
        { status: 500 }
      );
    }

    // Get read counts and tenant names for each announcement
    const announcementIds = announcements?.map(a => a.id) || [];
    const readCounts: Record<string, number> = {};
    const readTenants: Record<string, Array<{ id: string; full_name: string }>> = {};

    if (announcementIds.length > 0) {
      const { data: reads } = await supabaseAdmin
        .from('announcement_reads')
        .select(`
          announcement_id,
          tenant:user_profiles!announcement_reads_tenant_id_fkey(
            id,
            full_name
          )
        `)
        .in('announcement_id', announcementIds);

      interface ReadRecord {
        announcement_id: string;
        tenant: { id: string; full_name: string } | { id: string; full_name: string }[] | null;
      }

      (reads || []).forEach((read: ReadRecord) => {
        const annId = read.announcement_id;
        readCounts[annId] = (readCounts[annId] || 0) + 1;
        
        if (!readTenants[annId]) {
          readTenants[annId] = [];
        }
        
        const tenant = Array.isArray(read.tenant) ? read.tenant[0] : read.tenant;
        if (tenant && tenant.full_name) {
          readTenants[annId].push({
            id: tenant.id,
            full_name: tenant.full_name
          });
        }
      });
    }

    // Fetch targeting details (apartments, flats, floors)
    const allApartmentIds = new Set<string>();
    const allFlatIds = new Set<string>();
    
    announcements?.forEach(announcement => {
      if (announcement.target_type === 'specific_apartments') {
        (announcement.target_data?.apartment_ids || []).forEach((id: string) => allApartmentIds.add(id));
      } else if (announcement.target_type === 'specific_floors') {
        if (announcement.target_data?.apartment_id) {
          allApartmentIds.add(announcement.target_data.apartment_id);
        }
      } else if (announcement.target_type === 'specific_flats') {
        (announcement.target_data?.flat_ids || []).forEach((id: string) => allFlatIds.add(id));
      }
    });

    // Fetch apartment details
    const apartmentMap: Record<string, { id: string; name: string }> = {};
    if (allApartmentIds.size > 0) {
      const { data: apartments } = await supabaseAdmin
        .from('apartments')
        .select('id, name')
        .in('id', Array.from(allApartmentIds));
      
      (apartments || []).forEach(apt => {
        apartmentMap[apt.id] = { id: apt.id, name: apt.name };
      });
    }

    // Fetch flat details
    const flatMap: Record<string, { id: string; number: string; apartment_id: string; floor: number | null }> = {};
    if (allFlatIds.size > 0) {
      const { data: flats } = await supabaseAdmin
        .from('flats')
        .select('id, number, apartment_id, floor')
        .in('id', Array.from(allFlatIds));
      
      (flats || []).forEach(flat => {
        flatMap[flat.id] = {
          id: flat.id,
          number: flat.number,
          apartment_id: flat.apartment_id,
          floor: flat.floor
        };
      });
    }

    // Add read counts, tenant names, and targeting details to announcements
    interface TargetingDetails {
      type: string;
      description?: string;
      apartments?: Array<{ id: string; name: string }>;
      apartment?: { id: string; name: string } | null;
      floors?: string[];
      flatsByApartment?: Array<{
        apartment: { id: string; name: string } | null;
        flats: Array<{ id: string; number: string; apartment_id: string; floor: number | null }>;
      }>;
    }

    interface FlatInfo {
      id: string;
      number: string;
      apartment_id: string;
      floor: number | null;
    }

    const announcementsWithStats = announcements?.map(announcement => {
      let targetingDetails: TargetingDetails = { type: 'unknown' };
      
      if (announcement.target_type === 'all_apartments') {
        targetingDetails = { type: 'all_apartments', description: 'All Apartments' };
      } else if (announcement.target_type === 'specific_apartments') {
        const apartmentIds = announcement.target_data?.apartment_ids || [];
        targetingDetails = {
          type: 'specific_apartments',
          apartments: apartmentIds.map((id: string) => apartmentMap[id]).filter(Boolean)
        };
      } else if (announcement.target_type === 'specific_floors') {
        const apartmentId = announcement.target_data?.apartment_id;
        const floorNumbers = announcement.target_data?.floor_numbers || [];
        targetingDetails = {
          type: 'specific_floors',
          apartment: apartmentMap[apartmentId] || null,
          floors: floorNumbers
        };
      } else if (announcement.target_type === 'specific_flats') {
        const flatIds = announcement.target_data?.flat_ids || [];
        const flats = flatIds.map((id: string) => flatMap[id]).filter(Boolean) as FlatInfo[];
        // Group flats by apartment
        const flatsByApartment: Record<string, FlatInfo[]> = {};
        flats.forEach(flat => {
          if (!flatsByApartment[flat.apartment_id]) {
            flatsByApartment[flat.apartment_id] = [];
          }
          flatsByApartment[flat.apartment_id].push(flat);
        });
        targetingDetails = {
          type: 'specific_flats',
          flatsByApartment: Object.entries(flatsByApartment).map(([apartmentId, apartmentFlats]) => ({
            apartment: apartmentMap[apartmentId] || null,
            flats: apartmentFlats
          }))
        };
      }

      return {
        ...announcement,
        read_count: readCounts[announcement.id] || 0,
        read_tenants: readTenants[announcement.id] || [],
        targeting_details: targetingDetails
      };
    }) || [];

    return NextResponse.json({
      announcements: announcementsWithStats
    });

  } catch (error) {
    console.error('Get announcements error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}


