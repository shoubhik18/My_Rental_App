import { createSlice } from '@reduxjs/toolkit'

// Mock data for development
const mockFlats = [
  {
    id: '1',
    apartment_id: '1',
    flat_number: '101',
    floor: 1,
    bhk: 2,
    bedrooms: 2,
    bathrooms: 1,
    square_feet: 800,
    monthly_rent: 1200,
    status: 'occupied' as const,
    description: '2BHK with balcony',
    tenant_id: '1',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '2',
    apartment_id: '1',
    flat_number: '103',
    floor: 1,
    bhk: 3,
    bedrooms: 3,
    bathrooms: 2,
    square_feet: 1200,
    monthly_rent: 1800,
    status: 'occupied' as const,
    description: '3BHK family unit',
    tenant_id: '2',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '3',
    apartment_id: '1',
    flat_number: '105',
    floor: 1,
    bhk: 1,
    bedrooms: 1,
    bathrooms: 1,
    square_feet: 550,
    monthly_rent: 850,
    status: 'occupied' as const,
    description: '1BHK studio style',
    tenant_id: '3',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '4',
    apartment_id: '1',
    flat_number: '201',
    floor: 2,
    bhk: 2,
    bedrooms: 2,
    bathrooms: 1,
    square_feet: 800,
    monthly_rent: 1250,
    status: 'occupied' as const,
    description: '2BHK with city view',
    tenant_id: '4',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '5',
    apartment_id: '1',
    flat_number: '203',
    floor: 2,
    bhk: 3,
    bedrooms: 3,
    bathrooms: 2,
    square_feet: 1200,
    monthly_rent: 1850,
    status: 'vacant' as const,
    description: '3BHK premium unit',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  }
]

const mockTenants = [
  {
    id: '1',
    name: 'John Smith',
    email: 'john.smith@email.com',
    phone: '+1234567890',
    occupation: 'Software Engineer',
    emergency_contact_name: 'Jane Smith',
    emergency_contact_phone: '+1234567891',
    flat_id: '1',
    status: 'active' as const,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '2',
    name: 'Maria Garcia',
    email: 'maria.garcia@email.com',
    phone: '+1234567892',
    occupation: 'Marketing Manager',
    emergency_contact_name: 'Carlos Garcia',
    emergency_contact_phone: '+1234567893',
    flat_id: '2',
    status: 'active' as const,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '3',
    name: 'David Johnson',
    email: 'david.johnson@email.com',
    phone: '+1234567894',
    occupation: 'Teacher',
    emergency_contact_name: 'Sarah Johnson',
    emergency_contact_phone: '+1234567895',
    flat_id: '3',
    status: 'active' as const,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '4',
    name: 'Lisa Chen',
    email: 'lisa.chen@email.com',
    phone: '+1234567896',
    occupation: 'Doctor',
    emergency_contact_name: 'Michael Chen',
    emergency_contact_phone: '+1234567897',
    flat_id: '4',
    status: 'active' as const,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  }
]

const mockPayments = [
  {
    id: '1',
    flat_id: '1',
    tenant_id: '1',
    amount: 1200,
    due_date: '2024-01-31',
    payment_date: '2024-01-25',
    payment_method: 'bank_transfer' as const,
    status: 'paid' as const,
    notes: 'Monthly rent payment',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '2',
    flat_id: '2',
    tenant_id: '2',
    amount: 1800,
    due_date: '2024-01-31',
    payment_date: null,
    payment_method: 'cash' as const,
    status: 'pending' as const,
    notes: 'Monthly rent payment',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '3',
    flat_id: '3',
    tenant_id: '3',
    amount: 850,
    due_date: '2024-01-31',
    payment_date: '2024-01-28',
    payment_method: 'cash' as const,
    status: 'paid' as const,
    notes: 'Monthly rent payment',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '4',
    flat_id: '4',
    tenant_id: '4',
    amount: 1250,
    due_date: '2023-12-31',
    payment_date: null,
    payment_method: 'bank_transfer' as const,
    status: 'overdue' as const,
    notes: 'Monthly rent payment',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  }
]

const mockApartments = [
  {
    id: '1',
    name: 'Sunset Apartments',
    address: '123 Main Street, City, State 12345',
    total_flats: 20,
    occupied_flats: 11,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  }
]

export const mockDataSlice = createSlice({
  name: 'mockData',
  initialState: {
    flats: mockFlats,
    tenants: mockTenants,
    payments: mockPayments,
    apartments: mockApartments
  },
  reducers: {}
})

export default mockDataSlice.reducer 