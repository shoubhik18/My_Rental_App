import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// PUT /api/employees/[id]/documents/[documentId] - Update employee document
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; documentId: string }> }
) {
  try {
    const { id, documentId } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');

    if (!id || !documentId) {
      return NextResponse.json(
        { error: 'Employee ID and Document ID are required' },
        { status: 400 }
      );
    }

    // Validate user authentication
    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 401 }
      );
    }

    // Check if user has permission to update employee documents
    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can update employee documents' },
        { status: 403 }
      );
    }

    // Handle multipart form data
    const formData = await request.formData();
    const document = formData.get('document') as File;

    if (!document || document.size === 0) {
      return NextResponse.json(
        { error: 'Document file is required' },
        { status: 400 }
      );
    }

    // Validate file size (10MB limit)
    if (document.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File size must be less than 10MB' },
        { status: 400 }
      );
    }

    // Validate file type
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/jpg',
      'image/png'
    ];

    if (!allowedTypes.includes(document.type)) {
      return NextResponse.json(
        { error: 'File type not supported. Please upload PDF, DOC, DOCX, JPG, or PNG files.' },
        { status: 400 }
      );
    }

    // First, verify that the document belongs to this employee and user has access
    const { data: existingDocument, error: docError } = await supabase
      .from('documents')
      .select(`
        *,
        employee:employees!documents_entity_id_fkey(
          id,
          apartment_id,
          apartment:apartments!employees_apartment_id_fkey(
            id,
            landlord_id
          )
        )
      `)
      .eq('id', documentId)
      .eq('entity_type', 'employee')
      .eq('entity_id', id)
      .single();

    if (docError || !existingDocument) {
      return NextResponse.json(
        { error: 'Document not found or access denied' },
        { status: 404 }
      );
    }

    // For landlords, ensure they can only update documents for their own employees
    if (user_type === 'landlord') {
      const employee = existingDocument.employee;
      if (!employee || !employee.apartment || employee.apartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only update documents for your own employees' },
          { status: 403 }
        );
      }
    }

    // Delete the old document from storage
    if (existingDocument.document_url) {
      try {
        await supabase.storage
          .from('documents')
          .remove([existingDocument.document_url]);
      } catch (error) {
        console.error('Error deleting old document:', error);
        // Continue with upload even if deletion fails
      }
    }

    // Upload new document to storage
    const fileName = `employees/${user_id}/${Date.now()}_${document.name}`;
        const { error: fileError } = await supabase.storage
      .from('documents')
      .upload(fileName, document, {
        contentType: document.type,
        cacheControl: '3600'
      });

    if (fileError) {
      console.error('Error uploading document:', fileError);
      return NextResponse.json(
        { error: 'Failed to upload document' },
        { status: 500 }
      );
    }

    // Get the public URL for the uploaded file
    const { data: { publicUrl } } = supabase.storage
      .from('documents')
      .getPublicUrl(fileName);

    // Update the document record in the database
    const { data: updatedDocument, error: updateError } = await supabase
      .from('documents')
      .update({
        name: document.name,
        document_url: fileName, // Store the storage path, not the full URL
        uploaded_at: new Date().toISOString()
      })
      .eq('id', documentId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating document record:', updateError);
      // Try to clean up the uploaded file
      await supabase.storage
        .from('documents')
        .remove([fileName]);
      
      return NextResponse.json(
        { error: 'Failed to update document record' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Document updated successfully',
      document: {
        ...updatedDocument,
        document_url: publicUrl
      }
    });

  } catch (error) {
    console.error('Update employee document API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
