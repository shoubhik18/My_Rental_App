import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/landlord/dashboard-stats - Get comprehensive dashboard statistics for landlord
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
        { error: 'Only landlords and admins can access this endpoint' },
        { status: 403 }
      );
    }

    // Get all apartments owned by landlord
    const { data: apartments, error: apartmentsError } = await supabaseAdmin
      .from('apartments')
      .select('id, name, category, full_address, created_at')
      .eq('landlord_id', user_id);

    if (apartmentsError) {
      console.error('Error fetching apartments:', apartmentsError);
      return NextResponse.json(
        { error: 'Failed to fetch apartments' },
        { status: 500 }
      );
    }

    const apartmentIds = apartments?.map(apt => apt.id) || [];
    const totalProperties = apartments?.length || 0;

    // Get all flats in these apartments
    const { data: flats, error: flatsError } = await supabaseAdmin
      .from('flats')
      .select('id, status, rent_amount, apartment_id, created_at')
      .in('apartment_id', apartmentIds);

    if (flatsError) {
      console.error('Error fetching flats:', flatsError);
    }

    const totalFlats = flats?.length || 0;
    const occupiedFlats = flats?.filter(f => f.status === 'occupied').length || 0;
    const occupancyRate = totalFlats > 0 ? Math.round((occupiedFlats / totalFlats) * 100) : 0;

    // Calculate total rent from occupied flats
    const totalRentAmount = flats
      ?.filter(f => f.status === 'occupied')
      .reduce((sum, f) => sum + parseFloat((f.rent_amount || 0).toString()), 0) || 0;

    // Get payments for current month
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const flatIds = flats?.map(f => f.id) || [];
    let rentCollected = 0;
    let rentCollectedPercentage = 0;

    if (flatIds.length > 0) {
      const { data: payments, error: paymentsError } = await supabaseAdmin
        .from('payments')
        .select('amount, status, date_paid, payment_type')
        .in('flat_id', flatIds)
        .eq('payment_type', 'rent')
        .gte('date_paid', firstDayOfMonth.toISOString())
        .lte('date_paid', lastDayOfMonth.toISOString())
        .eq('status', 'paid');

      if (!paymentsError && payments) {
        rentCollected = payments.reduce((sum, p) => sum + parseFloat((p.amount || 0).toString()), 0);
        rentCollectedPercentage = totalRentAmount > 0 ? Math.round((rentCollected / totalRentAmount) * 100) : 0;
      }
    }

    // Get new tenants this month (contracts created this month)
    const { data: newContracts, error: contractsError } = await supabaseAdmin
      .from('tenant_contracts')
      .select('id')
      .in('flat_id', flatIds)
      .gte('created_at', firstDayOfMonth.toISOString())
      .lte('created_at', lastDayOfMonth.toISOString());

    const newTenants = newContracts?.length || 0;

    // Get properties added this month
    const propertiesThisMonth = apartments?.filter(apt => {
      const createdDate = new Date(apt.created_at);
      return createdDate >= firstDayOfMonth && createdDate <= lastDayOfMonth;
    }).length || 0;

    // Get recent properties (last 3, ordered by created_at)
    const recentProperties = apartments
      ?.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 3)
      .map(apt => {
        const aptFlats = flats?.filter(f => f.apartment_id === apt.id) || [];
        const occupiedCount = aptFlats.filter(f => f.status === 'occupied').length;
        const totalCount = aptFlats.length;
        const avgRent = aptFlats.length > 0
          ? aptFlats.reduce((sum, f) => sum + parseFloat((f.rent_amount || 0).toString()), 0) / aptFlats.length
          : 0;

        return {
          id: apt.id,
          name: apt.name,
          totalUnits: totalCount,
          avgRent: avgRent,
          occupancy: totalCount > 0 ? Math.round((occupiedCount / totalCount) * 100) : 0
        };
      }) || [];

    // Get properties list with details for the properties table
    const propertiesList = apartments?.map(apt => {
      const aptFlats = flats?.filter(f => f.apartment_id === apt.id) || [];
      const occupiedCount = aptFlats.filter(f => f.status === 'occupied').length;
      const totalCount = aptFlats.length;
      const totalRent = aptFlats.reduce((sum, f) => sum + parseFloat((f.rent_amount || 0).toString()), 0);

      return {
        id: apt.id,
        name: apt.name,
        category: apt.category === 'residential' ? 'Apartment Complex' : 'Commercial',
        address: apt.full_address,
        units: totalCount,
        monthlyRent: totalRent,
        occupancyStatus: occupiedCount === totalCount ? 'Fully occupied' : 
                        occupiedCount > 0 ? 'Partially occupied' : 'Vacant'
      };
    }).slice(0, 4) || []; // Limit to 4 for dashboard

    // Get maintenance requests
    const { data: maintenanceRequests, error: maintenanceError } = await supabaseAdmin
      .from('maintenance_requests')
      .select(`
        id,
        title,
        status,
        priority,
        created_at,
        flat:flats!maintenance_requests_flat_id_fkey(
          number,
          apartment:apartments!flats_apartment_id_fkey(
            name
          )
        )
      `)
      .in('flat_id', flatIds)
      .order('created_at', { ascending: false })
      .limit(10);

    if (maintenanceError) {
      console.error('Error fetching maintenance requests:', maintenanceError);
    }

    // Separate maintenance requests by type
    const flatMaintenanceRequests = (maintenanceRequests || [])
      .filter(mr => {
        const flat = Array.isArray(mr.flat) ? mr.flat[0] : mr.flat;
        const apartment = Array.isArray(flat?.apartment) ? flat.apartment[0] : flat?.apartment;
        return apartment?.name;
      }) // Only flat-level requests
      .slice(0, 3)
      .map(mr => {
        const flat = Array.isArray(mr.flat) ? mr.flat[0] : mr.flat;
        return {
          id: mr.id,
          title: mr.title,
          unit: `Unit ${flat?.number || 'N/A'}`,
          status: mr.status,
          priority: mr.priority,
          daysAgo: Math.floor((new Date().getTime() - new Date(mr.created_at).getTime()) / (1000 * 60 * 60 * 24))
        };
      });

    // Property-level maintenance (you can enhance this logic)
    const propertyMaintenanceRequests = (maintenanceRequests || [])
      .slice(0, 3)
      .map(mr => {
        const flat = Array.isArray(mr.flat) ? mr.flat[0] : mr.flat;
        const apartment = Array.isArray(flat?.apartment) ? flat.apartment[0] : flat?.apartment;
        return {
          id: mr.id,
          title: mr.title,
          property: apartment?.name || 'Unknown',
          status: mr.status,
          priority: mr.priority
        };
      });

    return NextResponse.json({
      stats: {
        totalProperties,
        occupiedUnits: occupiedFlats,
        rentCollected,
        newTenants,
        occupancyRate,
        rentCollectedPercentage,
        propertiesThisMonth
      },
      recentProperties,
      propertiesList,
      flatMaintenanceRequests,
      propertyMaintenanceRequests
    });

  } catch (error) {
    console.error('Dashboard stats API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

