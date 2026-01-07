import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';

// Types
export interface User {
  id: string;
  email: string;
  user_type: 'tenant' | 'landlord' | 'admin';
  full_name: string;
  phone_number: string;
  whatsapp_number: string;
  created_at: string;
  updated_at: string;
}

export interface TenantProfile {
  id: string;
  user_id: string;
  secondary_contact_name: string;
  secondary_contact_number: string;
  secondary_contact_email: string;
  whatsapp_number: string;
  created_at: string;
  updated_at: string;
}

export interface LandlordProfile {
  id: string;
  user_id: string;
  bank_account_number: string;
  bank_name: string;
  bank_ifsc: string;
  account_holder_name: string;
  created_at: string;
  updated_at: string;
}

export interface UserState {
  user: User | null;
  tenantProfile: TenantProfile | null;
  landlordProfile: LandlordProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

// Initial state
const initialState: UserState = {
  user: null,
  tenantProfile: null,
  landlordProfile: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
};

// Async thunks
export const loginUser = createAsyncThunk(
  'user/login',
  async (credentials: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(credentials),
      });

      const data = await response.json();

      if (!response.ok) {
        return rejectWithValue(data.error || 'Login failed');
      }

      return data;
    } catch (error: unknown) {
      return rejectWithValue((error as Error).message || 'Network error');
    }
  }
);

export const signupUser = createAsyncThunk(
  'user/signup',
  async (formData: FormData, { rejectWithValue }) => {
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        return rejectWithValue(data.error || 'Signup failed');
      }

      return data;
    } catch (error: unknown) {
      return rejectWithValue((error as Error).message || 'Network error');
    }
  }
);

export const logoutUser = createAsyncThunk(
  'user/logout',
  async (_, { rejectWithValue }) => {
    try {
      // Clear local storage
      localStorage.removeItem('user');
      localStorage.removeItem('tenantProfile');
      localStorage.removeItem('landlordProfile');
      
      return null;
    } catch (error: unknown) {
      return rejectWithValue((error as Error).message || 'Logout failed');
    }
  }
);

// User slice
const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
      state.error = null;
    },
    setTenantProfile: (state, action: PayloadAction<TenantProfile>) => {
      state.tenantProfile = action.payload;
    },
    setLandlordProfile: (state, action: PayloadAction<LandlordProfile>) => {
      state.landlordProfile = action.payload;
    },
    clearUser: (state) => {
      state.user = null;
      state.tenantProfile = null;
      state.landlordProfile = null;
      state.isAuthenticated = false;
      state.error = null;
    },
    setError: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
      state.isLoading = false;
    },
    clearError: (state) => {
      state.error = null;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    initializeFromStorage: (state, action: PayloadAction<UserState>) => {
      state.user = action.payload.user;
      state.tenantProfile = action.payload.tenantProfile;
      state.landlordProfile = action.payload.landlordProfile;
      state.isAuthenticated = action.payload.isAuthenticated;
      state.isLoading = action.payload.isLoading;
      state.error = action.payload.error;
    },
  },
  extraReducers: (builder) => {
    // Login
    builder
      .addCase(loginUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.tenantProfile = action.payload.tenantProfile || null;
        state.landlordProfile = action.payload.landlordProfile || null;
        state.isAuthenticated = true;
        state.error = null;
        
        // Store in localStorage for persistence
        localStorage.setItem('user', JSON.stringify(action.payload.user));
        if (action.payload.tenantProfile) {
          localStorage.setItem('tenantProfile', JSON.stringify(action.payload.tenantProfile));
        }
        if (action.payload.landlordProfile) {
          localStorage.setItem('landlordProfile', JSON.stringify(action.payload.landlordProfile));
        }
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.isAuthenticated = false;
      });

    // Signup
    builder
      .addCase(signupUser.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(signupUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.tenantProfile = action.payload.tenantProfile || null;
        state.landlordProfile = action.payload.landlordProfile || null;
        state.isAuthenticated = true;
        state.error = null;
        
        // Store in localStorage for persistence
        localStorage.setItem('user', JSON.stringify(action.payload.user));
        if (action.payload.tenantProfile) {
          localStorage.setItem('tenantProfile', JSON.stringify(action.payload.tenantProfile));
        }
        if (action.payload.landlordProfile) {
          localStorage.setItem('landlordProfile', JSON.stringify(action.payload.landlordProfile));
        }
      })
      .addCase(signupUser.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.isAuthenticated = false;
      });

    // Logout
    builder
      .addCase(logoutUser.fulfilled, (state) => {
        state.user = null;
        state.tenantProfile = null;
        state.landlordProfile = null;
        state.isAuthenticated = false;
        state.error = null;
      });
  },
});

export const {
  setUser,
  setTenantProfile,
  setLandlordProfile,
  clearUser,
  setError,
  clearError,
  setLoading,
  initializeFromStorage,
} = userSlice.actions;

export default userSlice.reducer;
