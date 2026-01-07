/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { 
  ArrowLeft, 
  Calendar,
  Home,
  FileText,
  DollarSign,
  Percent,
  Clock,
  User
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Flat {
  id: string;
  number: string;
  bhk: number;
  status: 'vacant' | 'occupied' | 'maintenance';
  floor?: number;
  rent_amount?: number;
  flat_type: 'furnished' | 'semi-furnished' | 'unfurnished';
  furniture?: string[];
  utilities?: string[];
  advance_amount?: number;
  apartment_id: string;
  current_tenant_id?: string;
  number_of_tenants?: number;
  media_urls?: string[];
  created_at: string;
  updated_at: string;
  flat_requested_by?: string;
  request_status?: string;
  request_date?: string;
  current_tenant?: {
    id: string;
    full_name: string;
    email: string;
    phone_number: string;
  };
  requesting_tenant?: {
    id: string;
    full_name: string;
    email: string;
    phone_number: string;
    whatsapp_number?: string;
  };
  apartment?: {
    id: string;
    name: string;
    full_address: string;
  };
  tenant_contracts?: {
    id: string;
    contract_start_date: string;
    contract_end_date: string;
    rent_amount?: number;
    advance_received?: number;
    security_deposit?: number;
    rent_increment_percentage?: number;
    last_rent_increment_date?: string;
    status: 'active' | 'expired' | 'terminated';
    created_at: string;
    updated_at: string;
  }[];
}

const FlatDetails = () => {
  const router = useRouter();
  const params = useParams();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [flat, setFlat] = useState<Flat | null>(null);
  const [loading, setLoading] = useState(true);
  const [apartmentId, setApartmentId] = useState<string>('');
  const [flatId, setFlatId] = useState<string>('');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [assigning, setAssigning] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [availableTenants, setAvailableTenants] = useState<Array<{ id: string; full_name: string }>>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');
  const [processingRequest, setProcessingRequest] = useState(false);

  useEffect(() => {
    if (params?.apartmentId && params?.flatId) {
      setApartmentId(params.apartmentId as string);
      setFlatId(params.flatId as string);
    }
  }, [params]);

  const fetchFlatDetails = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/flats/${flatId}`);
      const data = await response.json();
      
      if (response.ok) {
        console.log('Flat data received:', data.flat);
        console.log('Contract data:', data.flat?.tenant_contracts);
        setFlat(data.flat);
      } else {
        toast.error(data.error || 'Failed to fetch flat details');
        router.push(`/landlord/properties/${apartmentId}`);
      }
    } catch (error) {
      console.error('Error fetching flat details:', error);
      toast.error('An error occurred while fetching flat details');
      router.push(`/landlord/properties/${apartmentId}`);
    } finally {
      setLoading(false);
    }
  }, [flatId, apartmentId, router]);

  const fetchAvailableTenants = useCallback(async () => {
    if (!user || !apartmentId) return;
    try {
      const res = await fetch(`/api/tenants/available?user_id=${user.id}&user_type=${user.user_type}&apartment_id=${apartmentId}`);
      const data = await res.json();
      if (res.ok) {
        setAvailableTenants((data.tenants || []).map((t: { id: string; full_name: string }) => ({ id: t.id, full_name: t.full_name })));
      }
    } catch (e) {
      // non-fatal
    }
  }, [user, apartmentId]);

  useEffect(() => {
    // Check authentication
    if (!isLoading && (!isAuthenticated || !user)) {
      toast.error('Please login to access this page');
      router.push('/login');
      return;
    }

    if (!isLoading && user && user.user_type !== 'landlord' && user.user_type !== 'admin') {
      toast.error('Only landlords can access this page');
      router.push('/dashboard');
      return;
    }

    if (isAuthenticated && user && flatId) {
      fetchFlatDetails();
      fetchAvailableTenants();
    }
  }, [isAuthenticated, user, isLoading, flatId, router, fetchFlatDetails, fetchAvailableTenants]);

  const removeTenant = async () => {
    if (!flat || !user) return;
    try {
      setRemoving(true);
      const form = new FormData();
      form.append('number', String(flat.number || ''));
      form.append('bhk', String(flat.bhk || 1));
      form.append('floor', String(flat.floor || ''));
      form.append('rent_amount', String(flat.rent_amount || 0));
      form.append('advance_amount', String(flat.advance_amount || 0));
      form.append('flat_type', flat.flat_type);
      form.append('furniture_list', String((flat.furniture || []).length > 0));
      form.append('number_of_tenants', String(flat.number_of_tenants || 1));
      // unset tenant
      // do NOT append current_tenant_id -> API will set vacant when no tenant id provided
      form.append('user_id', user.id);
      form.append('user_type', user.user_type);
      const res = await fetch(`/api/flats/${flatId}?user_id=${user.id}&user_type=${user.user_type}`, { method: 'PUT', body: form });
      const data = await res.json();
      if (res.ok) {
        toast.success('Tenant removed from flat');
        fetchFlatDetails();
        fetchAvailableTenants();
      } else {
        toast.error(data.error || 'Failed to remove tenant');
      }
    } catch (e) {
      toast.error('Failed to remove tenant');
    } finally {
      setRemoving(false);
    }
  };

  const assignTenant = async () => {
    if (!flat || !user || !selectedTenantId) return;
    try {
      setAssigning(true);
      const form = new FormData();
      form.append('number', String(flat.number || ''));
      form.append('bhk', String(flat.bhk || 1));
      form.append('floor', String(flat.floor || ''));
      form.append('rent_amount', String(flat.rent_amount || 0));
      form.append('advance_amount', String(flat.advance_amount || 0));
      form.append('flat_type', flat.flat_type);
      form.append('furniture_list', String((flat.furniture || []).length > 0));
      form.append('number_of_tenants', String(flat.number_of_tenants || 1));
      form.append('current_tenant_id', selectedTenantId);
      form.append('user_id', user.id);
      form.append('user_type', user.user_type);
      const res = await fetch(`/api/flats/${flatId}?user_id=${user.id}&user_type=${user.user_type}`, { method: 'PUT', body: form });
      const data = await res.json();
      if (res.ok) {
        toast.success('Tenant assigned to flat');
        fetchFlatDetails();
      } else {
        toast.error(data.error || 'Failed to assign tenant');
      }
    } catch (e) {
      toast.error('Failed to assign tenant');
    } finally {
      setAssigning(false);
    }
  };

  const handleApproveRequest = async () => {
    if (!flat || !user) return;
    try {
      setProcessingRequest(true);
      const response = await fetch(`/api/flats/${flatId}/request`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          user_id: user.id,
          user_type: user.user_type
        })
      });

      const data = await response.json();
      if (response.ok) {
        toast.success('Flat request approved and tenant assigned');
        fetchFlatDetails();
        // Refresh notification count in header by triggering a refresh
        window.dispatchEvent(new Event('flat-request-updated'));
      } else {
        toast.error(data.error || 'Failed to approve request');
      }
    } catch (error) {
      console.error('Error approving request:', error);
      toast.error('Failed to approve request');
    } finally {
      setProcessingRequest(false);
    }
  };

  const handleRejectRequest = async () => {
    if (!flat || !user) return;
    try {
      setProcessingRequest(true);
      const response = await fetch(`/api/flats/${flatId}/request`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reject',
          user_id: user.id,
          user_type: user.user_type
        })
      });

      const data = await response.json();
      if (response.ok) {
        toast.success('Flat request rejected');
        fetchFlatDetails();
        // Refresh notification count in header
        window.dispatchEvent(new Event('flat-request-updated'));
      } else {
        toast.error(data.error || 'Failed to reject request');
      }
    } catch (error) {
      console.error('Error rejecting request:', error);
      toast.error('Failed to reject request');
    } finally {
      setProcessingRequest(false);
    }
  };

  const getContractStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'expired':
        return 'bg-red-100 text-red-800';
      case 'terminated':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getActiveContract = () => {
    if (!flat?.tenant_contracts || flat.tenant_contracts.length === 0) {
      console.log('No tenant contracts found');
      return null;
    }
    const activeContract = flat.tenant_contracts.find(contract => contract.status === 'active') || null;
    console.log('Active contract found:', activeContract);
    return activeContract;
  };





  if (isLoading || loading) {
    return (
      <LandlordDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </LandlordDashboardLayout>
    );
  }

  if (!isAuthenticated || !user || (user.user_type !== 'landlord' && user.user_type !== 'admin')) {
    return (
      <LandlordDashboardLayout>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-red-600 mb-2">Access Denied</h3>
          <p className="text-gray-600">Only landlords can access this page.</p>
        </div>
      </LandlordDashboardLayout>
    );
  }

  if (!flat) {
    return (
      <LandlordDashboardLayout>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-red-600 mb-2">Flat Not Found</h3>
          <p className="text-gray-600">The flat you&apos;re looking for doesn&apos;t exist.</p>
        </div>
      </LandlordDashboardLayout>
    );
  }

  const images = flat.media_urls || [];

  return (
    <LandlordDashboardLayout>
      {/* Header Section */}
      <div className="mb-8">
        <button
          onClick={() => router.push(`/landlord/properties/${apartmentId}`)}
          className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back</span>
        </button>
      </div>

      {/* Main Content - Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column - Images */}
        <div>
          {/* Main Image - Further Reduced Size (85%) */}
          <div className="mb-4">
            <div className="aspect-[3/2] bg-gray-100 rounded-xl overflow-hidden w-[85%]">
              {images.length > 0 ? (
                <img
                  src={images[currentImageIndex]}
                  alt={`Flat ${flat.number} - Main view`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-100 to-blue-100">
                  <Home className="w-20 h-20 text-purple-600" />
                </div>
              )}
            </div>
          </div>

          {/* Image Carousel - Horizontal Scroll with Larger Sub-images */}
          {images.length > 1 && (
            <div className="flex space-x-3 overflow-x-auto pb-2">
              {images.map((image, index) => (
                <div
                  key={index}
                  className={`flex-shrink-0 w-52 h-37 bg-gray-100 rounded-lg overflow-hidden cursor-pointer transition-all ${
                    currentImageIndex === index ? 'ring-2 ring-purple-500' : 'hover:ring-2 hover:ring-gray-300'
                  }`}
                  onClick={() => setCurrentImageIndex(index)}
                >
                  <img
                    src={image}
                    alt={`Thumbnail ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column - Details */}
        <div className="space-y-6">
          {/* Apartment Name and Address */}
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              {flat.apartment?.name || 'Apartment Name'}
            </h1>
            <p className="text-gray-600">
              {flat.apartment?.full_address || 'Address not available'}
            </p>
          </div>

          {/* Two Column Section - Property Information & Furniture */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Property Information Column */}
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Property Information</h2>
              <div className="space-y-3">
                <div className="flex">
                  <span className="text-gray-600">Number of Bedrooms:</span>
                  <span className="font-medium text-gray-900 ml-1">{flat.bhk}</span>
                </div>
                <div className="flex">
                  <span className="text-gray-600">Flat Number:</span>
                  <span className="font-medium text-gray-900 ml-1">{flat.number}</span>
                </div>
                <div className="flex">
                  <span className="text-gray-600">Status:</span>
                  <span className={`font-medium ml-1 ${flat.status === 'occupied' ? 'text-green-600' : 'text-blue-600'}`}>
                    {flat.status.charAt(0).toUpperCase() + flat.status.slice(1)}
                  </span>
                </div>
                {flat.rent_amount && (
                  <div className="flex">
                    <span className="text-gray-600">Monthly Rent:</span>
                    <span className="font-medium text-gray-900 ml-1">₹{flat.rent_amount.toLocaleString()}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Furniture Column */}
            {flat.furniture && flat.furniture.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Furniture</h2>
                <div className="space-y-3">
                  {flat.furniture.map((item, index) => (
                    <div key={index} className="flex">
                      <span className="text-gray-600">{item}:</span>
                      <span className="font-medium text-gray-900 ml-1">1</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pending Request Section */}
          {flat.request_status === 'pending' && flat.requesting_tenant && !flat.current_tenant_id && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                <Clock className="w-5 h-5 mr-2 text-yellow-600" />
                Pending Flat Request
              </h2>
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex">
                    <span className="text-gray-600">Requested By:</span>
                    <span className="font-medium text-gray-900 ml-1">{flat.requesting_tenant.full_name}</span>
                  </div>
                  <div className="flex">
                    <span className="text-gray-600">Email:</span>
                    <span className="font-medium text-gray-900 ml-1">{flat.requesting_tenant.email}</span>
                  </div>
                  <div className="flex">
                    <span className="text-gray-600">Phone:</span>
                    <span className="font-medium text-gray-900 ml-1">{flat.requesting_tenant.phone_number}</span>
                  </div>
                  {flat.request_date && (
                    <div className="flex">
                      <span className="text-gray-600">Request Date:</span>
                      <span className="font-medium text-gray-900 ml-1">{formatDate(flat.request_date)}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center space-x-3 pt-3">
                  <button
                    onClick={handleApproveRequest}
                    disabled={processingRequest}
                    className="inline-flex items-center h-10 px-4 rounded-md bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    {processingRequest ? 'Processing...' : 'Approve & Assign'}
                  </button>
                  <button
                    onClick={handleRejectRequest}
                    disabled={processingRequest}
                    className="inline-flex items-center h-10 px-4 rounded-md bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    {processingRequest ? 'Processing...' : 'Reject'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tenant Information Row */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Tenant</h2>
            {flat.current_tenant_id && flat.current_tenant ? (
              <div className="space-y-3">
                <div className="flex">
                  <span className="text-gray-600">Tenant Name:</span>
                  <span className="font-medium text-gray-900 ml-1">{flat.current_tenant.full_name}</span>
                </div>
                <div className="flex">
                  <span className="text-gray-600">Number of Tenants:</span>
                  <span className="font-medium text-gray-900 ml-1">{flat.number_of_tenants || 1}</span>
                </div>
                <div className="pt-3">
                  <button
                    onClick={removeTenant}
                    disabled={removing}
                    className="inline-flex items-center h-10 px-4 rounded-md bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    {removing ? 'Removing...' : 'Remove Tenant'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-center py-2">
                  <User className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600">No tenant assigned to this flat</p>
                </div>
                <div className="flex items-center space-x-3">
                  <select
                    value={selectedTenantId}
                    onChange={(e) => setSelectedTenantId(e.target.value)}
                    className="w-full h-10 px-4 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  >
                    <option value="">Select tenant to assign</option>
                    {availableTenants.map(t => (
                      <option key={t.id} value={t.id}>{t.full_name}</option>
                    ))}
                  </select>
                  <button
                    onClick={assignTenant}
                    disabled={!selectedTenantId || assigning}
                    className="inline-flex items-center h-10 px-4 rounded-md bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white text-sm font-medium whitespace-nowrap transition-colors cursor-pointer"
                  >
                    {assigning ? 'Assigning...' : 'Assign Tenant'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Contract Information Section */}
          {flat.current_tenant_id && (
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                <FileText className="w-5 h-5 mr-2 text-purple-600" />
                Contract Details
              </h2>
              {(() => {
                const activeContract = getActiveContract();
                if (activeContract) {
                  return (
                    <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
                      {/* Contract Status */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-600">Contract Status</span>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getContractStatusColor(activeContract.status)}`}>
                          {activeContract.status.charAt(0).toUpperCase() + activeContract.status.slice(1)}
                        </span>
                      </div>

                      {/* Contract Dates */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center space-x-3">
                          <Calendar className="w-4 h-4 text-gray-400" />
                          <div>
                            <span className="text-sm text-gray-600">Start Date</span>
                            <p className="font-medium text-gray-900">{formatDate(activeContract.contract_start_date)}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          <Calendar className="w-4 h-4 text-gray-400" />
                          <div>
                            <span className="text-sm text-gray-600">End Date</span>
                            <p className="font-medium text-gray-900">{formatDate(activeContract.contract_end_date)}</p>
                          </div>
                        </div>
                      </div>

                      {/* Financial Details */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="flex items-center space-x-3">
                          <DollarSign className="w-4 h-4 text-gray-400" />
                          <div>
                            <span className="text-sm text-gray-600">Monthly Rent</span>
                            <p className="font-medium text-gray-900">₹{(activeContract.rent_amount || 0).toLocaleString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          <DollarSign className="w-4 h-4 text-gray-400" />
                          <div>
                            <span className="text-sm text-gray-600">Security Deposit</span>
                            <p className="font-medium text-gray-900">₹{(activeContract.security_deposit || 0).toLocaleString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          <DollarSign className="w-4 h-4 text-gray-400" />
                          <div>
                            <span className="text-sm text-gray-600">Advance Received</span>
                            <p className="font-medium text-gray-900">₹{(activeContract.advance_received || 0).toLocaleString()}</p>
                          </div>
                        </div>
                      </div>

                      {/* Rent Increment Details */}
                      {(activeContract.rent_increment_percentage || 0) > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="flex items-center space-x-3">
                            <Percent className="w-4 h-4 text-gray-400" />
                            <div>
                              <span className="text-sm text-gray-600">Rent Increment</span>
                              <p className="font-medium text-gray-900">{activeContract.rent_increment_percentage || 0}%</p>
                            </div>
                          </div>
                          {activeContract.last_rent_increment_date && (
                            <div className="flex items-center space-x-3">
                              <Clock className="w-4 h-4 text-gray-400" />
                              <div>
                                <span className="text-sm text-gray-600">Last Increment</span>
                                <p className="font-medium text-gray-900">{formatDate(activeContract.last_rent_increment_date)}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Contract Actions */}
                      <div className="pt-4 border-t border-gray-200">
                        <button
                          onClick={() => router.push(`/landlord/tenants/${flat.current_tenant_id}`)}
                          className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center space-x-2"
                        >
                          <FileText className="w-4 h-4" />
                          <span>View Full Contract</span>
                        </button>
                      </div>
                    </div>
                  );
                } else {
                  return (
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 text-center">
                      <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No Active Contract</h3>
                      <p className="text-gray-600 mb-4">This tenant doesn&apos;t have an active contract yet.</p>
                      <button
                        onClick={() => router.push(`/landlord/tenants/${flat.current_tenant_id}`)}
                        className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                      >
                        Create Contract
                      </button>
                    </div>
                  );
                }
              })()}
            </div>
          )}
        </div>
      </div>
    </LandlordDashboardLayout>
  );
};

export default FlatDetails;
