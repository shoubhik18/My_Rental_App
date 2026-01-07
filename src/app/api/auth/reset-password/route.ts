/**
 * Password Reset API Route (Backup/Alternative Method)
 * 
 * NOTE: This route is kept as a backup option but is NOT currently used by the application.
 * The primary password reset flow is handled client-side in /reset-password/page.tsx
 * which extracts tokens from URL hash and updates password directly via Supabase client.
 * 
 * This server-side route can be used as an alternative if needed, but requires
 * the token to be passed in the request body rather than extracted from URL hash.
 */
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, password, confirmPassword } = body;

    // Validation
    if (!token || !password || !confirmPassword) {
      return NextResponse.json(
        { error: 'Token, password, and confirm password are required' },
        { status: 400 }
      );
    }

    // Validate password match
    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match' },
        { status: 400 }
      );
    }

    // Validate password strength
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    // Verify the token and get user ID
    const { data: { user }, error: tokenError } = await supabaseAdmin.auth.getUser(token);

    if (tokenError || !user) {
      console.error('Token verification error:', tokenError);
      return NextResponse.json(
        { error: 'Invalid or expired reset token' },
        { status: 400 }
      );
    }

    // Update password using admin API with user ID
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      user.id,
      { password: password }
    );

    if (updateError) {
      console.error('Password update error:', updateError);
      return NextResponse.json(
        { error: 'Failed to update password. Token may be invalid or expired.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      message: 'Password updated successfully'
    });

  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}


