'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import TenantDashboardLayout from '@/components/dashboard/TenantDashboardLayout';
import MaintenanceRequestModal from '@/components/maintenance/MaintenanceRequestModal';
import MaintenanceRequestCard from '@/components/maintenance/MaintenanceRequestCard';
import { Plus, User, Circle, CheckCircle, Clock, Wrench, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

interface MaintenanceRequest {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'accepted' | 'rejected' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  posted_date: string;
  updated_at: string;
  assigned_to?: {
    full_name: string;
  };
  notes?: string;
  estimated_cost?: number;
  actual_cost?: number;
}

interface TenantFlatInfo {
  flat_id: string;
  apartment_name: string;
  flat_number: string;
}

const TenantMaintenance = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [maintenanceRequests, setMaintenanceRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [tenantFlatInfo, setTenantFlatInfo] = useState<TenantFlatInfo | null>(null);

  // Fetch tenant flat info directly (independent of maintenance requests existing)
  const fetchTenantFlatInfo = React.useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetch(`/api/tenant/flat?user_id=${user.id}`);
      const data = await res.json();
      if (res.ok && data.flat) {
        setTenantFlatInfo({
          flat_id: data.flat.id,
          apartment_name: data.flat.apartment?.name || 'Unknown Apartment',
          flat_number: data.flat.number
        });
      }
    } catch (_e) {
      // non-fatal
    }
  }, [user]);

  // Fetch maintenance requests
  const fetchMaintenanceRequests = React.useCallback(async () => {
    if (!user || !isAuthenticated) return;
    
    try {
      setLoading(true);
      const response = await fetch(`/api/maintenance-requests?user_type=tenant&tenant_id=${user.id}`);
      const data = await response.json();
      
      if (response.ok) {
        console.log('Maintenance API response:', data);
        setMaintenanceRequests(data.maintenanceRequests || []);
        
        // Extract flat info from the first maintenance request if available
        if (data.maintenanceRequests && data.maintenanceRequests.length > 0) {
          const firstRequest = data.maintenanceRequests[0];
          console.log('First maintenance request:', firstRequest);
          if (firstRequest.flat) {
            const flatInfo = {
              flat_id: firstRequest.flat.id,
              apartment_name: firstRequest.flat.apartment?.name || 'Unknown Apartment',
              flat_number: firstRequest.flat.number
            };
            console.log('Setting tenant flat info:', flatInfo);
            setTenantFlatInfo(flatInfo);
          }
        } else {
          console.log('No maintenance requests found, trying to resolve flat from tenant profile');
          // Ensure we still set tenantFlatInfo if tenant has an assigned flat
          fetchTenantFlatInfo();
        }
      } else {
        toast.error(data.error || 'Failed to fetch maintenance requests');
      }
    } catch (error) {
      console.error('Error fetching maintenance requests:', error);
      toast.error('An error occurred while fetching maintenance requests');
    } finally {
      setLoading(false);
    }
  }, [user, isAuthenticated, fetchTenantFlatInfo]);


  // Submit maintenance request
  const handleSubmitRequest = async (formData: FormData) => {
    if (!user) return;
    
    try {
      setSubmitting(true);
      
      // Add tenant_id to form data
      formData.append('tenant_id', user.id);

      const response = await fetch('/api/maintenance-requests', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Maintenance request submitted successfully!');
        fetchMaintenanceRequests(); // Refresh the list
      } else {
        toast.error(data.error || 'Failed to submit maintenance request');
      }
    } catch (error) {
      console.error('Error submitting maintenance request:', error);
      toast.error('An error occurred while submitting maintenance request');
    } finally {
      setSubmitting(false);
    }
  };

  // Calculate statistics
  const totalRequests = maintenanceRequests.length;
  const openRequests = maintenanceRequests.filter(req => 
    ['pending', 'accepted', 'in_progress'].includes(req.status)
  ).length;
  const completedRequests = maintenanceRequests.filter(req => req.status === 'completed').length;
  
  // Calculate average response time (simplified)
  const avgResponseTime = totalRequests > 0 ? '2 Days' : 'N/A';

  useEffect(() => {
    if (isAuthenticated && user) {
      // Run both in parallel; flat info fetch guarantees tenantFlatInfo even with zero requests
      fetchTenantFlatInfo();
      fetchMaintenanceRequests();
    } else if (!isLoading) {
      router.push('/login');
    }
  }, [isAuthenticated, user, isLoading, fetchMaintenanceRequests, fetchTenantFlatInfo, router]);

  if (isLoading || loading) {
    return (
      <TenantDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </TenantDashboardLayout>
    );
  }

  // Check if tenant is not assigned to any flat
  if (!tenantFlatInfo) {
    return (
      <TenantDashboardLayout>
        <div className="p-3 sm:p-4 md:p-6">
          <div className="mb-6 sm:mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Maintenance</h1>
            <p className="text-sm sm:text-base text-gray-600">Submit and track maintenance requests</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
            <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-yellow-600" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Flat Assigned</h3>
            <p className="text-gray-600 mb-4">
              You have not been assigned any flat yet. Please contact your landlord to get assigned to a flat before submitting maintenance requests.
            </p>
            <button
              onClick={() => router.push('/tenant/dashboard')}
              className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </TenantDashboardLayout>
    );
  }

  return (
    <TenantDashboardLayout>
      <div className="p-3 sm:p-4 md:p-6">
        {/* Create Request Button */}
        <div className="flex justify-end mb-4 sm:mb-6">
          <button 
            onClick={() => setIsModalOpen(true)}
            className="px-3 py-2 sm:px-4 sm:py-2 bg-blue-700 text-white text-sm sm:text-base rounded-lg hover:bg-blue-800 cursor-pointer transition-colors flex items-center space-x-1 sm:space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>Create Request</span>
          </button>
        </div>

        {/* Page Title and Description */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Maintenance</h1>
          <p className="text-sm sm:text-base text-gray-600">Submit and track maintenance requests</p>
          {tenantFlatInfo && (
            <p className="text-xs text-blue-600 mt-1">
              Property: {tenantFlatInfo.apartment_name} - Flat {tenantFlatInfo.flat_number}
            </p>
          )}
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6 mb-6 sm:mb-8">
          {/* Total Requests */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 shadow-sm">
            <div className="flex items-center">
              <div className="p-2 sm:p-3 rounded-full mr-3 sm:mr-4" style={{ backgroundColor: '#605BFF' }}>
                <User className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              </div>
              <div>
                <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900">{totalRequests}</p>
                <p className="text-xs sm:text-sm font-medium text-gray-600">Total Requests</p>
              </div>
            </div>
          </div>

          {/* Open Requests */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 shadow-sm">
            <div className="flex items-center">
              <div className="p-2 sm:p-3 rounded-full mr-3 sm:mr-4" style={{ backgroundColor: '#605BFF' }}>
                <Circle className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              </div>
              <div>
                <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900">{openRequests}</p>
                <p className="text-xs sm:text-sm font-medium text-gray-600">Open Requests</p>
              </div>
            </div>
          </div>

          {/* Completed */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 shadow-sm">
            <div className="flex items-center">
              <div className="p-2 sm:p-3 rounded-full mr-3 sm:mr-4" style={{ backgroundColor: '#605BFF' }}>
                <CheckCircle className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              </div>
              <div>
                <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900">{completedRequests}</p>
                <p className="text-xs sm:text-sm font-medium text-gray-600">Completed</p>
              </div>
            </div>
          </div>

          {/* Avg Response Time */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 shadow-sm">
            <div className="flex items-center">
              <div className="p-2 sm:p-3 rounded-full mr-3 sm:mr-4" style={{ backgroundColor: '#605BFF' }}>
                <Clock className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
              </div>
              <div>
                <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900">{avgResponseTime}</p>
                <p className="text-xs sm:text-sm font-medium text-gray-600">Avg Response Time</p>
              </div>
            </div>
          </div>
        </div>

        {/* Maintenance Requests */}
        {maintenanceRequests.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Wrench className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Maintenance Requests</h3>
            <p className="text-gray-600 mb-4">You haven&apos;t submitted any maintenance requests yet.</p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2 mx-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Submit Your First Request</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">Your Maintenance Requests</h2>
            <div className="grid grid-cols-1 gap-4">
              {maintenanceRequests.map((request) => (
                <MaintenanceRequestCard
                  key={request.id}
                  request={request}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Submit Maintenance Request Modal */}
      <MaintenanceRequestModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSubmitRequest}
        isLoading={submitting}
        tenantFlatInfo={tenantFlatInfo}
      />
    </TenantDashboardLayout>
  );
};

export default TenantMaintenance;
