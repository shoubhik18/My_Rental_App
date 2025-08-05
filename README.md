# Rental Management App

A comprehensive rental management system built with Next.js, Supabase, Redux Toolkit, and Tailwind CSS.

## Features

- **Dashboard**: Real-time overview of properties, occupancy, and revenue
- **Flats Management**: CRUD operations for apartment units with status tracking
- **Tenants Management**: Complete tenant information management with search and filtering
- **Payments Management**: Track rent payments with status updates
- **Real-time Updates**: All changes are saved locally and persist between sessions

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript
- **Styling**: Tailwind CSS v4, Lucide Icons
- **State Management**: Redux Toolkit
- **Backend**: Supabase (PostgreSQL)
- **UI Components**: Custom components with Radix UI primitives

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn
- Supabase account

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd rental-app
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
Create a `.env.local` file in the root directory:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

4. Set up Supabase Database:
Create the following tables in your Supabase project:

#### Apartments Table
```sql
CREATE TABLE apartments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  total_flats INTEGER DEFAULT 0,
  occupied_flats INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### Flats Table
```sql
CREATE TABLE flats (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  apartment_id UUID REFERENCES apartments(id),
  flat_number TEXT NOT NULL,
  floor INTEGER NOT NULL,
  bhk INTEGER NOT NULL,
  bedrooms INTEGER NOT NULL,
  bathrooms INTEGER NOT NULL,
  square_feet INTEGER NOT NULL,
  monthly_rent DECIMAL(10,2) NOT NULL,
  status TEXT CHECK (status IN ('occupied', 'vacant', 'maintenance')) DEFAULT 'vacant',
  description TEXT,
  tenant_id UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### Tenants Table
```sql
CREATE TABLE tenants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  occupation TEXT NOT NULL,
  emergency_contact_name TEXT NOT NULL,
  emergency_contact_phone TEXT NOT NULL,
  flat_id UUID REFERENCES flats(id),
  status TEXT CHECK (status IN ('active', 'inactive')) DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### Payments Table
```sql
CREATE TABLE payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  flat_id UUID REFERENCES flats(id),
  tenant_id UUID REFERENCES tenants(id),
  amount DECIMAL(10,2) NOT NULL,
  due_date DATE NOT NULL,
  payment_date DATE,
  payment_method TEXT CHECK (payment_method IN ('cash', 'bank_transfer', 'check', 'online')),
  status TEXT CHECK (status IN ('paid', 'pending', 'overdue')) DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

5. Run the development server:
```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/                    # Next.js app directory
│   ├── flats/             # Flats management page
│   ├── tenants/           # Tenants management page
│   ├── payments/          # Payments management page
│   ├── globals.css        # Global styles
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Dashboard page
├── components/            # Reusable components
│   ├── ui/               # UI components (Button, Input, Card, etc.)
│   └── layout/           # Layout components (Sidebar, Layout)
├── lib/                  # Utility functions
│   ├── supabase.ts       # Supabase client configuration
│   └── utils.ts          # Utility functions
└── store/                # Redux store
    ├── slices/           # Redux slices
    ├── hooks.ts          # Redux hooks
    ├── provider.tsx      # Redux provider
    └── store.ts          # Store configuration
```

## Features Overview

### Dashboard
- Real-time statistics overview
- Property occupancy tracking
- Revenue monitoring
- Payment status indicators

### Flats Management
- Add, edit, and delete flats
- Status tracking (occupied, vacant, maintenance)
- Detailed flat information (bedrooms, bathrooms, square footage)
- Monthly rent tracking

### Tenants Management
- Complete tenant profiles
- Search and filter functionality
- Emergency contact information
- Flat assignment tracking

### Payments Management
- Payment status tracking (paid, pending, overdue)
- Multiple payment methods
- Due date management
- Payment history

## Development

### Adding New Features

1. Create Redux slice for new data type
2. Add UI components as needed
3. Create page component
4. Update navigation in Sidebar component

### Styling

The app uses Tailwind CSS v4 with custom CSS variables for theming. All components are styled using utility classes and custom components.

### State Management

Redux Toolkit is used for state management with async thunks for API calls. The store is organized into slices for different data types.

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Connect your repository to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

### Other Platforms

The app can be deployed to any platform that supports Next.js:
- Netlify
- Railway
- DigitalOcean App Platform

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

This project is licensed under the MIT License.
