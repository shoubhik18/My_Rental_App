import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// POST /api/payments - Create payment with file upload
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();

    const payment_type = formData.get('payment_type') as string;
    const amount = formData.get('amount') as string;
    const due_date = formData.get('due_date') as string | null;
    const method_of_payment = formData.get('method_of_payment') as string | null;
    const payment_proof = formData.get('payment_proof') as File;
    const user_id = formData.get('user_id') as string;
    const user_type = formData.get('user_type') as string;

    // Validation
    if (!payment_type || !amount || !payment_proof || !user_id || !user_type) {
      return NextResponse.json(
        { error: 'Payment type, amount, payment proof, user_id, and user_type are required' },
        { status: 400 }
      );
    }

    if (user_type !== 'tenant') {
      return NextResponse.json(
        { error: 'Only tenants can create payments' },
        { status: 403 }
      );
    }

    // Validate payment type
    const validPaymentTypes = ['rent', 'water_bill', 'electricity_bill', 'gas_bill', 'maintenance_fee', 'other'];
    if (!validPaymentTypes.includes(payment_type)) {
      return NextResponse.json(
        { error: `Payment type must be one of: ${validPaymentTypes.join(', ')}` },
        { status: 400 }
      );
    }

    // Validate amount
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      return NextResponse.json(
        { error: 'Amount must be a positive number' },
        { status: 400 }
      );
    }

    // Validate file size (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (payment_proof.size > maxSize) {
      return NextResponse.json(
        { error: 'Payment proof file size must be less than 10MB' },
        { status: 400 }
      );
    }

    // Validate file types
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(payment_proof.type)) {
      return NextResponse.json(
        { error: 'Payment proof must be an image (JPEG, PNG, WebP) or PDF' },
        { status: 400 }
      );
    }

    // Get tenant's assigned flat and apartment details for notification
    const { data: flatData, error: flatError } = await supabaseAdmin
      .from('flats')
      .select(`
        id,
        number,
        apartment_id,
        apartment:apartments!flats_apartment_id_fkey(
          id,
          name,
          landlord_id
        )
      `)
      .eq('current_tenant_id', user_id)
      .single();

    if (flatError || !flatData) {
      return NextResponse.json(
        { error: 'You must be assigned to a flat to make payments' },
        { status: 400 }
      );
    }

    // Upload payment proof to Supabase storage
    const file_ext = payment_proof.name.split('.').pop();
    const file_name = `payments/${user_id}/${Date.now()}_${payment_proof.name}`;
    
    const { error: uploadError } = await supabaseAdmin.storage
      .from('property-media')
      .upload(file_name, payment_proof, {
        contentType: payment_proof.type,
        cacheControl: '3600'
      });

    if (uploadError) {
      console.error('File upload error:', uploadError);
      return NextResponse.json(
        { error: 'Failed to upload payment proof' },
        { status: 500 }
      );
    }

    // Get public URL for uploaded file
    const { data: urlData } = supabaseAdmin.storage
      .from('property-media')
      .getPublicUrl(file_name);

    // Get bank account for the flat
    let bankAccountId = null;
    const { data: flatMapping } = await supabaseAdmin
      .from('flat_payment_accounts')
      .select('bank_account_id')
      .eq('flat_id', flatData.id)
      .single();

    if (flatMapping) {
      bankAccountId = flatMapping.bank_account_id;
    } else {
      // Get default bank account for apartment
      const { data: defaultAccount } = await supabaseAdmin
        .from('apartment_bank_accounts')
        .select('id')
        .eq('apartment_id', flatData.apartment_id)
        .eq('is_default', true)
        .eq('status', 'active')
        .single();
      bankAccountId = defaultAccount?.id || null;
    }

    // Create payment record
    const { data: paymentData, error: paymentError } = await supabaseAdmin
      .from('payments')
      .insert({
        payer_id: user_id,
        payer_type: 'tenant',
        payment_type,
        amount: amountNum,
        due_date: due_date || null,
        date_paid: new Date().toISOString(),
        status: 'pending',
        invoice_url: urlData.publicUrl,
        method_of_payment: method_of_payment || null,
        flat_id: flatData.id,
        bank_account_id: bankAccountId
      })
      .select()
      .single();

    if (paymentError) {
      console.error('Payment creation error:', paymentError);
      // Clean up uploaded file if payment creation fails
      await supabaseAdmin.storage.from('property-media').remove([file_name]);
      return NextResponse.json(
        { error: 'Failed to create payment record' },
        { status: 500 }
      );
    }

    // Create notification for landlord when tenant submits payment
    try {
      // Get tenant details
      const { data: tenantData } = await supabaseAdmin
        .from('user_profiles')
        .select('id, full_name, email')
        .eq('id', user_id)
        .single();

      if (flatData && tenantData) {
        const apartment = Array.isArray(flatData.apartment) ? flatData.apartment[0] : flatData.apartment;
        
        if (apartment?.landlord_id) {
          // Format payment type for display
          const formatPaymentType = (type: string): string => {
            const typeMap: Record<string, string> = {
              'rent': 'Rent',
              'water_bill': 'Water Bill',
              'electricity_bill': 'Electricity Bill',
              'gas_bill': 'Gas Bill',
              'maintenance_fee': 'Maintenance Fee',
              'other': 'Other'
            };
            return typeMap[type] || type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
          };

          const paymentTypeDisplay = formatPaymentType(payment_type);
          const amountFormatted = `₹${amountNum.toLocaleString('en-IN')}`;
          const flatNumber = flatData.number || 'N/A';
          const apartmentName = apartment?.name || 'your property';

          // Create notification for landlord
          await supabaseAdmin
            .from('notifications')
            .insert({
              user_id: apartment.landlord_id,
              type: 'payment_reminder',
              title: 'New Payment Submitted',
              message: `${tenantData.full_name} has submitted a payment of ${amountFormatted} for ${paymentTypeDisplay} (Flat ${flatNumber}, ${apartmentName}). Please review and approve.`,
              data: {
                payment_id: paymentData.id,
                payment_type: payment_type,
                payment_type_display: paymentTypeDisplay,
                amount: amountNum,
                amount_formatted: amountFormatted,
                tenant_id: user_id,
                tenant_name: tenantData.full_name,
                tenant_email: tenantData.email,
                flat_id: flatData.id,
                flat_number: flatNumber,
                apartment_id: apartment.id,
                apartment_name: apartmentName,
                status: 'pending',
                invoice_url: urlData.publicUrl
              },
              is_read: false
            });
        }
      }
    } catch (notificationError) {
      // Log error but don't fail the payment creation
      console.error('Error creating payment submission notification for landlord:', notificationError);
    }

    return NextResponse.json({
      message: 'Payment submitted successfully',
      payment: paymentData
    });

  } catch (error) {
    console.error('Payment creation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// GET /api/payments - Fetch tenant's payments
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id') as string | null;
    const user_type = searchParams.get('user_type') as string | null;
    const payment_type = searchParams.get('payment_type') as string | null;

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'user_id and user_type are required' },
        { status: 400 }
      );
    }

    if (user_type !== 'tenant') {
      return NextResponse.json(
        { error: 'Only tenants can view their payments' },
        { status: 403 }
      );
    }

    // Build query
    let query = supabaseAdmin
      .from('payments')
      .select(`
        *,
        flat:flats!payments_flat_id_fkey(
          id,
          number,
          apartment:apartments!flats_apartment_id_fkey(
            id,
            name,
            full_address
          )
        )
      `)
      .eq('payer_id', user_id)
      .eq('payer_type', 'tenant')
      .order('created_at', { ascending: false });

    // Apply payment type filter if provided
    if (payment_type) {
      query = query.eq('payment_type', payment_type);
    }

    const { data: payments, error } = await query;

    if (error) {
      console.error('Error fetching payments:', error);
      return NextResponse.json(
        { error: 'Failed to fetch payments' },
        { status: 500 }
      );
    }

    return NextResponse.json({ payments: payments || [] });

  } catch (error) {
    console.error('Get payments API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

