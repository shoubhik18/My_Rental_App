# RentEase - Rental Management Platform

A comprehensive rental management platform built with Next.js 15, TypeScript, and Supabase. This application provides separate dashboards for tenants, landlords, and admins with features like property management, rent tracking, maintenance requests, and document management.

## Features

- **Multi-role Authentication**: Separate login flows for tenants, landlords, and admins
- **Password Management**: Forgot password and change password functionality
- **Property Management**: Create and manage apartments and flats
- **Tenant Management**: Assign tenants to flats and track contracts
- **Payment Tracking**: Monitor rent payments and financial reports
- **Maintenance Requests**: Submit and track maintenance requests
- **Document Management**: Upload and manage important documents
- **Real-time Notifications**: Toast notifications for user feedback

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm, yarn, pnpm, or bun
- Supabase account

### Environment Variables

#### Development

Create a `.env.local` file in the root directory with the following variables:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Site URL (for password reset emails - use localhost for development)
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

#### Production

For production deployment, see the [Production Setup](#production-setup) section below. You can also reference the `.env.production.example` file for a production environment template.

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd rental-management-web-app
```

2. Install dependencies:
```bash
npm install
# or
yarn install
# or
pnpm install
# or
bun install
```

3. Set up your environment variables (see above)

4. Run the development server:
```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

5. Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Password Reset Configuration

### Development Setup

For password reset functionality to work properly in development, you need to configure the redirect URL in your Supabase project:

1. Go to your Supabase Dashboard
2. Navigate to **Authentication > URL Configuration**
3. Set **Site URL** to `http://localhost:3000`
4. Add `http://localhost:3000/**` to your **Redirect URLs**

### Production Setup

For production deployment, follow these steps:

#### 1. Environment Variables

Set the following environment variables in your production environment:

```env
NEXT_PUBLIC_SITE_URL=https://rentalmanagement.in
NEXT_PUBLIC_SUPABASE_URL=your_production_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_production_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_production_service_role_key
```

#### 2. Supabase Dashboard Configuration

1. Go to your Supabase Dashboard
2. Navigate to **Authentication > URL Configuration**
3. Set **Site URL** to `https://rentalmanagement.in` (or your production domain)
4. Ensure **Redirect URLs** includes:
   - `https://rentalmanagement.in/**` (with wildcard for all paths)
   - `http://rentalmanagement.in/**` (if you support both protocols)

**Important Notes:**
- The **Site URL** is used as the base URL for password reset email links
- The **Redirect URLs** must include your production domain with wildcard (`/**`) to allow all authentication redirects
- Use `https://` for production (not `http://`) for security

#### 3. Password Reset Flow

The application supports three password management flows:

1. **Forgot Password** (`/forgot-password`):
   - User enters email address
   - System sends password reset email via Supabase
   - Email contains secure token in URL hash
   - User clicks link and is redirected to `/reset-password`

2. **Reset Password** (`/reset-password`):
   - Extracts `access_token` and `refresh_token` from URL hash
   - Sets Supabase session automatically
   - User enters new password
   - Password is updated via client-side Supabase API

3. **Change Password** (Settings pages):
   - Available in both landlord and tenant settings
   - Requires current password verification
   - Updates password via server-side API route

#### 4. Production Deployment Checklist

- [ ] Set `NEXT_PUBLIC_SITE_URL` to production domain in environment variables
- [ ] Update Supabase **Site URL** to production domain
- [ ] Verify Supabase **Redirect URLs** include production domain with wildcard
- [ ] Test forgot password flow in production
- [ ] Test change password from settings in production
- [ ] Verify email links point to production domain (not localhost)
- [ ] Test token expiration handling
- [ ] Verify HTTPS is enabled for production domain

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript
- **Styling**: Tailwind CSS
- **Backend**: Supabase (PostgreSQL + Auth + Storage)
- **State Management**: Redux Toolkit
- **UI Components**: Custom components with Lucide React icons
- **Notifications**: React Hot Toast

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Troubleshooting

### Password Reset Issues

**Problem:** Password reset email links point to localhost instead of production domain.

**Solution:**
1. Verify `NEXT_PUBLIC_SITE_URL` environment variable is set to your production domain
2. Check Supabase Dashboard > Authentication > URL Configuration > Site URL is set to production domain
3. Ensure the environment variable is set in your production hosting platform (Vercel, Netlify, etc.)

**Problem:** "Invalid or expired reset link" error when clicking password reset link.

**Solution:**
1. Verify the link hasn't expired (Supabase tokens typically expire after 1 hour)
2. Check that your production domain is in Supabase Redirect URLs with wildcard (`https://yourdomain.com/**`)
3. Ensure you're using the correct protocol (https vs http) in both environment variables and Supabase config

**Problem:** Password reset email not received.

**Solution:**
1. Check spam/junk folder
2. Verify email address is correct and exists in the system
3. Check Supabase logs for email delivery errors
4. Ensure Supabase email service is properly configured

### Environment Variable Issues

**Problem:** Environment variables not working in production.

**Solution:**
1. Ensure variables are set in your hosting platform's environment settings
2. Variables starting with `NEXT_PUBLIC_` must be set at build time
3. Restart your application after setting environment variables
4. For Vercel: Set variables in Project Settings > Environment Variables

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

### Vercel Environment Variables Setup

When deploying to Vercel:

1. Go to your project settings
2. Navigate to **Environment Variables**
3. Add all required variables (see [Production Setup](#production-setup) section)
4. Ensure `NEXT_PUBLIC_SITE_URL` is set to your production domain
5. Redeploy your application after adding variables
