import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // Validation
    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    // Authenticate user
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (authError) {
      console.error('Login error:', authError);
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    if (!authData.user) {
      return NextResponse.json(
        { error: 'Authentication failed' },
        { status: 500 }
      );
    }

    // Get user profile data
    const { data: profileData, error: profileError } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (profileError) {
      console.error('Profile fetch error:', profileError);
      return NextResponse.json(
        { error: 'Failed to fetch user profile' },
        { status: 500 }
      );
    }

    console.log('Login API - Profile data:', profileData);

    // Get tenant or landlord specific data
    let additionalData = {};
    
    if (profileData.user_type === 'tenant') {
      const { data: tenantData, error: tenantError } = await supabase
        .from('tenant_profiles')
        .select('*')
        .eq('user_id', authData.user.id)
        .single();
      
      console.log('Login API - Tenant data:', tenantData, 'Error:', tenantError);
      
      if (tenantData) {
        additionalData = {
          secondary_contact_name: tenantData.secondary_contact_name,
          secondary_contact_number: tenantData.secondary_contact_number,
          secondary_contact_email: tenantData.secondary_contact_email
        };
      }
    }

    if (profileData.user_type === 'landlord') {
      const { data: landlordData } = await supabase
        .from('landlord_profiles')
        .select('*')
        .eq('user_id', authData.user.id)
        .single();
      
      if (landlordData) {
        additionalData = {
          bank_account_number: landlordData.bank_account_number,
          bank_name: landlordData.bank_name,
          bank_ifsc: landlordData.bank_ifsc,
          account_holder_name: landlordData.account_holder_name
        };
      }
    }

    // Prepare response data
    const responseData = {
      message: 'Login successful',
      user: {
        id: authData.user.id,
        email: authData.user.email,
        user_type: profileData.user_type,
        full_name: profileData.full_name,
        phone_number: profileData.phone_number,
        whatsapp_number: profileData.whatsapp_number,
        profile_picture_url: profileData.profile_picture_url,
        status: profileData.status,
        ...additionalData
      },
      tenantProfile: profileData.user_type === 'tenant' ? additionalData : null,
      landlordProfile: profileData.user_type === 'landlord' ? additionalData : null,
      session: {
        access_token: authData.session?.access_token,
        refresh_token: authData.session?.refresh_token,
        expires_at: authData.session?.expires_at
      }
    };

    console.log('Login API - Final response data:', responseData);

    // Return success response with user data
    return NextResponse.json(responseData);

  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
