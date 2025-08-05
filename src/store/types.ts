// Redux State Types
export interface Apartment {
  id: string
  name: string
  address: string
  total_flats: number
  created_at: string
  updated_at: string
}

export interface Flat {
  id: string
  apartment_id: string
  flat_number: string
  floor: number
  bhk: number
  bedrooms: number
  bathrooms: number
  square_feet: number
  monthly_rent: number
  status: 'occupied' | 'vacant' | 'maintenance'
  description: string
  tenant_id?: string
  created_at: string
  updated_at: string
}

export interface Tenant {
  id: string
  name: string
  email: string
  phone: string
  flat_id?: string
  lease_start_date?: string
  lease_end_date?: string
  rent_amount: number
  status: 'active' | 'inactive' | 'pending'
  created_at: string
  updated_at: string
}

export interface Payment {
  id: string
  flat_id: string
  tenant_id: string
  amount: number
  due_date: string
  payment_date?: string | null
  payment_method: 'cash' | 'bank_transfer' | 'check' | 'online'
  status: 'paid' | 'pending' | 'overdue'
  notes?: string
  created_at: string
  updated_at: string
}

// State Interfaces
export interface ApartmentsState {
  apartments: Apartment[]
  loading: boolean
  error: string | null
}

export interface FlatsState {
  flats: Flat[]
  loading: boolean
  error: string | null
}

export interface TenantsState {
  tenants: Tenant[]
  loading: boolean
  error: string | null
}

export interface PaymentsState {
  payments: Payment[]
  loading: boolean
  error: string | null
}

export interface MockDataState {
  apartments: Apartment[]
  flats: Flat[]
  tenants: Tenant[]
  payments: Payment[]
}

// Root State
export interface RootState {
  apartments: ApartmentsState
  flats: FlatsState
  tenants: TenantsState
  payments: PaymentsState
  mockData: MockDataState
} 