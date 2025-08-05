import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { apartmentsService, Apartment } from '@/lib/supabase-services'

interface ApartmentsState {
  apartments: Apartment[]
  loading: boolean
  error: string | null
}

const initialState: ApartmentsState = {
  apartments: [],
  loading: false,
  error: null,
}

export const fetchApartments = createAsyncThunk(
  'apartments/fetchApartments',
  async () => {
    try {
      return await apartmentsService.getAll()
    } catch (error) {
      console.error('Failed to fetch apartments:', error)
      throw error
    }
  }
)

export const addApartment = createAsyncThunk(
  'apartments/addApartment',
  async (apartment: Omit<Apartment, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      return await apartmentsService.create(apartment)
    } catch (error) {
      console.error('Failed to add apartment:', error)
      throw error
    }
  }
)

export const updateApartment = createAsyncThunk(
  'apartments/updateApartment',
  async ({ id, ...updates }: Partial<Apartment> & { id: string }) => {
    try {
      return await apartmentsService.update(id, updates)
    } catch (error) {
      console.error('Failed to update apartment:', error)
      throw error
    }
  }
)

export const deleteApartment = createAsyncThunk(
  'apartments/deleteApartment',
  async (id: string) => {
    try {
      await apartmentsService.delete(id)
      return id
    } catch (error) {
      console.error('Failed to delete apartment:', error)
      throw error
    }
  }
)

const apartmentsSlice = createSlice({
  name: 'apartments',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch apartments
      .addCase(fetchApartments.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchApartments.fulfilled, (state, action) => {
        state.loading = false
        state.apartments = action.payload
      })
      .addCase(fetchApartments.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || 'Failed to fetch apartments'
      })
      // Add apartment
      .addCase(addApartment.fulfilled, (state, action) => {
        state.apartments.unshift(action.payload)
      })
      // Update apartment
      .addCase(updateApartment.fulfilled, (state, action) => {
        const index = state.apartments.findIndex(apt => apt.id === action.payload.id)
        if (index !== -1) {
          state.apartments[index] = action.payload
        }
      })
      // Delete apartment
      .addCase(deleteApartment.fulfilled, (state, action) => {
        state.apartments = state.apartments.filter(apt => apt.id !== action.payload)
      })
  },
})

export const { clearError } = apartmentsSlice.actions
export default apartmentsSlice.reducer 