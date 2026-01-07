import { useEffect } from 'react';
import { useAppSelector, useAppDispatch, RootState } from '@/lib/store';
import { initializeFromStorage } from '@/lib/slices/userSlice';

export const useAuth = () => {
  const dispatch = useAppDispatch();
  const { user, tenantProfile, landlordProfile, isAuthenticated, isLoading } = useAppSelector((state: RootState) => state.user);

  useEffect(() => {
    // Check if we have user data in localStorage but not in Redux state
    if (typeof window !== 'undefined' && !isAuthenticated && !isLoading) {
      const storedUser = localStorage.getItem('user');
      const storedTenantProfile = localStorage.getItem('tenantProfile');
      const storedLandlordProfile = localStorage.getItem('landlordProfile');
      
      console.log('useAuth - localStorage check:', {
        storedUser: storedUser ? 'exists' : 'null',
        storedTenantProfile: storedTenantProfile ? 'exists' : 'null',
        storedLandlordProfile: storedLandlordProfile ? 'exists' : 'null',
        isAuthenticated,
        isLoading
      });
      
      if (storedUser) {
        try {
          const userData = JSON.parse(storedUser);
          const tenantProfile = storedTenantProfile ? JSON.parse(storedTenantProfile) : null;
          const landlordProfile = storedLandlordProfile ? JSON.parse(storedLandlordProfile) : null;
          
          console.log('useAuth - Parsed data:', { userData, tenantProfile, landlordProfile });
          
          // Initialize Redux state with localStorage data
          dispatch(initializeFromStorage({
            user: userData,
            tenantProfile,
            landlordProfile,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          }));
        } catch (error) {
          console.error('Error parsing stored user data:', error);
          // Clear corrupted data
          localStorage.removeItem('user');
          localStorage.removeItem('tenantProfile');
          localStorage.removeItem('landlordProfile');
        }
      }
    }
  }, [dispatch, isAuthenticated, isLoading]);

  return { user, tenantProfile, landlordProfile, isAuthenticated, isLoading };
};
