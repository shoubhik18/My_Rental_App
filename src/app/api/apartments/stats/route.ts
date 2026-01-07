import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/apartments/stats - Get apartment statistics
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to view statistics
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can view apartment statistics' },
        { status: 403 }
      );
    }

    let apartmentQuery = supabase
      .from('apartments')
      .select('id, name, category, created_at');

    // For landlords, only show their own apartments
    if (user_type === 'landlord') {
      apartmentQuery = apartmentQuery.eq('landlord_id', user_id);
    }

    const { data: apartments, error: apartmentsError } = await apartmentQuery;

    if (apartmentsError) {
      console.error('Error fetching apartments for stats:', apartmentsError);
      return NextResponse.json(
        { error: 'Failed to fetch apartment statistics' },
        { status: 500 }
      );
    }

    // Get apartment IDs for further queries
    const apartmentIds = apartments?.map(apt => apt.id) || [];

    // Get flat statistics
    let flatStats = { total: 0, vacant: 0, occupied: 0, maintenance: 0 };
    if (apartmentIds.length > 0) {
      const { data: flats, error: flatsError } = await supabase
        .from('flats')
        .select('status')
        .in('apartment_id', apartmentIds);

      if (!flatsError && flats) {
        flatStats = {
          total: flats.length,
          vacant: flats.filter(f => f.status === 'vacant').length,
          occupied: flats.filter(f => f.status === 'occupied').length,
          maintenance: flats.filter(f => f.status === 'maintenance').length
        };
      }
    }

    // Get tenant statistics
    let tenantStats = { total: 0, active: 0, expired: 0 };
    if (apartmentIds.length > 0) {
      const { data: flatIds } = await supabase
        .from('flats')
        .select('id')
        .in('apartment_id', apartmentIds);

      if (flatIds && flatIds.length > 0) {
        const flatIdArray = flatIds.map(f => f.id);
        const { data: contracts, error: contractsError } = await supabase
          .from('tenant_contracts')
          .select('status, contract_end_date')
          .in('flat_id', flatIdArray);

      if (!contractsError && contracts) {
        const now = new Date();
        tenantStats = {
          total: contracts.length,
          active: contracts.filter(c => c.status === 'active').length,
          expired: contracts.filter(c => 
            c.status === 'active' && new Date(c.contract_end_date) < now
          ).length
        };
      }
      }
    }

    // Get revenue statistics (for landlords)
    let revenueStats = { monthly: 0, total: 0, pending: 0 };
    if (user_type === 'landlord' && apartmentIds.length > 0) {
      const { data: flatIds } = await supabase
        .from('flats')
        .select('id')
        .in('apartment_id', apartmentIds);

      if (flatIds && flatIds.length > 0) {
        const flatIdArray = flatIds.map(f => f.id);
        const { data: payments, error: paymentsError } = await supabase
          .from('payments')
          .select('amount, status, payment_type, date_paid')
          .in('flat_id', flatIdArray)
          .eq('payment_type', 'rent');

      if (!paymentsError && payments) {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        revenueStats = {
          monthly: payments
            .filter(p => p.status === 'paid' && p.date_paid)
            .filter(p => {
              const paymentDate = new Date(p.date_paid);
              return paymentDate.getMonth() === currentMonth && 
                     paymentDate.getFullYear() === currentYear;
            })
            .reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0),
          total: payments
            .filter(p => p.status === 'paid')
            .reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0),
          pending: payments
            .filter(p => p.status === 'pending')
            .reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0)
        };
      }
      }
    }

    // Get category distribution
    const categoryStats = apartments?.reduce((acc, apt) => {
      acc[apt.category] = (acc[apt.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>) || {};

    // Get monthly growth (last 6 months)
    const monthlyGrowth = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = month.toISOString().slice(0, 7); // YYYY-MM format
      
      const count = apartments?.filter(apt => 
        apt.created_at.startsWith(monthStr)
      ).length || 0;
      
      monthlyGrowth.push({
        month: monthStr,
        count
      });
    }

    const stats = {
      overview: {
        totalApartments: apartments?.length || 0,
        totalFlats: flatStats.total,
        totalTenants: tenantStats.total,
        activeTenants: tenantStats.active
      },
      flatStatus: flatStats,
      tenantStatus: tenantStats,
      revenue: user_type === 'landlord' ? revenueStats : null,
      categoryDistribution: categoryStats,
      monthlyGrowth,
      userType: user_type
    };

    return NextResponse.json({ stats });

  } catch (error) {
    console.error('Apartment stats API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

