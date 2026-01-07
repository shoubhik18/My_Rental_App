import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    console.log('Debug Tenant Login - Starting with:', { email });

    // Authenticate user
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (authError) {
      console.error('Debug Tenant Login - Auth error:', authError);
      return NextResponse.json(
        { error: 'Invalid email or password', details: authError.message },
        { status: 401 }
      );
    }

    if (!authData.user) {
      console.error('Debug Tenant Login - No user data');
      return NextResponse.json(
        { error: 'Authentication failed' },
        { status: 500 }
      );
    }

    console.log('Debug Tenant Login - Auth successful:', authData.user.id);

    // Get user profile data
    const { data: profileData, error: profileError } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (profileError) {
      console.error('Debug Tenant Login - Profile error:', profileError);
      return NextResponse.json(
        { error: 'Failed to fetch user profile', details: profileError.message },
        { status: 500 }
      );
    }

    console.log('Debug Tenant Login - Profile data:', profileData);

    // Check if user is a tenant
    if (profileData.user_type !== 'tenant') {
      return NextResponse.json(
        { error: 'User is not a tenant', user_type: profileData.user_type },
        { status: 400 }
      );
    }

    // Get tenant profile data
    const { data: tenantData, error: tenantError } = await supabase
      .from('tenant_profiles')
      .select('*')
      .eq('user_id', authData.user.id)
      .single();

    console.log('Debug Tenant Login - Tenant data:', tenantData, 'Error:', tenantError);

    // Prepare response
    const responseData = {
      message: 'Debug login successful',
      user: {
        id: authData.user.id,
        email: authData.user.email,
        user_type: profileData.user_type,
        full_name: profileData.full_name,
        phone_number: profileData.phone_number,
        whatsapp_number: profileData.whatsapp_number,
        profile_picture_url: profileData.profile_picture_url,
        status: profileData.status
      },
      tenantProfile: tenantData ? {
        secondary_contact_name: tenantData.secondary_contact_name,
        secondary_contact_number: tenantData.secondary_contact_number,
        secondary_contact_email: tenantData.secondary_contact_email
      } : null,
      session: {
        access_token: authData.session?.access_token,
        refresh_token: authData.session?.refresh_token,
        expires_at: authData.session?.expires_at
      }
    };

    console.log('Debug Tenant Login - Final response:', responseData);

    return NextResponse.json(responseData);

  } catch (error) {
    console.error('Debug Tenant Login - Error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: (error as Error).message },
      { status: 500 }
    );
  }
}
