import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET /api/tenant/flat/bank-account -> returns bank account details for tenant's flat
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id') as string | null;

    if (!user_id) {
      return NextResponse.json({ error: 'user_id is required' }, { status: 400 });
    }

    // Get tenant's flat
    const { data: tenantFlat, error: flatError } = await supabaseAdmin
      .from('flats')
      .select('id, apartment_id')
      .eq('current_tenant_id', user_id)
      .single();

    if (flatError || !tenantFlat) {
      return NextResponse.json({ error: 'Flat not found for this tenant' }, { status: 404 });
    }

    // Get the effective bank account (mapped or default)
    const { data: mapping } = await supabaseAdmin
      .from('flat_payment_accounts')
      .select('bank_account_id')
      .eq('flat_id', tenantFlat.id)
      .single();

    let effectiveAccountId: string | null = mapping?.bank_account_id || null;

    // If no mapping, get default account for the apartment
    if (!effectiveAccountId) {
      const { data: defaultAccount } = await supabaseAdmin
        .from('apartment_bank_accounts')
        .select('id')
        .eq('apartment_id', tenantFlat.apartment_id)
        .eq('is_default', true)
        .eq('status', 'active')
        .single();
      effectiveAccountId = defaultAccount?.id || null;
    }

    // If still no account, check for any active account
    if (!effectiveAccountId) {
      const { data: anyAccount } = await supabaseAdmin
        .from('apartment_bank_accounts')
        .select('id')
        .eq('apartment_id', tenantFlat.apartment_id)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
      effectiveAccountId = anyAccount?.id || null;
    }

    if (!effectiveAccountId) {
      return NextResponse.json({ error: 'No bank account found for this flat' }, { status: 404 });
    }

    // Get full bank account details
    const { data: bankAccount, error: accountError } = await supabaseAdmin
      .from('apartment_bank_accounts')
      .select('*')
      .eq('id', effectiveAccountId)
      .single();

    if (accountError || !bankAccount) {
      return NextResponse.json({ error: 'Bank account details not found' }, { status: 404 });
    }

    return NextResponse.json({
      bank_account: bankAccount
    });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

