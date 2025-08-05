import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { flatsService, Flat } from '@/lib/supabase-services'

interface FlatsState {
  flats: Flat[]
  loading: boolean
  error: string | null
}

const initialState: FlatsState = {
  flats: [],
  loading: false,
  error: null,
}

export const fetchFlats = createAsyncThunk(
  'flats/fetchFlats',
  async (apartmentId?: string) => {
    try {
      return await flatsService.getAll(apartmentId)
    } catch (error) {
      console.error('Failed to fetch flats:', error)
      throw error
    }
  }
)

export const addFlat = createAsyncThunk(
  'flats/addFlat',
  async (flat: Omit<Flat, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      return await flatsService.create(flat)
    } catch (error) {
      console.error('Failed to add flat:', error)
      throw error
    }
  }
)

export const updateFlat = createAsyncThunk(
  'flats/updateFlat',
  async ({ id, ...updates }: Partial<Flat> & { id: string }) => {
    try {
      return await flatsService.update(id, updates)
    } catch (error) {
      console.error('Failed to update flat:', error)
      throw error
    }
  }
)

export const deleteFlat = createAsyncThunk(
  'flats/deleteFlat',
  async (id: string) => {
    try {
      await flatsService.delete(id)
      return id
    } catch (error) {
      console.error('Failed to delete flat:', error)
      throw error
    }
  }
)

export const assignTenantToFlat = createAsyncThunk(
  'flats/assignTenant',
  async ({ flatId, tenantId }: { flatId: string; tenantId: string }) => {
    try {
      await flatsService.assignTenant(flatId, tenantId)
      return { flatId, tenantId }
    } catch (error) {
      console.error('Failed to assign tenant to flat:', error)
      throw error
    }
  }
)

export const removeTenantFromFlat = createAsyncThunk(
  'flats/removeTenant',
  async (flatId: string) => {
    try {
      await flatsService.removeTenant(flatId)
      return flatId
    } catch (error) {
      console.error('Failed to remove tenant from flat:', error)
      throw error
    }
  }
)

const flatsSlice = createSlice({
  name: 'flats',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch flats
      .addCase(fetchFlats.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchFlats.fulfilled, (state, action) => {
        state.loading = false
        state.flats = action.payload
      })
      .addCase(fetchFlats.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || 'Failed to fetch flats'
      })
      // Add flat
      .addCase(addFlat.fulfilled, (state, action) => {
        state.flats.push(action.payload)
      })
      // Update flat
      .addCase(updateFlat.fulfilled, (state, action) => {
        const index = state.flats.findIndex(flat => flat.id === action.payload.id)
        if (index !== -1) {
          state.flats[index] = action.payload
        }
      })
      // Delete flat
      .addCase(deleteFlat.fulfilled, (state, action) => {
        state.flats = state.flats.filter(flat => flat.id !== action.payload)
      })
      // Assign tenant to flat
      .addCase(assignTenantToFlat.fulfilled, (state, action) => {
        const { flatId, tenantId } = action.payload
        const flat = state.flats.find(f => f.id === flatId)
        if (flat) {
          flat.tenant_id = tenantId
          flat.status = 'occupied'
        }
      })
      // Remove tenant from flat
      .addCase(removeTenantFromFlat.fulfilled, (state, action) => {
        const flatId = action.payload
        const flat = state.flats.find(f => f.id === flatId)
        if (flat) {
          flat.tenant_id = undefined
          flat.status = 'vacant'
        }
      })
  },
})

export const { clearError } = flatsSlice.actions
export default flatsSlice.reducer 