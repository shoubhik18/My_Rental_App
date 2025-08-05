import { supabase, isSupabaseConfigured } from './supabase'

// =====================================================
// APARTMENTS SERVICE
// =====================================================

export interface Apartment {
  id: string
  name: string
  address: string
  city?: string
  state?: string
  zip_code?: string
  phone?: string
  email?: string
  total_flats: number
  description?: string
  created_at: string
  updated_at: string
}

export const apartmentsService = {
  async getAll() {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('apartments')
      .select('*')
      .order('created_at', { ascending: false })
    
    if (error) throw error
    return data || []
  },

  async getById(id: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('apartments')
      .select('*')
      .eq('id', id)
      .single()
    
    if (error) throw error
    return data
  },

  async create(apartment: Omit<Apartment, 'id' | 'created_at' | 'updated_at'>) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('apartments')
      .insert(apartment)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async update(id: string, updates: Partial<Apartment>) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('apartments')
      .update(updates)
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async delete(id: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { error } = await supabase
      .from('apartments')
      .delete()
      .eq('id', id)
    
    if (error) throw error
    return true
  }
}

// =====================================================
// FLATS SERVICE
// =====================================================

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
  // Joined data from relationships
  apartments?: {
    name: string
    address: string
  }
  tenants?: {
    name: string
    email: string
  }
}

export const flatsService = {
  async getAll(apartmentId?: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
                   let query = supabase
        .from('flats')
        .select(`
          *,
          apartments(name, address),
          tenants!left(name, email)
        `)
        .order('flat_number', { ascending: true })
    
    if (apartmentId) {
      query = query.eq('apartment_id', apartmentId)
    }
    
    const { data, error } = await query
    
    // Debug: Log the raw response
    console.log('Supabase flats query response:', { data, error })
    
    // Test: Try a simple query to see if tenants are being fetched
    if (data && data.length > 0) {
      console.log('First flat data:', data[0])
      console.log('Tenant data for first flat:', data[0].tenants)
    }
    
    if (error) throw error
    return data || []
  },

  async getById(id: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
                   const { data, error } = await supabase
        .from('flats')
        .select(`
          *,
          apartments(name, address),
          tenants!left(name, email)
        `)
        .eq('id', id)
        .single()
    
    if (error) throw error
    return data
  },

  async create(flat: Omit<Flat, 'id' | 'created_at' | 'updated_at'>) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
                   const { data, error } = await supabase
        .from('flats')
        .insert(flat)
        .select(`
          *,
          apartments(name, address),
          tenants!left(name, email)
        `)
        .single()
    
    if (error) throw error
    return data
  },

  async update(id: string, updates: Partial<Flat>) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
                   const { data, error } = await supabase
        .from('flats')
        .update(updates)
        .eq('id', id)
        .select(`
          *,
          apartments(name, address),
          tenants!left(name, email)
        `)
        .single()
    
    if (error) throw error
    return data
  },

  async delete(id: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { error } = await supabase
      .from('flats')
      .delete()
      .eq('id', id)
    
    if (error) throw error
    return true
  },

  // New method to assign tenant to flat
  async assignTenant(flatId: string, tenantId: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .rpc('assign_tenant_to_flat', {
        tenant_uuid: tenantId,
        flat_uuid: flatId
      })
    
    if (error) throw error
    return data
  },

  // New method to remove tenant from flat
  async removeTenant(flatId: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    // Get the current tenant_id
    const { data: flatData, error: fetchError } = await supabase
      .from('flats')
      .select('tenant_id')
      .eq('id', flatId)
      .single()
    
    if (fetchError) throw fetchError
    
    if (flatData.tenant_id) {
      // Remove tenant from flat
      const { error } = await supabase
        .from('flats')
        .update({ 
          tenant_id: null,
          status: 'vacant'
        })
        .eq('id', flatId)
      
      if (error) throw error
      
      // Update tenant status to inactive
      const { error: tenantError } = await supabase
        .from('tenants')
        .update({ status: 'inactive' })
        .eq('id', flatData.tenant_id)
      
      if (tenantError) throw tenantError
    }
    
    return true
  }
}

// =====================================================
// TENANTS SERVICE
// =====================================================

export interface Tenant {
  id: string
  name: string
  email: string
  phone: string
  lease_start_date?: string
  lease_end_date?: string
  rent_amount: number
  status: 'active' | 'inactive' | 'pending'
  created_at: string
  updated_at: string
}

export const tenantsService = {
  async getAll() {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('tenants')
      .select('*')
      .order('name', { ascending: true })
    
    if (error) throw error
    return data || []
  },

  async getById(id: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', id)
      .single()
    
    if (error) throw error
    return data
  },

  async create(tenant: Omit<Tenant, 'id' | 'created_at' | 'updated_at'>) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    // Set default status to inactive if not provided
    const tenantData = {
      ...tenant,
      status: tenant.status || 'inactive'
    }
    
    const { data, error } = await supabase
      .from('tenants')
      .insert(tenantData)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async update(id: string, updates: Partial<Tenant>) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('tenants')
      .update(updates)
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async delete(id: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    // Delete the tenant
    const { error } = await supabase
      .from('tenants')
      .delete()
      .eq('id', id)
    
    if (error) throw error
    
    // Update any flats that had this tenant to vacant
    const { error: flatUpdateError } = await supabase
      .from('flats')
      .update({ 
        status: 'vacant', 
        tenant_id: null 
      })
      .eq('tenant_id', id)
    
    if (flatUpdateError) throw flatUpdateError
    
    return true
  },

  // New method to assign tenant to flat
  async assignToFlat(tenantId: string, flatId: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .rpc('assign_tenant_to_flat', {
        tenant_uuid: tenantId,
        flat_uuid: flatId
      })
    
    if (error) throw error
    return data
  },

  // New method to remove tenant from flat
  async removeFromFlat(tenantId: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .rpc('remove_tenant_from_flat', {
        tenant_uuid: tenantId
      })
    
    if (error) throw error
    return data
  }
}

// =====================================================
// PAYMENTS SERVICE
// =====================================================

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

export const paymentsService = {
  async getAll() {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('payments')
      .select(`
        *,
        flats(flat_number, apartments(name)),
        tenants(name, email)
      `)
      .order('due_date', { ascending: false })
    
    if (error) throw error
    return data || []
  },

  async getById(id: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('payments')
      .select(`
        *,
        flats(flat_number, apartments(name)),
        tenants(name, email)
      `)
      .eq('id', id)
      .single()
    
    if (error) throw error
    return data
  },

  async create(payment: Omit<Payment, 'id' | 'created_at' | 'updated_at'>) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('payments')
      .insert(payment)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async update(id: string, updates: Partial<Payment>) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { data, error } = await supabase
      .from('payments')
      .update(updates)
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    return data
  },

  async delete(id: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured')
    }
    
    const { error } = await supabase
      .from('payments')
      .delete()
      .eq('id', id)
    
    if (error) throw error
    return true
  }
} 