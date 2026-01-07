'use client';

import React, { useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';

const TenantDebug = () => {
  const { user, isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    console.log('=== TENANT DEBUG INFO ===');
    console.log('isAuthenticated:', isAuthenticated);
    console.log('isLoading:', isLoading);
    console.log('user:', user);
    
    if (typeof window !== 'undefined') {
      const storedUser = localStorage.getItem('user');
      const storedTenantProfile = localStorage.getItem('tenantProfile');
      const storedLandlordProfile = localStorage.getItem('landlordProfile');
      
      console.log('=== LOCALSTORAGE DATA ===');
      console.log('storedUser:', storedUser ? JSON.parse(storedUser) : null);
      console.log('storedTenantProfile:', storedTenantProfile ? JSON.parse(storedTenantProfile) : null);
      console.log('storedLandlordProfile:', storedLandlordProfile ? JSON.parse(storedLandlordProfile) : null);
      
      console.log('=== ALL LOCALSTORAGE KEYS ===');
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          console.log(`${key}:`, localStorage.getItem(key));
        }
      }
    }
  }, [user, isAuthenticated, isLoading]);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Tenant Debug Page</h1>
      
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Authentication Status</h2>
        <div className="space-y-2">
          <p><strong>isAuthenticated:</strong> {isAuthenticated ? 'true' : 'false'}</p>
          <p><strong>isLoading:</strong> {isLoading ? 'true' : 'false'}</p>
          <p><strong>user:</strong> {user ? JSON.stringify(user, null, 2) : 'null'}</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow mt-4">
        <h2 className="text-lg font-semibold mb-4">LocalStorage Data</h2>
        <div className="space-y-2">
          <p><strong>user:</strong> {typeof window !== 'undefined' ? localStorage.getItem('user') || 'null' : 'N/A'}</p>
          <p><strong>tenantProfile:</strong> {typeof window !== 'undefined' ? localStorage.getItem('tenantProfile') || 'null' : 'N/A'}</p>
          <p><strong>landlordProfile:</strong> {typeof window !== 'undefined' ? localStorage.getItem('landlordProfile') || 'null' : 'N/A'}</p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow mt-4">
        <h2 className="text-lg font-semibold mb-4">Actions</h2>
        <div className="space-x-4">
          <button 
            onClick={() => {
              localStorage.clear();
              window.location.reload();
            }}
            className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
          >
            Clear LocalStorage & Reload
          </button>
          <button 
            onClick={() => window.location.href = '/login'}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
          >
            Go to Login
          </button>
          <button 
            onClick={async () => {
              try {
                const response = await fetch('/api/debug/tenant-login', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    email: 'tenant@example.com', // Replace with actual tenant email
                    password: 'password123' // Replace with actual password
                  })
                });
                const data = await response.json();
                console.log('Debug login response:', data);
                alert('Check console for debug login response');
              } catch (error) {
                console.error('Debug login error:', error);
                alert('Debug login failed - check console');
              }
            }}
            className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600"
          >
            Test Tenant Login
          </button>
        </div>
      </div>
    </div>
  );
};

export default TenantDebug;
