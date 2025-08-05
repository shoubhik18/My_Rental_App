import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { tenantsService, Tenant } from '@/lib/supabase-services'

interface TenantsState {
  tenants: Tenant[]
  loading: boolean
  error: string | null
}

const initialState: TenantsState = {
  tenants: [],
  loading: false,
  error: null,
}

export const fetchTenants = createAsyncThunk(
  'tenants/fetchTenants',
  async () => {
    try {
      return await tenantsService.getAll()
    } catch (error) {
      console.error('Failed to fetch tenants:', error)
      throw error
    }
  }
)

export const addTenant = createAsyncThunk(
  'tenants/addTenant',
  async (tenant: Omit<Tenant, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      return await tenantsService.create(tenant)
    } catch (error) {
      console.error('Failed to add tenant:', error)
      throw error
    }
  }
)

export const updateTenant = createAsyncThunk(
  'tenants/updateTenant',
  async ({ id, ...updates }: Partial<Tenant> & { id: string }) => {
    try {
      return await tenantsService.update(id, updates)
    } catch (error) {
      console.error('Failed to update tenant:', error)
      throw error
    }
  }
)

export const deleteTenant = createAsyncThunk(
  'tenants/deleteTenant',
  async (id: string) => {
    try {
      await tenantsService.delete(id)
      return id
    } catch (error) {
      console.error('Failed to delete tenant:', error)
      throw error
    }
  }
)

export const assignTenantToFlat = createAsyncThunk(
  'tenants/assignToFlat',
  async ({ tenantId, flatId }: { tenantId: string; flatId: string }) => {
    try {
      await tenantsService.assignToFlat(tenantId, flatId)
      return { tenantId, flatId }
    } catch (error) {
      console.error('Failed to assign tenant to flat:', error)
      throw error
    }
  }
)

export const removeTenantFromFlat = createAsyncThunk(
  'tenants/removeFromFlat',
  async (tenantId: string) => {
    try {
      await tenantsService.removeFromFlat(tenantId)
      return tenantId
    } catch (error) {
      console.error('Failed to remove tenant from flat:', error)
      throw error
    }
  }
)

const tenantsSlice = createSlice({
  name: 'tenants',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch tenants
      .addCase(fetchTenants.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchTenants.fulfilled, (state, action) => {
        state.loading = false
        state.tenants = action.payload
      })
      .addCase(fetchTenants.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || 'Failed to fetch tenants'
      })
      // Add tenant
      .addCase(addTenant.fulfilled, (state, action) => {
        state.tenants.push(action.payload)
      })
      // Update tenant
      .addCase(updateTenant.fulfilled, (state, action) => {
        const index = state.tenants.findIndex(tenant => tenant.id === action.payload.id)
        if (index !== -1) {
          state.tenants[index] = action.payload
        }
      })
      // Delete tenant
      .addCase(deleteTenant.fulfilled, (state, action) => {
        state.tenants = state.tenants.filter(tenant => tenant.id !== action.payload)
      })
      // Assign tenant to flat
      .addCase(assignTenantToFlat.fulfilled, (state, action) => {
        const { tenantId } = action.payload
        const tenant = state.tenants.find(t => t.id === tenantId)
        if (tenant) {
          tenant.status = 'active'
        }
      })
      // Remove tenant from flat
      .addCase(removeTenantFromFlat.fulfilled, (state, action) => {
        const tenantId = action.payload
        const tenant = state.tenants.find(t => t.id === tenantId)
        if (tenant) {
          tenant.status = 'inactive'
        }
      })
  },
})

export const { clearError } = tenantsSlice.actions
export default tenantsSlice.reducer 