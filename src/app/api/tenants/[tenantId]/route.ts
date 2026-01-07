import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/tenants/[tenantId] - Get individual tenant details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    // Check if user has permission to view tenant details
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can view tenant details' },
        { status: 403 }
      );
    }

    // Get tenant details
    const { data: tenant, error: tenantError } = await supabase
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
          advance_received,
          security_deposit,
          rent_increment_percentage,
          last_rent_increment_date,
          status
        )
      `)
      .eq('id', tenantId)
      .eq('user_type', 'tenant')
      .single();

    if (tenantError) {
      console.error('Error fetching tenant:', tenantError);
      return NextResponse.json(
        { error: 'Tenant not found' },
        { status: 404 }
      );
    }

    // Check if the tenant is assigned to any flat
    const { data: flatData } = await supabase
      .from('flats')
      .select(`
        id,
        number,
        rent_amount,
        apartment:apartments!flats_apartment_id_fkey(
          id,
          name,
          full_address,
          landlord_id
        )
      `)
      .eq('current_tenant_id', tenantId)
      .single();

    // If tenant is assigned to a flat, check if it belongs to the requesting landlord
    if (flatData && flatData.apartment) {
      // flatData.apartment is an array from Supabase join
      const apartment = Array.isArray(flatData.apartment) ? flatData.apartment[0] : flatData.apartment;
      if (apartment && apartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'Access denied. This tenant does not belong to your properties.' },
          { status: 403 }
        );
      }
    }
    // If flatData is null, the tenant is not assigned to any flat (available tenant)
    // In this case, allow access since available tenants can be viewed by any landlord

    // Get tenant's secondary contact information
    const { data: tenantProfile } = await supabase
      .from('tenant_profiles')
      .select(`
        secondary_contact_name,
        secondary_contact_number,
        secondary_contact_email
      `)
      .eq('user_id', tenantId)
      .single();

    // Get all tenant's documents
    const { data: allDocuments, error: documentsError } = await supabase
      .from('documents')
      .select(`
        id,
        name,
        type,
        document_url
      `)
      .eq('owner_id', tenantId)
      .eq('entity_type', 'tenant');

    console.log('All documents query result:', { allDocuments, documentsError });

    // Separate tenant documents from secondary contact documents based on filename
    const documents = allDocuments?.filter(doc => 
      !doc.document_url.includes('secondary_id_proof')
    ) || [];

    const secondaryContactDocuments = allDocuments?.filter(doc => 
      doc.document_url.includes('secondary_id_proof')
    ) || [];

    console.log('Filtered documents:', { documents, secondaryContactDocuments });

    // Transform the data
    const activeContract = tenant.tenant_contracts && tenant.tenant_contracts.length > 0 
      ? tenant.tenant_contracts.find(contract => contract.status === 'active') || tenant.tenant_contracts[0]
      : null;

    const transformedTenant = {
      id: tenant.id,
      full_name: tenant.full_name,
      email: tenant.email,
      phone_number: tenant.phone_number,
      whatsapp_number: tenant.whatsapp_number,
      status: tenant.status,
      profile_picture_url: tenant.profile_picture_url,
      current_flat: flatData ? {
        id: flatData.id,
        number: flatData.number,
        rent_amount: flatData.rent_amount,
        apartment: flatData.apartment ? (() => {
          const apartment = Array.isArray(flatData.apartment) ? flatData.apartment[0] : flatData.apartment;
          return apartment ? {
            id: apartment.id,
            name: apartment.name,
            full_address: apartment.full_address
          } : null;
        })() : null
      } : null,
      contract: activeContract ? {
        id: activeContract.id,
        contract_start_date: activeContract.contract_start_date,
        contract_end_date: activeContract.contract_end_date,
        rent_amount: activeContract.rent_amount,
        advance_received: activeContract.advance_received,
        security_deposit: activeContract.security_deposit,
        rent_increment_percentage: activeContract.rent_increment_percentage,
        last_rent_increment_date: activeContract.last_rent_increment_date,
        status: activeContract.status
      } : null,
      secondary_contact: tenantProfile ? {
        name: tenantProfile.secondary_contact_name,
        phone: tenantProfile.secondary_contact_number,
        email: tenantProfile.secondary_contact_email
      } : null,
      documents: documents || [],
      secondary_contact_documents: secondaryContactDocuments || []
    };

    return NextResponse.json({ tenant: transformedTenant });

  } catch (error) {
    console.error('Tenant detail API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
