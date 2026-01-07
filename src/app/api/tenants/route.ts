import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/tenants - Get all tenants for a landlord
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

    // Check if user has permission to view tenants
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can view tenant information' },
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

    // If landlord has no apartments, still show available tenants
    if (!landlordApartments || landlordApartments.length === 0) {
      console.log('Landlord has no apartments, showing only available tenants');
      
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

      // Get available tenants
      const { data: tenants, error } = await supabase
        .from('user_profiles')
        .select(`
          id,
          full_name,
          email,
          phone_number,
          whatsapp_number,
          status,
          profile_picture_url,
          created_at,
          tenant_contracts!tenant_contracts_tenant_id_fkey(
            id,
            contract_start_date,
            contract_end_date,
            rent_amount,
            status
          )
        `)
        .eq('user_type', 'tenant')
        .in('id', availableTenantIds)
        .order('full_name');

      if (error) {
        console.error('Error fetching available tenants:', error);
        return NextResponse.json(
          { error: 'Failed to fetch available tenants' },
          { status: 500 }
        );
      }

      // Transform the data (no flats for available tenants)
      const transformedTenants = tenants?.map(tenant => {
        const activeContract = tenant.tenant_contracts && tenant.tenant_contracts.length > 0 
          ? tenant.tenant_contracts.find(contract => contract.status === 'active') || tenant.tenant_contracts[0]
          : null;

        return {
          id: tenant.id,
          full_name: tenant.full_name,
          email: tenant.email,
          phone_number: tenant.phone_number,
          whatsapp_number: tenant.whatsapp_number,
          status: tenant.status,
          profile_picture_url: tenant.profile_picture_url,
          current_flat: null, // Available tenants have no flat
          contract: activeContract ? {
            id: activeContract.id,
            contract_start_date: activeContract.contract_start_date,
            contract_end_date: activeContract.contract_end_date,
            rent_amount: activeContract.rent_amount,
            status: activeContract.status
          } : null
        };
      }) || [];

      return NextResponse.json({
        tenants: transformedTenants,
        total: transformedTenants.length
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

    console.log('Tenants API Debug:', {
      user_id,
      user_type,
      apartmentIds,
      landlordTenantIds,
      availableTenantIds,
      allTenantIds: allTenantIds.length,
      allAssignedTenantIds: allAssignedTenantIds.length,
      finalTenantIds: tenantIds
    });

    // Get tenants who are either assigned to landlord's flats OR not assigned to any flat
    const { data: tenants, error } = await supabase
      .from('user_profiles')
      .select(`
        id,
        full_name,
        email,
        phone_number,
        whatsapp_number,
        status,
        profile_picture_url,
        created_at,
        tenant_contracts!tenant_contracts_tenant_id_fkey(
          id,
          contract_start_date,
          contract_end_date,
          rent_amount,
          status
        )
      `)
      .eq('user_type', 'tenant')
      .in('id', tenantIds)
      .order('full_name');

    if (error) {
      console.error('Error fetching tenants:', error);
      return NextResponse.json(
        { error: 'Failed to fetch tenants' },
        { status: 500 }
      );
    }

    // Get flats for each tenant separately
    const tenantsWithFlats = await Promise.all(
      tenants.map(async (tenant) => {
        // Check if tenant is assigned to a flat in landlord's apartments
        const { data: flatData } = await supabase
          .from('flats')
          .select(`
            id,
            number,
            rent_amount,
            apartment:apartments!flats_apartment_id_fkey(
              id,
              name,
              full_address
            )
          `)
          .eq('current_tenant_id', tenant.id)
          .in('apartment_id', apartmentIds)
          .single();

        return {
          ...tenant,
          current_flat: flatData // Will be null for available tenants
        };
      })
    );

    if (error) {
      console.error('Error fetching tenants:', error);
      return NextResponse.json(
        { error: 'Failed to fetch tenants' },
        { status: 500 }
      );
    }

    // Transform the data to match our interface
    const transformedTenants = tenantsWithFlats.map(tenant => {
      const activeContract = tenant.tenant_contracts && tenant.tenant_contracts.length > 0 
        ? tenant.tenant_contracts.find(contract => contract.status === 'active') || tenant.tenant_contracts[0]
        : null;

      return {
        id: tenant.id,
        full_name: tenant.full_name,
        email: tenant.email,
        phone_number: tenant.phone_number,
        whatsapp_number: tenant.whatsapp_number,
        status: tenant.status,
        profile_picture_url: tenant.profile_picture_url,
        current_flat: tenant.current_flat ? {
          id: tenant.current_flat.id,
          number: tenant.current_flat.number,
          rent_amount: tenant.current_flat.rent_amount,
          apartment: {
            id: (tenant.current_flat.apartment as unknown as { id: string }).id,
            name: (tenant.current_flat.apartment as unknown as { name: string }).name,
            full_address: (tenant.current_flat.apartment as unknown as { full_address: string }).full_address
          }
        } : null,
        contract: activeContract ? {
          id: activeContract.id,
          contract_start_date: activeContract.contract_start_date,
          contract_end_date: activeContract.contract_end_date,
          rent_amount: activeContract.rent_amount,
          status: activeContract.status
        } : null
      };
    });

    return NextResponse.json({
      tenants: transformedTenants,
      total: transformedTenants.length
    });

  } catch (error) {
    console.error('Tenants API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
