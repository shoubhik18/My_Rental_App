import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/notifications/rent-reminder - Check and create rent reminder notifications
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');

    if (!user_id) {
      return NextResponse.json(
        { error: 'user_id is required' },
        { status: 400 }
      );
    }

    // Get current date
    const currentDate = new Date();
    const currentDay = currentDate.getDate();
    const currentMonth = currentDate.getMonth() + 1; // 1-12
    const currentYear = currentDate.getFullYear();

    // Check for test mode (allows testing on any day)
    const testMode = searchParams.get('test') === 'true';

    // Only create reminders on 5th and 10th of the month (unless in test mode)
    if (!testMode && currentDay !== 5 && currentDay !== 10) {
      return NextResponse.json({
        message: 'Not a reminder day. Use ?test=true to test on any day.',
        notifications_created: 0
      });
    }

    // Get tenant's active contracts
    const { data: activeContracts, error: contractsError } = await supabaseAdmin
      .from('tenant_contracts')
      .select(`
        id,
        tenant_id,
        flat_id,
        rent_amount,
        contract_start_date,
        contract_end_date,
        flat:flats!tenant_contracts_flat_id_fkey(
          id,
          number,
          apartment:apartments!flats_apartment_id_fkey(
            id,
            name
          )
        )
      `)
      .eq('tenant_id', user_id)
      .eq('status', 'active');

    if (contractsError) {
      console.error('Error fetching active contracts:', contractsError);
      return NextResponse.json(
        { error: 'Failed to fetch contracts' },
        { status: 500 }
      );
    }

    if (!activeContracts || activeContracts.length === 0) {
      return NextResponse.json({
        message: 'No active contracts found',
        notifications_created: 0
      });
    }

    const notificationsCreated: string[] = [];

    // Process each active contract
    for (const contract of activeContracts) {
      const flatData = Array.isArray(contract.flat) ? contract.flat[0] : contract.flat;
      const apartmentData = flatData?.apartment 
        ? (Array.isArray(flatData.apartment) ? flatData.apartment[0] : flatData.apartment)
        : null;

      // Check if rent is already paid for current month
      // Calculate first and last day of current month
      const firstDayOfMonth = new Date(currentYear, currentMonth - 1, 1); // Month is 0-indexed in JS
      const lastDayOfMonth = new Date(currentYear, currentMonth, 0); // Last day of current month
      
      const { data: rentPayments, error: paymentsError } = await supabaseAdmin
        .from('payments')
        .select('id, amount')
        .eq('payer_id', user_id)
        .eq('flat_id', contract.flat_id)
        .eq('payment_type', 'rent')
        .eq('status', 'paid')
        .gte('date_paid', firstDayOfMonth.toISOString())
        .lte('date_paid', new Date(lastDayOfMonth.getTime() + 24 * 60 * 60 * 1000 - 1).toISOString()); // End of last day

      if (paymentsError) {
        console.error('Error checking rent payments:', paymentsError);
        continue;
      }

      // Calculate total paid amount for current month
      const totalPaid = (rentPayments || []).reduce((sum, payment) => {
        return sum + parseFloat(payment.amount?.toString() || '0');
      }, 0);

      // If rent is fully paid (total paid >= rent amount), skip creating notification
      // This handles partial payments - if total paid is less than rent, notification will be created
      if (totalPaid >= parseFloat(contract.rent_amount?.toString() || '0')) {
        continue;
      }

      // Check if notification already exists for this month/day
      const monthKey = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
      const { data: allNotifications } = await supabaseAdmin
        .from('notifications')
        .select('id, data')
        .eq('user_id', user_id)
        .eq('type', 'rent_reminder')
        .eq('is_read', false);

      // Filter in memory to check for matching contract_id, reminder_day, and month
      interface NotificationData {
        contract_id?: string;
        reminder_day?: number;
        month?: string;
      }
      
      const existingNotification = allNotifications?.find((notif: { id: string; data: NotificationData | null }) => {
        const notifData = notif.data || {};
        return notifData.contract_id === contract.id &&
               notifData.reminder_day === currentDay &&
               notifData.month === monthKey;
      });

      if (existingNotification) {
        // Notification already exists for this day
        continue;
      }

      // Calculate due date (typically end of month, but can be customized)
      // For 1-indexed months (currentMonth 1-12), use currentMonth + 1 to get last day of current month
      const dueDate = new Date(currentYear, currentMonth, 0); // Last day of current month
      const monthName = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      // Calculate remaining amount (for partial payments)
      const rentAmount = parseFloat(contract.rent_amount?.toString() || '0');
      const remainingAmount = rentAmount - totalPaid;
      const displayAmount = remainingAmount > 0 ? remainingAmount : rentAmount;
      const messageText = totalPaid > 0 
        ? `Your remaining rent payment of ₹${displayAmount.toLocaleString()} (₹${totalPaid.toLocaleString()} already paid) is due for ${monthName}`
        : `Your rent payment of ₹${rentAmount.toLocaleString()} is due for ${monthName}`;

      // Create notification
      const { data: newNotification, error: notificationError } = await supabaseAdmin
        .from('notifications')
        .insert({
          user_id: user_id,
          type: 'rent_reminder',
          title: 'Rent Payment Reminder',
          message: messageText,
          data: {
            rent_amount: rentAmount,
            remaining_amount: remainingAmount,
            total_paid: totalPaid,
            flat_number: flatData?.number || 'N/A',
            apartment_name: apartmentData?.name || 'N/A',
            due_date: dueDate.toISOString().split('T')[0],
            contract_id: contract.id,
            flat_id: contract.flat_id,
            reminder_day: currentDay,
            month: monthKey
          },
          is_read: false
        })
        .select()
        .single();

      if (notificationError) {
        console.error('Error creating rent reminder notification:', notificationError);
        continue;
      }

      if (newNotification) {
        notificationsCreated.push(newNotification.id);
      }
    }

    return NextResponse.json({
      message: 'Rent reminder check completed',
      notifications_created: notificationsCreated.length,
      notification_ids: notificationsCreated
    });

  } catch (error) {
    console.error('Rent reminder check error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

