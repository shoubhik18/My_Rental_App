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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id') as string | null;
    const user_type = searchParams.get('user_type') as string | null;

    if (!id || !user_id || !user_type) {
      return NextResponse.json({ error: 'apartment id, user_id and user_type are required' }, { status: 400 });
    }

    const allowed = await assertLandlordOrAdmin(id, user_id, user_type);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { data: accounts, error } = await supabaseAdmin
      .from('apartment_bank_accounts')
      .select('*')
      .eq('apartment_id', id)
      .order('created_at', { ascending: false });

    if (error) return NextResponse.json({ error: 'Failed to fetch bank accounts' }, { status: 500 });

    return NextResponse.json({ accounts: accounts || [] });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const form = await request.formData();

    const user_id = (form.get('user_id') as string) || '';
    const user_type = (form.get('user_type') as string) || '';
    const display_name = (form.get('display_name') as string) || '';
    const bank_name = (form.get('bank_name') as string) || '';
    const account_holder_name = (form.get('account_holder_name') as string) || '';
    const account_number = (form.get('account_number') as string) || '';
    const ifsc_code = (form.get('ifsc_code') as string) || '';
    const upi_id = (form.get('upi_id') as string) || null;
    const is_default = (form.get('is_default') as string) === 'true';

    if (!id || !user_id || !user_type) {
      return NextResponse.json({ error: 'apartment id, user_id and user_type are required' }, { status: 400 });
    }

    const allowed = await assertLandlordOrAdmin(id, user_id, user_type);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    if (!display_name || !bank_name || !account_holder_name || !account_number || !ifsc_code) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('apartment_bank_accounts')
      .insert({
        apartment_id: id,
        display_name,
        bank_name,
        account_holder_name,
        account_number,
        ifsc_code,
        upi_id,
        is_default: !!is_default,
        status: 'active'
      })
      .select('*')
      .single();

    if (insertError) return NextResponse.json({ error: 'Failed to create bank account' }, { status: 500 });

    if (is_default) {
      await supabaseAdmin
        .from('apartment_bank_accounts')
        .update({ is_default: false })
        .eq('apartment_id', id)
        .neq('id', inserted.id);
    }

    return NextResponse.json({ message: 'Bank account created', account: inserted }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}



