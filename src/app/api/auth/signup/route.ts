import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    
    // Extract form fields
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;
    const full_name = formData.get('full_name') as string;
    const phone_number = formData.get('phone_number') as string;
    const whatsapp_number = formData.get('whatsapp_number') as string;
    const user_type = formData.get('user_type') as 'tenant' | 'landlord';
    
    // Extract ID proof file
    const id_proof_file = formData.get('id_proof_file') as File;
    const id_proof_name = formData.get('id_proof_name') as string;
    
    // Extract tenant-specific fields
    const secondary_contact_name = formData.get('secondary_contact_name') as string;
    const secondary_contact_number = formData.get('secondary_contact_number') as string;
    const secondary_contact_email = formData.get('secondary_contact_email') as string;
    const secondary_contact_id_proof_name = formData.get('secondary_contact_id_proof_name') as string;
    const secondary_contact_id_proof_file = formData.get('secondary_contact_id_proof_file') as File;
    
    // Extract landlord-specific fields
    const bank_account_number = formData.get('bank_account_number') as string;
    const bank_name = formData.get('bank_name') as string;
    const bank_ifsc = formData.get('bank_ifsc') as string;
    const account_holder_name = formData.get('account_holder_name') as string;

    // Validation
    if (!email || !password || !full_name || !user_type || !id_proof_file || !id_proof_name) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate file size (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB in bytes
    if (id_proof_file.size > maxSize) {
      return NextResponse.json(
        { error: 'ID proof file size must be less than 10MB' },
        { status: 400 }
      );
    }

    if (user_type === 'tenant' && secondary_contact_id_proof_file && secondary_contact_id_proof_file.size > maxSize) {
      return NextResponse.json(
        { error: 'Secondary contact ID proof file size must be less than 10MB' },
        { status: 400 }
      );
    }

    // Validate file types (images and PDFs)
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(id_proof_file.type)) {
      return NextResponse.json(
        { error: 'ID proof file must be an image (JPEG, PNG, WebP) or PDF' },
        { status: 400 }
      );
    }

    if (user_type === 'tenant' && secondary_contact_id_proof_file && !allowedTypes.includes(secondary_contact_id_proof_file.type)) {
      return NextResponse.json(
        { error: 'Secondary contact ID proof file must be an image (JPEG, PNG, WebP) or PDF' },
        { status: 400 }
      );
    }

    // Create user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm email
    });

    if (authError) {
      console.error('Auth error:', authError);
      return NextResponse.json(
        { error: 'Failed to create user account' },
        { status: 500 }
      );
    }

    // Upload ID proof file to Supabase storage
    const id_proof_file_ext = id_proof_file.name.split('.').pop();
    const id_proof_file_name = `${authData.user.id}_id_proof_${Date.now()}.${id_proof_file_ext}`;
    
    const { error: id_proof_upload_error } = await supabase.storage
      .from('documents')
      .upload(id_proof_file_name, id_proof_file);

    if (id_proof_upload_error) {
      console.error('ID proof upload error:', id_proof_upload_error);
      // Clean up if file upload fails
      await supabase.auth.admin.deleteUser(authData.user.id);
      return NextResponse.json(
        { error: 'Failed to upload ID proof document' },
        { status: 500 }
      );
    }

    // Get public URL for uploaded file
    const { data: id_proof_url_data } = supabase.storage
      .from('documents')
      .getPublicUrl(id_proof_file_name);

    // Create user profile (without the deleted columns)
    const { error: profileError } = await supabase
      .from('user_profiles')
      .insert({
        id: authData.user.id,
        full_name,
        phone_number,
        whatsapp_number,
        email,
        user_type
      });

    if (profileError) {
      console.error('Profile error:', profileError);
      // Clean up if profile creation fails
      await supabase.auth.admin.deleteUser(authData.user.id);
      await supabase.storage.from('documents').remove([id_proof_file_name]);
      return NextResponse.json(
        { error: 'Failed to create user profile' },
        { status: 500 }
      );
    }

    // Create ID proof document record
    const { error: documentError } = await supabase
      .from('documents')
      .insert({
        name: id_proof_name,
        type: 'id_proof',
        document_url: id_proof_url_data.publicUrl,
        owner_id: authData.user.id,
        entity_type: user_type,
        entity_id: authData.user.id
      });

    if (documentError) {
      console.error('Document error:', documentError);
      // Clean up if document creation fails
      await supabase.auth.admin.deleteUser(authData.user.id);
      await supabase.from('user_profiles').delete().eq('id', authData.user.id);
      await supabase.storage.from('documents').remove([id_proof_file_name]);
      return NextResponse.json(
        { error: 'Failed to create ID proof document record' },
        { status: 500 }
      );
    }

    // Handle user type specific profiles
    if (user_type === 'tenant') {
      // Validate tenant-specific required fields
      if (!secondary_contact_name || !secondary_contact_number || !secondary_contact_email || 
          !secondary_contact_id_proof_name || !secondary_contact_id_proof_file) {
        // Clean up if validation fails
        await supabase.auth.admin.deleteUser(authData.user.id);
        await supabase.from('user_profiles').delete().eq('id', authData.user.id);
        await supabase.storage.from('documents').remove([id_proof_file_name]);
        await supabase.from('documents').delete().eq('owner_id', authData.user.id);
        return NextResponse.json(
          { error: 'Missing required tenant fields' },
          { status: 400 }
        );
      }

      // Upload secondary contact ID proof file
      const secondary_file_ext = secondary_contact_id_proof_file.name.split('.').pop();
      const secondary_file_name = `${authData.user.id}_secondary_id_proof_${Date.now()}.${secondary_file_ext}`;
      
      const { error: secondary_upload_error } = await supabase.storage
        .from('documents')
        .upload(secondary_file_name, secondary_contact_id_proof_file);

      if (secondary_upload_error) {
        console.error('Secondary ID proof upload error:', secondary_upload_error);
        // Clean up if secondary file upload fails
        await supabase.auth.admin.deleteUser(authData.user.id);
        await supabase.from('user_profiles').delete().eq('id', authData.user.id);
        await supabase.storage.from('documents').remove([id_proof_file_name]);
        await supabase.from('documents').delete().eq('owner_id', authData.user.id);
        return NextResponse.json(
          { error: 'Failed to upload secondary contact ID proof document' },
          { status: 500 }
        );
      }

      // Get public URL for secondary file
      const { data: secondary_url_data } = supabase.storage
        .from('documents')
        .getPublicUrl(secondary_file_name);

      // Create tenant profile (without the deleted columns)
      const { error: tenantProfileError } = await supabase
        .from('tenant_profiles')
        .insert({
          user_id: authData.user.id,
          secondary_contact_name,
          secondary_contact_number,
          secondary_contact_email
        });

      if (tenantProfileError) {
        console.error('Tenant profile error:', tenantProfileError);
        // Clean up if tenant profile creation fails
        await supabase.auth.admin.deleteUser(authData.user.id);
        await supabase.from('user_profiles').delete().eq('id', authData.user.id);
        await supabase.storage.from('documents').remove([id_proof_file_name, secondary_file_name]);
        await supabase.from('documents').delete().eq('owner_id', authData.user.id);
        return NextResponse.json(
          { error: 'Failed to create tenant profile' },
          { status: 500 }
        );
      }

      // Create secondary contact ID proof document record
      const { error: secondaryDocumentError } = await supabase
        .from('documents')
        .insert({
          name: secondary_contact_id_proof_name,
          type: 'id_proof',
          document_url: secondary_url_data.publicUrl,
          owner_id: authData.user.id,
          entity_type: 'tenant',
          entity_id: authData.user.id
        });

      if (secondaryDocumentError) {
        console.error('Secondary document error:', secondaryDocumentError);
        // Clean up if secondary document creation fails
        await supabase.auth.admin.deleteUser(authData.user.id);
        await supabase.from('user_profiles').delete().eq('id', authData.user.id);
        await supabase.from('tenant_profiles').delete().eq('user_id', authData.user.id);
        await supabase.storage.from('documents').remove([id_proof_file_name, secondary_file_name]);
        await supabase.from('documents').delete().eq('owner_id', authData.user.id);
        return NextResponse.json(
          { error: 'Failed to create secondary contact ID proof document record' },
          { status: 500 }
        );
      }

    } else if (user_type === 'landlord') {
      // Validate landlord-specific required fields
      if (!bank_account_number || !bank_name || !bank_ifsc || !account_holder_name) {
        // Clean up if validation fails
        await supabase.auth.admin.deleteUser(authData.user.id);
        await supabase.from('user_profiles').delete().eq('id', authData.user.id);
        await supabase.storage.from('documents').remove([id_proof_file_name]);
        await supabase.from('documents').delete().eq('owner_id', authData.user.id);
        return NextResponse.json(
          { error: 'Missing required landlord fields' },
          { status: 400 }
        );
      }

      // Create landlord profile
      const { error: landlordProfileError } = await supabase
        .from('landlord_profiles')
        .insert({
          user_id: authData.user.id,
          bank_account_number,
          bank_name,
          bank_ifsc,
          account_holder_name
        });

      if (landlordProfileError) {
        console.error('Landlord profile error:', landlordProfileError);
        // Clean up if landlord profile creation fails
        await supabase.auth.admin.deleteUser(authData.user.id);
        await supabase.from('user_profiles').delete().eq('id', authData.user.id);
        await supabase.storage.from('documents').remove([id_proof_file_name]);
        await supabase.from('documents').delete().eq('owner_id', authData.user.id);
        return NextResponse.json(
          { error: 'Failed to create landlord profile' },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      message: 'User created successfully',
      user: {
        id: authData.user.id,
        email: authData.user.email,
        user_type
      }
    });

  } catch (error) {
    console.error('Signup error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
