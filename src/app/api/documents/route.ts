import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GET /api/documents - Get documents for a user
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');
    const entity_type = searchParams.get('entity_type');
    const entity_id = searchParams.get('entity_id');

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User ID and user type are required' },
        { status: 400 }
      );
    }

    let query = supabase
      .from('documents')
      .select('*')
      .eq('owner_id', user_id);

    // Apply additional filters if provided
    if (entity_type) {
      query = query.eq('entity_type', entity_type);
    }
    if (entity_id) {
      query = query.eq('entity_id', entity_id);
    }

    // Order by upload date (newest first)
    query = query.order('uploaded_at', { ascending: false });

    const { data: documents, error } = await query;

    if (error) {
      console.error('Error fetching documents:', error);
      return NextResponse.json(
        { error: 'Failed to fetch documents' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      documents: documents || []
    });

  } catch (error) {
    console.error('Documents API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/documents - Upload new document
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    
    const name = formData.get('name') as string;
    const type = formData.get('type') as string;
    const owner_id = formData.get('owner_id') as string;
    const entity_type = formData.get('entity_type') as string;
    const entity_id = formData.get('entity_id') as string;
    const file = formData.get('file') as File;

    // Validation
    if (!name || !type || !owner_id || !entity_type || !entity_id || !file) {
      return NextResponse.json(
        { error: 'All fields are required' },
        { status: 400 }
      );
    }

    // Validate document type
    const validTypes = ['id_proof', 'payment_invoice', 'lease_agreement'];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: `Document type must be one of: ${validTypes.join(', ')}` },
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

    // Validate file type
    const validFileTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (!validFileTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Only PDF and image files are allowed' },
        { status: 400 }
      );
    }

    // Upload file to Supabase storage
    const fileName = `documents/${owner_id}/${Date.now()}_${file.name}`;
        const { error: fileError } = await supabase.storage
      .from('documents')
      .upload(fileName, file, {
        contentType: file.type,
        cacheControl: '3600'
      });

    if (fileError) {
      console.error('Error uploading file:', fileError);
      return NextResponse.json(
        { error: 'Failed to upload file' },
        { status: 500 }
      );
    }

    // Get file public URL
    const fileUrl = supabase.storage
      .from('documents')
      .getPublicUrl(fileName).data.publicUrl;

    // Create document record
    const { data: document, error } = await supabase
      .from('documents')
      .insert({
        name,
        type,
        document_url: fileUrl,
        owner_id,
        entity_type,
        entity_id
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating document record:', error);
      return NextResponse.json(
        { error: 'Failed to create document record' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'Document uploaded successfully',
      document
    }, { status: 201 });

  } catch (error) {
    console.error('Upload document API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
