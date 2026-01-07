import { configureStore } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import userSlice, { initializeFromStorage } from './slices/userSlice';

// Load user data from localStorage on store initialization
const loadUserFromStorage = () => {
  if (typeof window !== 'undefined') {
    try {
      const user = localStorage.getItem('user');
      const tenantProfile = localStorage.getItem('tenantProfile');
      const landlordProfile = localStorage.getItem('landlordProfile');
      
      if (user) {
        return {
          user: JSON.parse(user),
          tenantProfile: tenantProfile ? JSON.parse(tenantProfile) : null,
          landlordProfile: landlordProfile ? JSON.parse(landlordProfile) : null,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        };
      }
    } catch (error) {
      console.error('Error loading user data from localStorage:', error);
      // Clear corrupted data
      localStorage.removeItem('user');
      localStorage.removeItem('tenantProfile');
      localStorage.removeItem('landlordProfile');
    }
  }
  return null;
};

// Create store with preloaded state
export const store = configureStore({
  reducer: {
    user: userSlice,
  },
  preloadedState: {
    user: loadUserFromStorage() || {
      user: null,
      tenantProfile: null,
      landlordProfile: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    },
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore these action types for serialization checks
        ignoredActions: ['user/setUser', 'user/clearUser'],
        // Ignore these field paths in all actions
        ignoredPaths: ['user.user'],
      },
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Initialize store with localStorage data on client side
if (typeof window !== 'undefined') {
  const storedData = loadUserFromStorage();
  if (storedData) {
    store.dispatch(initializeFromStorage(storedData));
  }
}

// Use throughout your app instead of plain `useDispatch` and `useSelector`
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
