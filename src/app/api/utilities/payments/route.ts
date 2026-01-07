import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/utilities/payments - Fetch utility payments (all payment types except rent) for landlord
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id') as string | null;
    const user_type = searchParams.get('user_type') as string | null;
    const status = searchParams.get('status') as string | null;
    const payment_type = searchParams.get('payment_type') as string | null;

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'user_id and user_type are required' },
        { status: 400 }
      );
    }

    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can view utility payments' },
        { status: 403 }
      );
    }

    // Get all apartments owned by this landlord
    const { data: apartments, error: aptError } = await supabaseAdmin
      .from('apartments')
      .select('id')
      .eq('landlord_id', user_id);

    if (aptError) {
      console.error('Error fetching landlord apartments:', aptError);
      return NextResponse.json(
        { error: 'Failed to fetch apartments' },
        { status: 500 }
      );
    }

    if (!apartments || apartments.length === 0) {
      return NextResponse.json({ payments: [], stats: { total: 0, paid: 0, pending: 0, overdue: 0 } });
    }

    const apartmentIds = apartments.map(apt => apt.id);

    // Get all flats in landlord's apartments
    const { data: flats, error: flatsError } = await supabaseAdmin
      .from('flats')
      .select('id')
      .in('apartment_id', apartmentIds);

    if (flatsError) {
      console.error('Error fetching flats:', flatsError);
      return NextResponse.json(
        { error: 'Failed to fetch flats' },
        { status: 500 }
      );
    }

    if (!flats || flats.length === 0) {
      return NextResponse.json({ payments: [], stats: { total: 0, paid: 0, pending: 0, overdue: 0 } });
    }

    const flatIds = flats.map(flat => flat.id);

    // Build query for utility payments (exclude rent)
    let query = supabaseAdmin
      .from('payments')
      .select(`
        *,
        payer:user_profiles!payments_payer_id_fkey(
          id,
          full_name,
          email,
          phone_number
        ),
        flat:flats!payments_flat_id_fkey(
          id,
          number,
          apartment:apartments!flats_apartment_id_fkey(
            id,
            name,
            full_address
          )
        )
      `)
      .in('flat_id', flatIds)
      .eq('payer_type', 'tenant')
      .neq('payment_type', 'rent') // Exclude rent payments
      .order('created_at', { ascending: false });

    // Apply filters
    if (status) {
      query = query.eq('status', status);
    }

    if (payment_type) {
      query = query.eq('payment_type', payment_type);
    }

    const { data: payments, error } = await query;

    if (error) {
      console.error('Error fetching utility payments:', error);
      return NextResponse.json(
        { error: 'Failed to fetch utility payments' },
        { status: 500 }
      );
    }

    // Calculate stats
    const allPayments = payments || [];
    const total = allPayments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const paid = allPayments
      .filter(p => p.status === 'paid')
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const pending = allPayments
      .filter(p => p.status === 'pending')
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const overdue = allPayments
      .filter(p => p.status === 'overdue')
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

    return NextResponse.json({
      payments: allPayments,
      stats: {
        total,
        paid,
        pending,
        overdue
      }
    });

  } catch (error) {
    console.error('Utility payments API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

