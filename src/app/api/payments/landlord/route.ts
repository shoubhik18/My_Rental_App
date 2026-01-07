import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/payments/landlord - Fetch all payments for landlord's properties
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id') as string | null;
    const user_type = searchParams.get('user_type') as string | null;
    const status = searchParams.get('status') as string | null;
    const payment_type = searchParams.get('payment_type') as string | null;
    const date_from = searchParams.get('date_from') as string | null;
    const date_to = searchParams.get('date_to') as string | null;

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'user_id and user_type are required' },
        { status: 400 }
      );
    }

    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can view payment data' },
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
      return NextResponse.json({ payments: [], stats: { totalCollected: 0, pending: 0, overdue: 0, collectionRate: 0 } });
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
      return NextResponse.json({ payments: [], stats: { totalCollected: 0, pending: 0, overdue: 0, collectionRate: 0 } });
    }

    const flatIds = flats.map(flat => flat.id);

    // First, get ALL payments for stats calculation (unfiltered)
    const { data: allPaymentsData, error: allPaymentsError } = await supabaseAdmin
      .from('payments')
      .select('amount, status')
      .in('flat_id', flatIds)
      .eq('payer_type', 'tenant');

    if (allPaymentsError) {
      console.error('Error fetching all payments for stats:', allPaymentsError);
    }

    // Build query for filtered payments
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
      .order('created_at', { ascending: false });

    // Apply filters
    if (status) {
      query = query.eq('status', status);
    }

    if (payment_type) {
      query = query.eq('payment_type', payment_type);
    }

    if (date_from) {
      query = query.gte('date_paid', date_from);
    }

    if (date_to) {
      query = query.lte('date_paid', date_to);
    }

    const { data: payments, error } = await query;

    if (error) {
      console.error('Error fetching payments:', error);
      return NextResponse.json(
        { error: 'Failed to fetch payments' },
        { status: 500 }
      );
    }

    // Calculate stats from ALL payments (not filtered)
    const allPayments = allPaymentsData || [];
    const totalCollected = allPayments
      .filter(p => p.status === 'paid')
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    
    const pending = allPayments
      .filter(p => p.status === 'pending')
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    
    const overdue = allPayments
      .filter(p => p.status === 'overdue')
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);

    const totalDue = allPayments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const collectionRate = totalDue > 0 ? Math.round((totalCollected / totalDue) * 100) : 0;

    return NextResponse.json({
      payments: payments || [],
      stats: {
        totalCollected,
        pending,
        overdue,
        collectionRate
      }
    });

  } catch (error) {
    console.error('Landlord payments API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

