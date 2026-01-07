import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/tenants/stats - Get tenant statistics for a landlord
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

    // Check if user has permission to view tenant stats
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can view tenant statistics' },
        { status: 403 }
      );
    }

    // First, get all apartments owned by this landlord
    const { data: landlordApartments, error: apartmentsError } = await supabase
      .from('apartments')
      .select('id')
      .eq('landlord_id', user_id);

    if (apartmentsError) {
      console.error('Error fetching landlord apartments:', apartmentsError);
      return NextResponse.json(
        { error: 'Failed to fetch landlord apartments' },
        { status: 500 }
      );
    }

    if (!landlordApartments || landlordApartments.length === 0) {
      console.log('Landlord has no apartments, showing stats for available tenants only');
      
      // Get all tenants who are NOT assigned to any flat (available tenants)
      const { data: allFlatsWithTenants, error: allFlatsError } = await supabase
        .from('flats')
        .select('current_tenant_id')
        .not('current_tenant_id', 'is', null);

      if (allFlatsError) {
        console.error('Error fetching all flats with tenants:', allFlatsError);
        return NextResponse.json(
          { error: 'Failed to fetch all flats' },
          { status: 500 }
        );
      }

      const allAssignedTenantIds = allFlatsWithTenants?.map(flat => flat.current_tenant_id).filter(Boolean) || [];

      // Get all tenants
      const { data: allTenants, error: allTenantsError } = await supabase
        .from('user_profiles')
        .select('id')
        .eq('user_type', 'tenant');

      if (allTenantsError) {
        console.error('Error fetching all tenants:', allTenantsError);
        return NextResponse.json(
          { error: 'Failed to fetch all tenants' },
          { status: 500 }
        );
      }

      const allTenantIds = allTenants?.map(tenant => tenant.id) || [];
      const availableTenantIds = allTenantIds.filter(id => !allAssignedTenantIds.includes(id));

      // Get stats for available tenants only
      const { count: totalTenants /* , error: totalError */ } = await supabase
        .from('user_profiles')
        .select('*', { count: 'exact', head: true })
        .eq('user_type', 'tenant')
        .in('id', availableTenantIds);

      const { count: activeTenants /* , error: activeError */ } = await supabase
        .from('user_profiles')
        .select('*', { count: 'exact', head: true })
        .eq('user_type', 'tenant')
        .eq('status', 'active')
        .in('id', availableTenantIds);

      return NextResponse.json({
        stats: {
          total_tenants: totalTenants || 0,
          active_tenants: activeTenants || 0,
          paid_payments: 0, // Available tenants have no payments
          due_payments: 0,  // Available tenants have no payments
          avg_lease_length: 0 // Available tenants have no leases
        }
      });
    }

    const apartmentIds = landlordApartments.map(apt => apt.id);

    // Get all flats in the landlord's apartments (with tenants)
    const { data: landlordFlats, error: flatsError } = await supabase
      .from('flats')
      .select('id, current_tenant_id')
      .in('apartment_id', apartmentIds)
      .not('current_tenant_id', 'is', null);

    if (flatsError) {
      console.error('Error fetching landlord flats:', flatsError);
      return NextResponse.json(
        { error: 'Failed to fetch landlord flats' },
        { status: 500 }
      );
    }

    const landlordTenantIds = landlordFlats?.map(flat => flat.current_tenant_id).filter(Boolean) || [];

    // Get all tenants who are NOT assigned to any flat (available tenants)
    const { data: allFlatsWithTenants, error: allFlatsError } = await supabase
      .from('flats')
      .select('current_tenant_id')
      .not('current_tenant_id', 'is', null);

    if (allFlatsError) {
      console.error('Error fetching all flats with tenants:', allFlatsError);
      return NextResponse.json(
        { error: 'Failed to fetch all flats' },
        { status: 500 }
      );
    }

    const allAssignedTenantIds = allFlatsWithTenants?.map(flat => flat.current_tenant_id).filter(Boolean) || [];

    // Get all tenants
    const { data: allTenants, error: allTenantsError } = await supabase
      .from('user_profiles')
      .select('id')
      .eq('user_type', 'tenant');

    if (allTenantsError) {
      console.error('Error fetching all tenants:', allTenantsError);
      return NextResponse.json(
        { error: 'Failed to fetch all tenants' },
        { status: 500 }
      );
    }

    const allTenantIds = allTenants?.map(tenant => tenant.id) || [];
    const availableTenantIds = allTenantIds.filter(id => !allAssignedTenantIds.includes(id));

    // Combine: tenants assigned to landlord's flats + available tenants (not assigned anywhere)
    const tenantIds = [...landlordTenantIds, ...availableTenantIds];

    console.log('Tenants Stats API Debug:', {
      user_id,
      user_type,
      apartmentIds,
      landlordTenantIds,
      availableTenantIds,
      allTenantIds: allTenantIds.length,
      allAssignedTenantIds: allAssignedTenantIds.length,
      finalTenantIds: tenantIds
    });

    // Get total tenants count (only from landlord's apartments)
    const { count: totalTenants, error: totalError } = await supabase
      .from('user_profiles')
      .select('*', { count: 'exact', head: true })
      .eq('user_type', 'tenant')
      .in('id', tenantIds);

    if (totalError) {
      console.error('Error fetching total tenants:', totalError);
    }

    // Get active tenants count (only from landlord's apartments)
    const { count: activeTenants, error: activeError } = await supabase
      .from('user_profiles')
      .select('*', { count: 'exact', head: true })
      .eq('user_type', 'tenant')
      .eq('status', 'active')
      .in('id', tenantIds);

    if (activeError) {
      console.error('Error fetching active tenants:', activeError);
    }

    // Get paid payments count (only for landlord's tenants)
    const { count: paidPayments, error: paidError } = await supabase
      .from('payments')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'paid')
      .in('tenant_id', tenantIds);

    if (paidError) {
      console.error('Error fetching paid payments:', paidError);
    }

    // Get due payments count (only for landlord's tenants)
    const { count: duePayments, error: dueError } = await supabase
      .from('payments')
      .select('*', { count: 'exact', head: true })
      .in('status', ['pending', 'overdue'])
      .in('tenant_id', tenantIds);

    if (dueError) {
      console.error('Error fetching due payments:', dueError);
    }

    // Calculate average lease length (only for landlord's tenants)
    const { data: contracts, error: contractsError } = await supabase
      .from('tenant_contracts')
      .select('contract_start_date, contract_end_date')
      .eq('status', 'active')
      .in('tenant_id', tenantIds);

    let avgLeaseLength = 0;
    if (!contractsError && contracts && contracts.length > 0) {
      const totalMonths = contracts.reduce((sum, contract) => {
        const startDate = new Date(contract.contract_start_date);
        const endDate = new Date(contract.contract_end_date);
        const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
        const diffMonths = Math.ceil(diffTime / (1000 * 60 * 60 * 24 * 30.44)); // Average days per month
        return sum + diffMonths;
      }, 0);
      avgLeaseLength = Math.round(totalMonths / contracts.length);
    }

    const stats = {
      total_tenants: totalTenants || 0,
      active_tenants: activeTenants || 0,
      paid_payments: paidPayments || 0,
      due_payments: duePayments || 0,
      avg_lease_length: avgLeaseLength
    };

    return NextResponse.json({ stats });

  } catch (error) {
    console.error('Tenant stats API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
