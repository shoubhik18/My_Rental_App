import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { paymentsService, Payment } from '@/lib/supabase-services'

interface PaymentsState {
  payments: Payment[]
  loading: boolean
  error: string | null
}

const initialState: PaymentsState = {
  payments: [],
  loading: false,
  error: null,
}

export const fetchPayments = createAsyncThunk(
  'payments/fetchPayments',
  async () => {
    try {
      return await paymentsService.getAll()
    } catch (error) {
      console.error('Failed to fetch payments:', error)
      throw error
    }
  }
)

export const addPayment = createAsyncThunk(
  'payments/addPayment',
  async (payment: Omit<Payment, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      return await paymentsService.create(payment)
    } catch (error) {
      console.error('Failed to add payment:', error)
      throw error
    }
  }
)

export const updatePayment = createAsyncThunk(
  'payments/updatePayment',
  async ({ id, ...updates }: Partial<Payment> & { id: string }) => {
    try {
      return await paymentsService.update(id, updates)
    } catch (error) {
      console.error('Failed to update payment:', error)
      throw error
    }
  }
)

export const deletePayment = createAsyncThunk(
  'payments/deletePayment',
  async (id: string) => {
    try {
      await paymentsService.delete(id)
      return id
    } catch (error) {
      console.error('Failed to delete payment:', error)
      throw error
    }
  }
)

const paymentsSlice = createSlice({
  name: 'payments',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch payments
      .addCase(fetchPayments.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchPayments.fulfilled, (state, action) => {
        state.loading = false
        state.payments = action.payload
      })
      .addCase(fetchPayments.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message || 'Failed to fetch payments'
      })
      // Add payment
      .addCase(addPayment.fulfilled, (state, action) => {
        state.payments.unshift(action.payload)
      })
      // Update payment
      .addCase(updatePayment.fulfilled, (state, action) => {
        const index = state.payments.findIndex(payment => payment.id === action.payload.id)
        if (index !== -1) {
          state.payments[index] = action.payload
        }
      })
      // Delete payment
      .addCase(deletePayment.fulfilled, (state, action) => {
        state.payments = state.payments.filter(payment => payment.id !== action.payload)
      })
  },
})

export const { clearError } = paymentsSlice.actions
export default paymentsSlice.reducer 