import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

async function getFlatWithApartment(flatId: string) {
  const { data, error } = await supabaseAdmin
    .from('flats')
    .select('id, apartment_id')
    .eq('id', flatId)
    .single();
  return { flat: data, error };
}

async function assertLandlordOrAdminForFlat(flatId: string, userId: string, userType: string) {
  if (userType === 'admin') return true;
  if (userType !== 'landlord') return false;
  const { flat } = await getFlatWithApartment(flatId);
  if (!flat) return false;
  const { data: apt } = await supabaseAdmin
    .from('apartments')
    .select('id, landlord_id')
    .eq('id', flat.apartment_id)
    .single();
  return !!apt && apt.landlord_id === userId;
}

// GET /api/flats/[id]/bank-account -> returns mapping and effective account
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
      return NextResponse.json({ error: 'id, user_id and user_type are required' }, { status: 400 });
    }

    const allowed = await assertLandlordOrAdminForFlat(id, user_id, user_type);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { flat } = await getFlatWithApartment(id);
    if (!flat) return NextResponse.json({ error: 'Flat not found' }, { status: 404 });

    const { data: mapping } = await supabaseAdmin
      .from('flat_payment_accounts')
      .select('id, bank_account_id')
      .eq('flat_id', id)
      .single();

    // Effective account: mapping or apartment default
    let effectiveAccountId: string | null = mapping?.bank_account_id || null;
    if (!effectiveAccountId) {
      const { data: def } = await supabaseAdmin
        .from('apartment_bank_accounts')
        .select('id')
        .eq('apartment_id', flat.apartment_id)
        .eq('is_default', true)
        .single();
      effectiveAccountId = def?.id || null;
    }

    return NextResponse.json({
      mapping: mapping || null,
      effective_bank_account_id: effectiveAccountId
    });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PUT /api/flats/[id]/bank-account -> assign mapping
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const form = await request.formData();
    const user_id = (form.get('user_id') as string) || '';
    const user_type = (form.get('user_type') as string) || '';
    const bank_account_id = (form.get('bank_account_id') as string) || '';

    if (!id || !user_id || !user_type || !bank_account_id) {
      return NextResponse.json({ error: 'id, user_id, user_type and bank_account_id are required' }, { status: 400 });
    }

    const allowed = await assertLandlordOrAdminForFlat(id, user_id, user_type);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { flat } = await getFlatWithApartment(id);
    if (!flat) return NextResponse.json({ error: 'Flat not found' }, { status: 404 });

    // Validate the account belongs to same apartment
    const { data: account } = await supabaseAdmin
      .from('apartment_bank_accounts')
      .select('id, apartment_id, status')
      .eq('id', bank_account_id)
      .single();

    if (!account || account.apartment_id !== flat.apartment_id || account.status !== 'active') {
      return NextResponse.json({ error: 'Invalid bank account for this flat/apartment' }, { status: 400 });
    }

    // Upsert mapping (enforce one row per flat via UNIQUE constraint)
    const { data: existing } = await supabaseAdmin
      .from('flat_payment_accounts')
      .select('id')
      .eq('flat_id', id)
      .single();

    if (existing) {
      const { data: updated, error } = await supabaseAdmin
        .from('flat_payment_accounts')
        .update({ bank_account_id })
        .eq('id', existing.id)
        .select('*')
        .single();
      if (error || !updated) return NextResponse.json({ error: 'Failed to update mapping' }, { status: 500 });
      return NextResponse.json({ message: 'Mapping updated', mapping: updated });
    } else {
      const { data: inserted, error } = await supabaseAdmin
        .from('flat_payment_accounts')
        .insert({ flat_id: id, bank_account_id })
        .select('*')
        .single();
      if (error || !inserted) return NextResponse.json({ error: 'Failed to create mapping' }, { status: 500 });
      return NextResponse.json({ message: 'Mapping created', mapping: inserted });
    }
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}



