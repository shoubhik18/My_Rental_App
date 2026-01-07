import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

async function assertLandlordOrAdmin(apartmentId: string, userId: string, userType: string) {
  if (userType === 'admin') return true;
  if (userType !== 'landlord') return false;
  const { data: apt } = await supabaseAdmin
    .from('apartments')
    .select('id, landlord_id')
    .eq('id', apartmentId)
    .single();
  return !!apt && apt.landlord_id === userId;
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; bankAccountId: string }> }
) {
  try {
    const { id, bankAccountId } = await params;
    const form = await request.formData();

    const user_id = (form.get('user_id') as string) || '';
    const user_type = (form.get('user_type') as string) || '';
    const display_name = form.get('display_name') as string | null;
    const bank_name = form.get('bank_name') as string | null;
    const account_holder_name = form.get('account_holder_name') as string | null;
    const account_number = form.get('account_number') as string | null;
    const ifsc_code = form.get('ifsc_code') as string | null;
    const upi_id = form.get('upi_id') as string | null;
    const is_default = form.get('is_default') as string | null;
    const status = form.get('status') as string | null;

    if (!id || !bankAccountId || !user_id || !user_type) {
      return NextResponse.json({ error: 'Missing required params' }, { status: 400 });
    }

    const allowed = await assertLandlordOrAdmin(id, user_id, user_type);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const payload: Record<string, unknown> = {};
    if (display_name !== null) payload.display_name = display_name;
    if (bank_name !== null) payload.bank_name = bank_name;
    if (account_holder_name !== null) payload.account_holder_name = account_holder_name;
    if (account_number !== null) payload.account_number = account_number;
    if (ifsc_code !== null) payload.ifsc_code = ifsc_code;
    if (upi_id !== null) payload.upi_id = upi_id;
    if (status !== null) payload.status = status;
    if (is_default !== null) payload.is_default = is_default === 'true';

    const { data: updated, error } = await supabaseAdmin
      .from('apartment_bank_accounts')
      .update(payload)
      .eq('id', bankAccountId)
      .eq('apartment_id', id)
      .select('*')
      .single();

    if (error || !updated) return NextResponse.json({ error: 'Failed to update bank account' }, { status: 500 });

    if (payload.is_default === true) {
      await supabaseAdmin
        .from('apartment_bank_accounts')
        .update({ is_default: false })
        .eq('apartment_id', id)
        .neq('id', bankAccountId);
    }

    return NextResponse.json({ message: 'Bank account updated', account: updated });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; bankAccountId: string }> }
) {
  try {
    const { id, bankAccountId } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id') as string | null;
    const user_type = searchParams.get('user_type') as string | null;

    if (!id || !bankAccountId || !user_id || !user_type) {
      return NextResponse.json({ error: 'Missing required params' }, { status: 400 });
    }

    const allowed = await assertLandlordOrAdmin(id, user_id, user_type);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { count: usedByFlats } = await supabaseAdmin
      .from('flat_payment_accounts')
      .select('*', { count: 'exact', head: true })
      .eq('bank_account_id', bankAccountId);

    const { count: usedByPayments } = await supabaseAdmin
      .from('payments')
      .select('*', { count: 'exact', head: true })
      .eq('bank_account_id', bankAccountId);

    if ((usedByFlats || 0) > 0 || (usedByPayments || 0) > 0) {
      return NextResponse.json({ error: 'Bank account in use; reassign flats/payments first' }, { status: 409 });
    }

    const { error } = await supabaseAdmin
      .from('apartment_bank_accounts')
      .delete()
      .eq('id', bankAccountId)
      .eq('apartment_id', id);

    if (error) return NextResponse.json({ error: 'Failed to delete bank account' }, { status: 500 });

    return NextResponse.json({ message: 'Bank account deleted' });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}



