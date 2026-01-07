import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: contractId } = await params;
    const body = await request.json();
    const { 
      verification_status, 
      user_id, 
      user_type 
    } = body;

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    if (!verification_status || !['approved', 'rejected'].includes(verification_status)) {
      return NextResponse.json(
        { error: 'Invalid verification status. Must be "approved" or "rejected"' },
        { status: 400 }
      );
    }

    // Verify contract exists and user has permission
    const { data: contract, error: contractError } = await supabase
      .from('tenant_contracts')
      .select('id, landlord_id, signed_contract_document_id')
      .eq('id', contractId)
      .single();

    if (contractError || !contract) {
      return NextResponse.json(
        { error: 'Contract not found' },
        { status: 404 }
      );
    }

    // Check permissions - only landlord can verify
    if (user_type !== 'landlord' || contract.landlord_id !== user_id) {
      return NextResponse.json(
        { error: 'Only the landlord can verify documents' },
        { status: 403 }
      );
    }

    if (!contract.signed_contract_document_id) {
      return NextResponse.json(
        { error: 'No signed document found for this contract' },
        { status: 404 }
      );
    }

    // Update document verification status
    const { data: updatedDocument, error: updateError } = await supabase
      .from('documents')
      .update({
        verification_status,
        verified_by: user_id,
        verified_at: new Date().toISOString()
      })
      .eq('id', contract.signed_contract_document_id)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating document verification:', updateError);
      return NextResponse.json(
        { error: 'Failed to update verification status' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: `Document ${verification_status} successfully`,
      document: {
        id: updatedDocument.id,
        verification_status: updatedDocument.verification_status,
        verified_by: updatedDocument.verified_by,
        verified_at: updatedDocument.verified_at
      }
    });

  } catch (error) {
    console.error('Error verifying document:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

