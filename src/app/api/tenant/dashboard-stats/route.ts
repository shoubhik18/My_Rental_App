import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/tenant/dashboard-stats - Get comprehensive dashboard statistics for tenant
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

    // Get tenant's flat and contract
    const { data: flatData, error: flatError } = await supabaseAdmin
      .from('flats')
      .select(`
        id,
        number,
        bhk,
        status,
        floor,
        rent_amount,
        apartment:apartments!flats_apartment_id_fkey(
          id,
          name,
          full_address
        )
      `)
      .eq('current_tenant_id', user_id)
      .single();

    if (flatError || !flatData) {
      return NextResponse.json({
        flat: null,
        contract: null,
        recentActivity: [],
        maintenanceRequests: [],
        unreadNotifications: 0
      });
    }

    // Get tenant's contract
    const { data: contractData, error: contractError } = await supabaseAdmin
      .from('tenant_contracts')
      .select('*')
      .eq('tenant_id', user_id)
      .eq('flat_id', flatData.id)
      .eq('status', 'active')
      .single();

    // Get recent payments (last 3)
    const { data: recentPayments, error: paymentsError } = await supabaseAdmin
      .from('payments')
      .select('id, payment_type, amount, date_paid, status, created_at')
      .eq('payer_id', user_id)
      .eq('payer_type', 'tenant')
      .order('created_at', { ascending: false })
      .limit(3);

    // Get recent maintenance requests (last 3)
    const { data: maintenanceRequests, error: maintenanceError } = await supabaseAdmin
      .from('maintenance_requests')
      .select('id, title, status, created_at')
      .eq('tenant_id', user_id)
      .order('created_at', { ascending: false })
      .limit(3);

    // Get recent documents (last 3)
    const { data: recentDocuments, error: documentsError } = await supabaseAdmin
      .from('documents')
      .select('id, name, type, created_at')
      .eq('owner_id', user_id)
      .order('created_at', { ascending: false })
      .limit(3);

    // Get unread notifications count
    const { data: notifications, error: notificationsError } = await supabaseAdmin
      .from('notifications')
      .select('id')
      .eq('user_id', user_id)
      .eq('is_read', false);

    // Build recent activity from payments, maintenance, and documents
    const recentActivity: Array<{
      id: string;
      type: 'payment' | 'maintenance' | 'document';
      title: string;
      description: string;
      date: string;
      icon: string;
    }> = [];

    // Add payments to activity
    if (recentPayments) {
      recentPayments.forEach(payment => {
        const paymentDate = new Date(payment.date_paid || payment.created_at);
        const daysAgo = Math.floor((new Date().getTime() - paymentDate.getTime()) / (1000 * 60 * 60 * 24));
        
        recentActivity.push({
          id: payment.id,
          type: 'payment',
          title: 'Rent payment processed',
          description: `${new Date(paymentDate).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} - ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(parseFloat(payment.amount.toString()))}`,
          date: daysAgo === 0 ? 'Today' : daysAgo === 1 ? '1 day ago' : `${daysAgo} days ago`,
          icon: 'payment'
        });
      });
    }

    // Add maintenance requests to activity
    if (maintenanceRequests) {
      maintenanceRequests.forEach(request => {
        const requestDate = new Date(request.created_at);
        const daysAgo = Math.floor((new Date().getTime() - requestDate.getTime()) / (1000 * 60 * 60 * 24));
        
        recentActivity.push({
          id: request.id,
          type: 'maintenance',
          title: 'Maintenance request updated',
          description: `${request.title} - ${request.status.charAt(0).toUpperCase() + request.status.slice(1)}`,
          date: daysAgo === 0 ? 'Today' : daysAgo === 1 ? '1 day ago' : `${daysAgo} days ago`,
          icon: 'maintenance'
        });
      });
    }

    // Add documents to activity
    if (recentDocuments) {
      recentDocuments.forEach(doc => {
        const docDate = new Date(doc.created_at);
        const daysAgo = Math.floor((new Date().getTime() - docDate.getTime()) / (1000 * 60 * 60 * 24));
        
        recentActivity.push({
          id: doc.id,
          type: 'document',
          title: 'Document Uploaded',
          description: `${doc.name} - ${doc.type.charAt(0).toUpperCase() + doc.type.slice(1)}`,
          date: daysAgo === 0 ? 'Today' : daysAgo === 1 ? '1 day ago' : daysAgo < 7 ? `${daysAgo} days ago` : '1 week ago',
          icon: 'document'
        });
      });
    }

    // Sort by date (most recent first) and limit to 3
    recentActivity.sort((a, b) => {
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      return dateB.getTime() - dateA.getTime();
    });

    return NextResponse.json({
      flat: flatData,
      contract: contractData,
      recentActivity: recentActivity.slice(0, 3),
      maintenanceRequests: maintenanceRequests || [],
      unreadNotifications: notifications?.length || 0
    });

  } catch (error) {
    console.error('Tenant dashboard stats API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

