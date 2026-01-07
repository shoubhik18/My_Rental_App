import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

async function assertLandlordOrAdminForFlat(flatId: string, userId: string, userType: string) {
  if (userType === 'admin') return true;
  if (userType !== 'landlord') return false;
  
  const { data: flat } = await supabaseAdmin
    .from('flats')
    .select('apartment_id, apartments!flats_apartment_id_fkey(landlord_id)')
    .eq('id', flatId)
    .single();

  if (!flat) return false;
  
  const apartment = Array.isArray(flat.apartments) ? flat.apartments[0] : flat.apartments;
  return apartment && (apartment as { landlord_id: string }).landlord_id === userId;
}

// PUT /api/flats/[id]/request - Approve or reject a flat request
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { action, user_id, user_type } = body;

    if (!id || !action || !user_id || !user_type) {
      return NextResponse.json(
        { error: 'Flat ID, action, user_id, and user_type are required' },
        { status: 400 }
      );
    }

    if (action !== 'approve' && action !== 'reject') {
      return NextResponse.json(
        { error: 'Action must be either "approve" or "reject"' },
        { status: 400 }
      );
    }

    // Check permissions
    const hasPermission = await assertLandlordOrAdminForFlat(id, user_id, user_type);
    if (!hasPermission) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get current flat data with apartment info for notifications
    const { data: flat, error: flatError } = await supabaseAdmin
      .from('flats')
      .select(`
        flat_requested_by, 
        request_status, 
        status, 
        current_tenant_id,
        number,
        apartments!flats_apartment_id_fkey(
          id,
          name
        )
      `)
      .eq('id', id)
      .single();

    if (flatError || !flat) {
      return NextResponse.json({ error: 'Flat not found' }, { status: 404 });
    }

    if (flat.request_status !== 'pending' || !flat.flat_requested_by) {
      return NextResponse.json(
        { error: 'This flat does not have a pending request' },
        { status: 400 }
      );
    }

    // Get apartment info for notification
    const apartment = Array.isArray(flat.apartments) ? flat.apartments[0] : flat.apartments;
    const tenantId = flat.flat_requested_by;

    if (action === 'approve') {
      // Check if flat is already occupied
      if (flat.status === 'occupied' && flat.current_tenant_id) {
        return NextResponse.json(
          { error: 'Flat is already occupied' },
          { status: 400 }
        );
      }

      // Assign tenant to flat
      const { error: updateError } = await supabaseAdmin
        .from('flats')
        .update({
          current_tenant_id: flat.flat_requested_by,
          status: 'occupied',
          request_status: 'approved',
          flat_requested_by: null,
          request_date: null
        })
        .eq('id', id);

      if (updateError) {
        console.error('Error approving flat request:', updateError);
        return NextResponse.json(
          { error: 'Failed to approve request' },
          { status: 500 }
        );
      }

      // Create notification for tenant
      try {
        await supabaseAdmin
          .from('notifications')
          .insert({
            user_id: tenantId,
            type: 'flat_request_approved',
            title: 'Flat Request Approved',
            message: `Your request for Flat ${flat.number} in ${apartment?.name || 'the property'} has been approved`,
            data: {
              flat_id: id,
              flat_number: flat.number,
              apartment_id: apartment?.id,
              apartment_name: apartment?.name
            },
            is_read: false
          });
      } catch (notificationError) {
        // Log error but don't fail the request
        console.error('Error creating approval notification for tenant:', notificationError);
      }

      return NextResponse.json({ message: 'Flat request approved successfully' });
    } else {
      // Reject the request
      const { error: updateError } = await supabaseAdmin
        .from('flats')
        .update({
          request_status: 'rejected',
          flat_requested_by: null,
          request_date: null
        })
        .eq('id', id);

      if (updateError) {
        console.error('Error rejecting flat request:', updateError);
        return NextResponse.json(
          { error: 'Failed to reject request' },
          { status: 500 }
        );
      }

      // Create notification for tenant
      try {
        await supabaseAdmin
          .from('notifications')
          .insert({
            user_id: tenantId,
            type: 'flat_request_rejected',
            title: 'Flat Request Rejected',
            message: `Your request for Flat ${flat.number} in ${apartment?.name || 'the property'} has been rejected`,
            data: {
              flat_id: id,
              flat_number: flat.number,
              apartment_id: apartment?.id,
              apartment_name: apartment?.name
            },
            is_read: false
          });
      } catch (notificationError) {
        // Log error but don't fail the request
        console.error('Error creating rejection notification for tenant:', notificationError);
      }

      return NextResponse.json({ message: 'Flat request rejected successfully' });
    }

  } catch (error) {
    console.error('Flat request action API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

