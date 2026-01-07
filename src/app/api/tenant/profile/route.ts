import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/tenant/profile - Get tenant's own profile
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');

    if (!user_id) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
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
        created_at
      `)
      .eq('id', user_id)
      .eq('user_type', 'tenant')
      .single();

    if (tenantError) {
      console.error('Error fetching tenant:', tenantError);
      return NextResponse.json(
        { error: 'Tenant not found' },
        { status: 404 }
      );
    }

    // Get tenant's current flat
    const { data: flatData, error: flatError } = await supabase
      .from('flats')
      .select(`
        id,
        number,
        rent_amount,
        apartment_id
      `)
      .eq('current_tenant_id', user_id)
      .single();

    // Get apartment details separately if flat exists
    let apartmentData = null;
    if (flatData && flatData.apartment_id) {
      const { data: apartment } = await supabase
        .from('apartments')
        .select('id, name, full_address')
        .eq('id', flatData.apartment_id)
        .single();
      apartmentData = apartment;
    }

    // Log flat error but don't fail the request if no flat is found
    if (flatError && flatError.code !== 'PGRST116') {
      console.error('Error fetching flat data:', flatError);
    }
    
    console.log('Flat data query result:', { flatData, flatError, apartmentData });

    // Get tenant's secondary contact information
    const { data: tenantProfile } = await supabase
      .from('tenant_profiles')
      .select(`
        secondary_contact_name,
        secondary_contact_number,
        secondary_contact_email
      `)
      .eq('user_id', user_id)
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
      .eq('owner_id', user_id)
      .eq('entity_type', 'tenant');

    // Log documents error but don't fail the request
    if (documentsError) {
      console.error('Error fetching documents:', documentsError);
    }

    console.log('All documents query result:', { allDocuments, documentsError });

    // Separate tenant documents from secondary contact documents based on filename
    const documents = Array.isArray(allDocuments) ? allDocuments.filter(doc => 
      doc && doc.document_url && !doc.document_url.includes('secondary_id_proof')
    ) : [];

    const secondaryContactDocuments = Array.isArray(allDocuments) ? allDocuments.filter(doc => 
      doc && doc.document_url && doc.document_url.includes('secondary_id_proof')
    ) : [];

    console.log('Filtered documents:', { documents, secondaryContactDocuments });

    // Transform the data with proper null safety
    console.log('About to transform profile with flatData:', flatData);
    const transformedProfile = {
      id: tenant?.id || '',
      full_name: tenant?.full_name || '',
      email: tenant?.email || '',
      phone_number: tenant?.phone_number || '',
      whatsapp_number: tenant?.whatsapp_number || null,
      status: tenant?.status || 'active',
      profile_picture_url: tenant?.profile_picture_url || null,
      current_flat: flatData ? {
        id: flatData.id || '',
        number: flatData.number || '',
        rent_amount: flatData.rent_amount || 0,
        apartment: apartmentData ? {
          id: apartmentData.id || '',
          name: apartmentData.name || '',
          full_address: apartmentData.full_address || ''
        } : null
      } : null,
      secondary_contact: tenantProfile ? {
        name: tenantProfile.secondary_contact_name || '',
        phone: tenantProfile.secondary_contact_number || '',
        email: tenantProfile.secondary_contact_email || ''
      } : null,
      documents: Array.isArray(documents) ? documents : [],
      secondary_contact_documents: Array.isArray(secondaryContactDocuments) ? secondaryContactDocuments : []
    };

    console.log('Final transformed profile:', transformedProfile);

    return NextResponse.json({ profile: transformedProfile });

  } catch (error) {
    console.error('Tenant profile API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/tenant/profile - Update tenant's own profile
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      user_id,
      full_name,
      phone_number,
      whatsapp_number,
      secondary_contact_name,
      secondary_contact_number,
      secondary_contact_email
    } = body;

    if (!user_id) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      );
    }

    // Validate required fields
    if (!full_name || !phone_number) {
      return NextResponse.json(
        { error: 'Full name and phone number are required' },
        { status: 400 }
      );
    }

    // Update user profile
    const { error: userError } = await supabase
      .from('user_profiles')
      .update({
        full_name,
        phone_number,
        whatsapp_number: whatsapp_number || null,
        updated_at: new Date().toISOString()
      })
      .eq('id', user_id)
      .eq('user_type', 'tenant');

    if (userError) {
      console.error('Error updating user profile:', userError);
      return NextResponse.json(
        { error: 'Failed to update user profile' },
        { status: 500 }
      );
    }

    // Update or create tenant profile
    // First, check if tenant profile exists
    const { data: existingProfile } = await supabase
      .from('tenant_profiles')
      .select('user_id')
      .eq('user_id', user_id)
      .single();

    let tenantProfileError;
    if (existingProfile) {
      // Update existing profile
      const { error } = await supabase
        .from('tenant_profiles')
        .update({
          secondary_contact_name: secondary_contact_name || null,
          secondary_contact_number: secondary_contact_number || null,
          secondary_contact_email: secondary_contact_email || null,
        })
        .eq('user_id', user_id);
      tenantProfileError = error;
    } else {
      // Insert new profile
      const { error } = await supabase
        .from('tenant_profiles')
        .insert({
          user_id,
          secondary_contact_name: secondary_contact_name || null,
          secondary_contact_number: secondary_contact_number || null,
          secondary_contact_email: secondary_contact_email || null,
          created_at: new Date().toISOString()
        });
      tenantProfileError = error;
    }

    if (tenantProfileError) {
      console.error('Error updating tenant profile:', tenantProfileError);
      return NextResponse.json(
        { error: 'Failed to update tenant profile' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Profile updated successfully',
      profile: {
        user_id,
        full_name,
        phone_number,
        whatsapp_number,
        secondary_contact_name,
        secondary_contact_number,
        secondary_contact_email
      }
    });

  } catch (error) {
    console.error('Update tenant profile API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
