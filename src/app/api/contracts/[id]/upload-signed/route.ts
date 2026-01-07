import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: contractId } = await params;
    const formData = await request.formData();
    
    const file = formData.get('file') as File;
    const user_id = formData.get('user_id') as string;
    const user_type = formData.get('user_type') as string;

    if (!file || !user_id || !user_type) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate file type
    if (file.type !== 'application/pdf') {
      return NextResponse.json(
        { error: 'Only PDF files are allowed' },
        { status: 400 }
      );
    }

    // Validate file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File size must be less than 10MB' },
        { status: 400 }
      );
    }

    // Verify contract exists and user has permission
    const { data: contract, error: contractError } = await supabase
      .from('tenant_contracts')
      .select('id, tenant_id, landlord_id, signed_contract_document_id')
      .eq('id', contractId)
      .single();

    if (contractError || !contract) {
      return NextResponse.json(
        { error: 'Contract not found' },
        { status: 404 }
      );
    }

    // Check permissions - only tenant can upload
    if (user_type !== 'tenant' || contract.tenant_id !== user_id) {
      return NextResponse.json(
        { error: 'Only the tenant can upload signed contract' },
        { status: 403 }
      );
    }

    // Delete old signed document if exists
    if (contract.signed_contract_document_id) {
      const { data: oldDoc } = await supabase
        .from('documents')
        .select('document_url')
        .eq('id', contract.signed_contract_document_id)
        .single();

      if (oldDoc?.document_url) {
        // Extract file path from URL
        try {
          const urlParts = oldDoc.document_url.split('/');
          const fileName = urlParts[urlParts.length - 1];
          // Try to extract the full path from storage
          const pathMatch = oldDoc.document_url.match(/contracts\/[^/]+\/(.+)$/);
          if (pathMatch) {
            const storagePath = `contracts/${contractId}/${pathMatch[1]}`;
            await supabase.storage.from('documents').remove([storagePath]);
          } else {
            // Fallback: try to remove by filename
            await supabase.storage.from('documents').remove([fileName]);
          }
        } catch (storageError) {
          console.error('Error deleting old file from storage:', storageError);
          // Continue with upload even if deletion fails
        }
      }

      // Delete old document record
      await supabase
        .from('documents')
        .delete()
        .eq('id', contract.signed_contract_document_id);
    }

    // Upload file to Supabase storage
    const fileExt = file.name.split('.').pop() || 'pdf';
    const fileName = `contracts/${contractId}/signed_${Date.now()}.${fileExt}`;
    
    const fileBuffer = await file.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(fileName, fileBuffer, {
        contentType: 'application/pdf',
        upsert: false
      });

    if (uploadError) {
      console.error('File upload error:', uploadError);
      return NextResponse.json(
        { error: 'Failed to upload file' },
        { status: 500 }
      );
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('documents')
      .getPublicUrl(fileName);

    // Create document record with verification_status ALWAYS set to 'pending'
    const { data: document, error: docError } = await supabase
      .from('documents')
      .insert({
        name: `Signed Contract - ${contractId.substring(0, 8)}`,
        type: 'lease_agreement',
        document_url: urlData.publicUrl,
        owner_id: user_id,
        entity_type: 'contract',
        entity_id: contractId,
        verification_status: 'pending' // ALWAYS reset to pending on new upload
      })
      .select()
      .single();

    if (docError) {
      // Clean up uploaded file
      await supabase.storage.from('documents').remove([fileName]);
      console.error('Document record creation error:', docError);
      return NextResponse.json(
        { error: 'Failed to create document record' },
        { status: 500 }
      );
    }

    // Update contract with signed document reference
    const { error: updateError } = await supabase
      .from('tenant_contracts')
      .update({ signed_contract_document_id: document.id })
      .eq('id', contractId);

    if (updateError) {
      console.error('Error updating contract:', updateError);
      // Don't fail, document is already created
    }

    return NextResponse.json({
      message: 'Signed contract uploaded successfully',
      document: {
        id: document.id,
        document_url: document.document_url,
        verification_status: document.verification_status
      }
    }, { status: 201 });

  } catch (error) {
    console.error('Error uploading signed contract:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

