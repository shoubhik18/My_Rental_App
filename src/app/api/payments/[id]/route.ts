import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/payments/[id] - Get single payment details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: 'Payment ID is required' },
        { status: 400 }
      );
    }

    const { data: payment, error } = await supabaseAdmin
      .from('payments')
      .select(`
        *,
        payer:user_profiles!payments_payer_id_fkey(
          id,
          full_name,
          email,
          phone_number
        ),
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
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Payment not found' },
          { status: 404 }
        );
      }
      console.error('Error fetching payment:', error);
      return NextResponse.json(
        { error: 'Failed to fetch payment' },
        { status: 500 }
      );
    }

    return NextResponse.json({ payment });

  } catch (error) {
    console.error('Get payment API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// PUT /api/payments/[id] - Update payment status (for landlord approval/rejection)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { status, user_id, user_type } = body;

    if (!id || !status || !user_id || !user_type) {
      return NextResponse.json(
        { error: 'Payment ID, status, user_id, and user_type are required' },
        { status: 400 }
      );
    }

    if (user_type !== 'landlord' && user_type !== 'admin') {
      return NextResponse.json(
        { error: 'Only landlords and admins can update payment status' },
        { status: 403 }
      );
    }

    // Validate status
    const validStatuses = ['pending', 'paid', 'overdue', 'rejected', 'failed'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { error: `Status must be one of: ${validStatuses.join(', ')}` },
        { status: 400 }
      );
    }

    // Get payment to verify landlord owns the property and get details for notification
    const { data: payment, error: paymentError } = await supabaseAdmin
      .from('payments')
      .select(`
        id,
        payer_id,
        payment_type,
        amount,
        flat_id,
        payer:user_profiles!payments_payer_id_fkey(
          id,
          full_name,
          email
        ),
        flat:flats!payments_flat_id_fkey(
          number,
          apartment_id,
          apartment:apartments!flats_apartment_id_fkey(
            id,
            name,
            landlord_id
          )
        )
      `)
      .eq('id', id)
      .single();

    if (paymentError || !payment) {
      return NextResponse.json(
        { error: 'Payment not found' },
        { status: 404 }
      );
    }

    // Verify landlord owns the apartment
    if (user_type === 'landlord') {
      // Handle both array and single object cases from Supabase
      const flat = Array.isArray(payment.flat) ? payment.flat[0] : payment.flat;
      const apartment = Array.isArray(flat?.apartment) ? flat.apartment[0] : flat?.apartment;
      
      if (!apartment || apartment.landlord_id !== user_id) {
        return NextResponse.json(
          { error: 'You can only update payments for your own properties' },
          { status: 403 }
        );
      }
    }

    // Update payment status
    const updateData: { status: string; date_paid?: string } = { status };
    
    // If approving (status='paid'), set date_paid to current date if not already set
    if (status === 'paid') {
      const { data: currentPayment } = await supabaseAdmin
        .from('payments')
        .select('date_paid')
        .eq('id', id)
        .single();
      
      if (!currentPayment?.date_paid) {
        updateData.date_paid = new Date().toISOString();
      }
    }

    const { data: updatedPayment, error: updateError } = await supabaseAdmin
      .from('payments')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating payment:', updateError);
      console.error('Update error details:', JSON.stringify(updateError, null, 2));
      return NextResponse.json(
        { error: updateError.message || 'Failed to update payment status', details: updateError },
        { status: 500 }
      );
    }

    // Create notification for landlord when payment is marked as 'paid'
    if (status === 'paid') {
      try {
        // Handle both array and single object cases from Supabase
        const flat = Array.isArray(payment.flat) ? payment.flat[0] : payment.flat;
        const apartment = Array.isArray(flat?.apartment) ? flat.apartment[0] : flat?.apartment;
        const payer = Array.isArray(payment.payer) ? payment.payer[0] : payment.payer;
        
        if (apartment?.landlord_id && payer) {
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

          const paymentTypeDisplay = formatPaymentType(payment.payment_type);
          const amountFormatted = `₹${parseFloat(payment.amount.toString()).toLocaleString('en-IN')}`;
          const flatNumber = flat?.number || 'N/A';
          const apartmentName = apartment?.name || 'your property';

          // Create notification for landlord when payment is completed/paid
          await supabaseAdmin
            .from('notifications')
            .insert({
              user_id: apartment.landlord_id,
              type: 'payment_reminder',
              title: 'Payment Received',
              message: `${payer.full_name} has paid ${amountFormatted} for ${paymentTypeDisplay}`,
              data: {
                payment_id: payment.id,
                payment_type: payment.payment_type,
                payment_type_display: paymentTypeDisplay,
                amount: payment.amount,
                amount_formatted: amountFormatted,
                tenant_id: payment.payer_id,
                tenant_name: payer.full_name,
                tenant_email: payer.email,
                flat_id: payment.flat_id,
                flat_number: flatNumber,
                apartment_id: apartment.id,
                apartment_name: apartmentName,
                date_paid: updateData.date_paid || new Date().toISOString()
              },
              is_read: false
            });
        }
      } catch (notificationError) {
        // Log error but don't fail the payment update
        console.error('Error creating payment notification for landlord:', notificationError);
      }
    }

    return NextResponse.json({
      message: 'Payment status updated successfully',
      payment: updatedPayment
    });

  } catch (error) {
    console.error('Update payment API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

