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
    const name = formData.get('name') as string;
    const type = formData.get('type') as 'id_proof' | 'payment_invoice' | 'lease_agreement';
    const document_file = formData.get('document_file') as File;
    const owner_id = formData.get('owner_id') as string;
    const entity_type = formData.get('entity_type') as 'tenant' | 'landlord' | 'employee' | 'flat';
    const entity_id = formData.get('entity_id') as string;

    // Validation
    if (!name || !type || !document_file || !owner_id || !entity_type || !entity_id) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate file size (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB in bytes
    if (document_file.size > maxSize) {
      return NextResponse.json(
        { error: 'Document file size must be less than 10MB' },
        { status: 400 }
      );
    }

    // Validate file types (images and PDFs)
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(document_file.type)) {
      return NextResponse.json(
        { error: 'Document file must be an image (JPEG, PNG, WebP) or PDF' },
        { status: 400 }
      );
    }

    // Validate document type
    const allowedDocumentTypes = ['id_proof', 'payment_invoice', 'lease_agreement'];
    if (!allowedDocumentTypes.includes(type)) {
      return NextResponse.json(
        { error: 'Invalid document type. Must be one of: id_proof, payment_invoice, lease_agreement' },
        { status: 400 }
      );
    }

    // Upload file to Supabase storage
    const file_ext = document_file.name.split('.').pop();
    const file_name = `${owner_id}_${type}_${Date.now()}.${file_ext}`;
    
    const { error: upload_error } = await supabase.storage
      .from('documents')
      .upload(file_name, document_file);

    if (upload_error) {
      console.error('File upload error:', upload_error);
      return NextResponse.json(
        { error: 'Failed to upload document file' },
        { status: 500 }
      );
    }

    // Get public URL for uploaded file
    const { data: url_data } = supabase.storage
      .from('documents')
      .getPublicUrl(file_name);

    // Create document record in database
    const { data: document_data, error: document_error } = await supabase
      .from('documents')
      .insert({
        name,
        type,
        document_url: url_data.publicUrl,
        owner_id,
        entity_type,
        entity_id
      })
      .select()
      .single();

    if (document_error) {
      console.error('Document record creation error:', document_error);
      // Clean up uploaded file if database record creation fails
      await supabase.storage.from('documents').remove([file_name]);
      return NextResponse.json(
        { error: 'Failed to create document record' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Document uploaded successfully',
      document: {
        id: document_data.id,
        name: document_data.name,
        type: document_data.type,
        document_url: document_data.document_url,
        owner_id: document_data.owner_id,
        entity_type: document_data.entity_type,
        entity_id: document_data.entity_id,
        uploaded_at: document_data.uploaded_at
      }
    });

  } catch (error) {
    console.error('Document upload error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
