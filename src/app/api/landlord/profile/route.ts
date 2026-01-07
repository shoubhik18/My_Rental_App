import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/landlord/profile - Get landlord's own profile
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

    // Get landlord details
    const { data: landlord, error: landlordError } = await supabase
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
      .eq('user_type', 'landlord')
      .single();

    if (landlordError) {
      console.error('Error fetching landlord:', landlordError);
      return NextResponse.json(
        { error: 'Landlord not found' },
        { status: 404 }
      );
    }

    // Get landlord's bank account information
    const { data: landlordProfile } = await supabase
      .from('landlord_profiles')
      .select(`
        bank_account_number,
        bank_name,
        bank_ifsc,
        account_holder_name
      `)
      .eq('user_id', user_id)
      .single();

    return NextResponse.json({
      profile: {
        id: landlord?.id || '',
        full_name: landlord?.full_name || '',
        email: landlord?.email || '',
        phone_number: landlord?.phone_number || '',
        whatsapp_number: landlord?.whatsapp_number || null,
        status: landlord?.status || 'active',
        profile_picture_url: landlord?.profile_picture_url || null,
        bank_account: landlordProfile ? {
          account_number: landlordProfile.bank_account_number || '',
          bank_name: landlordProfile.bank_name || '',
          ifsc_code: landlordProfile.bank_ifsc || '',
          account_holder_name: landlordProfile.account_holder_name || ''
        } : null
      }
    });

  } catch (error) {
    console.error('Landlord profile API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/landlord/profile - Update landlord's own profile
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      user_id,
      full_name,
      phone_number,
      whatsapp_number,
      bank_account_number,
      bank_name,
      bank_ifsc,
      account_holder_name
    } = body;

    if (!user_id) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      );
    }

    // Check if profile fields are being updated
    const isUpdatingProfile = full_name !== undefined || phone_number !== undefined || whatsapp_number !== undefined;
    const isUpdatingBank = bank_account_number !== undefined || bank_name !== undefined || bank_ifsc !== undefined || account_holder_name !== undefined;

    // Validate that at least one section is being updated
    if (!isUpdatingProfile && !isUpdatingBank) {
      return NextResponse.json(
        { error: 'No fields provided for update' },
        { status: 400 }
      );
    }

    // Only validate profile fields if they're being updated
    if (isUpdatingProfile && (!full_name || !phone_number)) {
      return NextResponse.json(
        { error: 'Full name and phone number are required when updating profile' },
        { status: 400 }
      );
    }

    // Update user profile only if profile fields are provided
    if (isUpdatingProfile) {
      const { error: userError } = await supabase
        .from('user_profiles')
        .update({
          full_name,
          phone_number,
          whatsapp_number: whatsapp_number || null,
          updated_at: new Date().toISOString()
        })
        .eq('id', user_id)
        .eq('user_type', 'landlord');

      if (userError) {
        console.error('Error updating user profile:', userError);
        return NextResponse.json(
          { error: 'Failed to update user profile' },
          { status: 500 }
        );
      }
    }

    // Update or create landlord profile (for bank details) only if bank fields are provided
    let landlordProfileError;
    if (isUpdatingBank) {
      // First, check if landlord profile exists
      const { data: existingProfile } = await supabase
        .from('landlord_profiles')
        .select('user_id')
        .eq('user_id', user_id)
        .single();

      if (existingProfile) {
        // Update existing profile
        const updateData: {
          bank_account_number?: string | null;
          bank_name?: string | null;
          bank_ifsc?: string | null;
          account_holder_name?: string | null;
          updated_at: string;
        } = {
          updated_at: new Date().toISOString()
        };
        if (bank_account_number !== undefined) updateData.bank_account_number = bank_account_number || null;
        if (bank_name !== undefined) updateData.bank_name = bank_name || null;
        if (bank_ifsc !== undefined) updateData.bank_ifsc = bank_ifsc || null;
        if (account_holder_name !== undefined) updateData.account_holder_name = account_holder_name || null;

        const { error } = await supabase
          .from('landlord_profiles')
          .update(updateData)
          .eq('user_id', user_id);
        landlordProfileError = error;
      } else {
        // Insert new profile
        const { error } = await supabase
          .from('landlord_profiles')
          .insert({
            user_id,
            bank_account_number: bank_account_number || null,
            bank_name: bank_name || null,
            bank_ifsc: bank_ifsc || null,
            account_holder_name: account_holder_name || null,
            created_at: new Date().toISOString()
          });
        landlordProfileError = error;
      }

      if (landlordProfileError) {
        console.error('Error updating landlord profile:', landlordProfileError);
        return NextResponse.json(
          { error: 'Failed to update landlord profile' },
          { status: 500 }
        );
      }
    }

    // Build response with only updated fields
    interface ResponseData {
      user_id: string;
      full_name?: string;
      phone_number?: string;
      whatsapp_number?: string | null;
      bank_account_number?: string | null;
      bank_name?: string | null;
      bank_ifsc?: string | null;
      account_holder_name?: string | null;
    }

    const responseData: ResponseData = {
      user_id
    };

    if (isUpdatingProfile) {
      responseData.full_name = full_name;
      responseData.phone_number = phone_number;
      responseData.whatsapp_number = whatsapp_number;
    }

    if (isUpdatingBank) {
      responseData.bank_account_number = bank_account_number;
      responseData.bank_name = bank_name;
      responseData.bank_ifsc = bank_ifsc;
      responseData.account_holder_name = account_holder_name;
    }

    return NextResponse.json({
      message: 'Profile updated successfully',
      profile: responseData
    });

  } catch (error) {
    console.error('Update landlord profile API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

