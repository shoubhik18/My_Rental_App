import { configureStore } from '@reduxjs/toolkit'
import apartmentsReducer from './slices/apartmentsSlice'
import flatsReducer from './slices/flatsSlice'
import tenantsReducer from './slices/tenantsSlice'
import paymentsReducer from './slices/paymentsSlice'
import mockDataReducer from './slices/mockDataSlice'

export const store = configureStore({
  reducer: {
    apartments: apartmentsReducer,
    flats: flatsReducer,
    tenants: tenantsReducer,
    payments: paymentsReducer,
    mockData: mockDataReducer,
  },
})

// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch 