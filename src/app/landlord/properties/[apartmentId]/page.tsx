/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import DeleteConfirmationModal from '@/components/modals/DeleteConfirmationModal';
import { 
  ArrowLeft, 
  Plus, 
  Building2, 
  MapPin, 
  Users, 
  Shield, 
  FileText, 
  Home,
  User,
  Bed,
  Sofa,
  Edit,
  Trash2
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Apartment {
  id: string;
  name: string;
  full_address: string;
  map_link?: string;
  area_sqft?: number;
  category: string;
  main_image_url?: string;
  additional_images?: string[];
  landlord_id: string;
  created_at: string;
  updated_at: string;
  landlord: {
    id: string;
    full_name: string;
    email: string;
    phone_number: string;
  };
  flats: Flat[];
  employees: Employee[];
  utilities: Utility[];
}

interface Flat {
  id: string;
  number: string;
  bhk: number;
  status: 'vacant' | 'occupied' | 'maintenance';
  floor?: number;
  rent_amount?: number;
  flat_type: 'furnished' | 'semi-furnished' | 'unfurnished';
  furniture_list?: boolean;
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
  tenant?: {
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
  };
}

interface Employee {
  id: string;
  employee_id: string;
  full_name: string;
  role: 'watchman' | 'security' | 'maintenance' | 'cleaner' | 'manager';
  status: 'active' | 'inactive';
  phone_number?: string;
  email?: string;
}

interface Utility {
  id: string;
  utility_name: string;
  amount: number;
  status: 'pending' | 'paid' | 'overdue';
  due_date: string;
  responsible_party: 'landlord' | 'tenant';
}

const ApartmentDetails = () => {
  const router = useRouter();
  const params = useParams();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [apartment, setApartment] = useState<Apartment | null>(null);
  const [loading, setLoading] = useState(true);
  const [apartmentId, setApartmentId] = useState<string>('');
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    flatId: string | null;
    flatNumber: string | null;
    isLoading: boolean;
  }>({
    isOpen: false,
    flatId: null,
    flatNumber: null,
    isLoading: false
  });

  useEffect(() => {
    if (params?.apartmentId) {
      setApartmentId(params.apartmentId as string);
    }
  }, [params]);

  const fetchApartmentDetails = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/apartments/${apartmentId}`);
      const data = await response.json();
      
      if (response.ok) {
        setApartment(data.apartment);
      } else {
        toast.error(data.error || 'Failed to fetch apartment details');
        router.push('/landlord/properties');
      }
    } catch (error) {
      console.error('Error fetching apartment details:', error);
      toast.error('An error occurred while fetching apartment details');
      router.push('/landlord/properties');
    } finally {
      setLoading(false);
    }
  }, [apartmentId, router]);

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

    if (isAuthenticated && user && apartmentId) {
      fetchApartmentDetails();
    }
  }, [isAuthenticated, user, isLoading, apartmentId, router, fetchApartmentDetails]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'occupied':
        return 'bg-green-100 text-green-800';
      case 'vacant':
        return 'bg-blue-100 text-blue-800';
      case 'maintenance':
        return 'bg-orange-100 text-orange-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'occupied':
        return <Users className="w-4 h-4" />;
      case 'vacant':
        return <Home className="w-4 h-4" />;
      case 'maintenance':
        return <Shield className="w-4 h-4" />;
      default:
        return <Home className="w-4 h-4" />;
    }
  };

  const getFlatTypeColor = (flatType: string) => {
    switch (flatType) {
      case 'furnished':
        return 'text-green-600';
      case 'semi-furnished':
        return 'text-yellow-600';
      case 'unfurnished':
        return 'text-gray-600';
      default:
        return 'text-gray-600';
    }
  };

  const getWatchman = () => {
    if (!apartment?.employees || apartment.employees.length === 0) return 'Not assigned';
    const watchman = apartment.employees.find(emp => 
      (emp.role === 'watchman' || emp.role === 'security') && emp.status === 'active'
    );
    return watchman ? watchman.full_name : 'Not assigned';
  };

  const getUtilitiesStatus = () => {
    if (!apartment?.utilities) return 'No bills';
    const pendingBills = apartment.utilities.filter(util => util.status === 'pending' || util.status === 'overdue');
    return pendingBills.length === 0 ? 'Paid' : `${pendingBills.length} pending`;
  };

  const handleEditFlat = (flatId: string) => {
    router.push(`/landlord/properties/${apartmentId}/flats/${flatId}/edit`);
  };

  const handleDeleteFlat = (flatId: string, flatNumber: string) => {
    setDeleteModal({
      isOpen: true,
      flatId,
      flatNumber,
      isLoading: false
    });
  };

  const handleCloseDeleteModal = () => {
    setDeleteModal({
      isOpen: false,
      flatId: null,
      flatNumber: null,
      isLoading: false
    });
  };

  const handleConfirmDeleteFlat = async () => {
    if (!user || !deleteModal.flatId) return;

    setDeleteModal(prev => ({ ...prev, isLoading: true }));

    try {
      const response = await fetch(`/api/flats/${deleteModal.flatId}?user_id=${user.id}&user_type=${user.user_type}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Flat deleted successfully');
        // Refresh apartment details
        fetchApartmentDetails();
        handleCloseDeleteModal();
      } else {
        toast.error(data.error || 'Failed to delete flat');
      }
    } catch (error) {
      console.error('Error deleting flat:', error);
      toast.error('An error occurred while deleting the flat');
    } finally {
      setDeleteModal(prev => ({ ...prev, isLoading: false }));
    }
  };

  const getAvailableFlats = () => {
    if (!apartment?.flats) return 0;
    return apartment.flats.filter(flat => flat.status === 'vacant').length;
  };

  const getOccupiedFlats = () => {
    if (!apartment?.flats) return 0;
    return apartment.flats.filter(flat => flat.status === 'occupied').length;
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

  if (!apartment) {
    return (
      <LandlordDashboardLayout>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-red-600 mb-2">Apartment Not Found</h3>
          <p className="text-gray-600">The apartment you&apos;re looking for doesn&apos;t exist.</p>
        </div>
      </LandlordDashboardLayout>
    );
  }

  return (
    <LandlordDashboardLayout>
      {/* Header Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.push('/landlord/properties')}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Back</span>
          </button>
          
          <button
            onClick={() => router.push(`/landlord/properties/${apartmentId}/flats/add`)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
          >
            <Plus className="w-5 h-5" />
            <span>Add Flat</span>
          </button>
        </div>
      </div>

      {/* Apartment Info Card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          {/* Apartment Name */}
          <div className="lg:col-span-2">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{apartment.name}</h1>
            <div className="flex items-center text-gray-600 mb-2">
              <MapPin className="w-4 h-4 mr-2 text-gray-400" />
              <span className="text-sm">{apartment.full_address}</span>
            </div>
          </div>

          {/* Watchman */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Shield className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Watchman</p>
              <p className="text-lg font-semibold text-gray-900">{getWatchman()}</p>
            </div>
          </div>

          {/* Utilities Bill */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
              <FileText className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Utilities Bill</p>
              <p className={`text-lg font-semibold ${getUtilitiesStatus() === 'Paid' ? 'text-green-600' : 'text-orange-600'}`}>
                {getUtilitiesStatus()}
              </p>
            </div>
          </div>

          {/* Available/Occupied */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
              <Building2 className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Available</p>
              <p className="text-lg font-semibold text-green-600">{getAvailableFlats()}</p>
              <p className="text-sm text-gray-500">Occupied: {getOccupiedFlats()}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Flats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {apartment.flats.map((flat) => (
          <div 
            key={flat.id} 
            className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => router.push(`/landlord/properties/${apartmentId}/flats/${flat.id}`)}
          >
            {/* Flat Image */}
            <div className="h-48 relative overflow-hidden">
              {flat.media_urls && flat.media_urls.length > 0 ? (
                <img
                  src={flat.media_urls[0]}
                  alt={`Flat ${flat.number}`}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                    target.nextElementSibling?.classList.remove('hidden');
                  }}
                />
              ) : null}
              <div className={`${flat.media_urls && flat.media_urls.length > 0 ? 'hidden' : ''} absolute inset-0 bg-gradient-to-br from-purple-100 to-blue-100 flex items-center justify-center`}>
                <Home className="w-16 h-16 text-purple-600" />
              </div>
              
              {/* Status Badge */}
              <div className="absolute top-3 right-3">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(flat.status)}`}>
                  {getStatusIcon(flat.status)}
                  <span className="ml-1 capitalize">{flat.status}</span>
                </span>
              </div>
            </div>

            {/* Flat Details */}
            <div className="p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xl font-semibold text-gray-900">Flat {flat.number}</h3>
                <div className="flex items-center space-x-2">
                  <span className={`text-sm font-medium ${getFlatTypeColor(flat.flat_type)}`}>
                    {flat.flat_type.replace('-', ' ')}
                  </span>
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditFlat(flat.id);
                      }}
                      className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                      title="Edit Flat"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteFlat(flat.id, flat.number);
                      }}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                      title="Delete Flat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Flat Info */}
              <div className="space-y-2 mb-4">
                <div className="flex items-center text-gray-600">
                  <Bed className="w-4 h-4 mr-2 text-gray-400" />
                  <span className="text-sm">{flat.bhk} BHK</span>
                  {flat.floor && (
                    <>
                      <span className="mx-2">•</span>
                      <span className="text-sm">Floor {flat.floor}</span>
                    </>
                  )}
                </div>

                {flat.rent_amount && (
                  <div className="flex items-center text-gray-600">
                    <span className="text-sm font-medium">₹{flat.rent_amount.toLocaleString()}/month</span>
                  </div>
                )}

                {flat.furniture_list && (
                  <div className="flex items-center text-gray-600">
                    <Sofa className="w-4 h-4 mr-2 text-gray-400" />
                    <span className="text-sm">Furnished</span>
                  </div>
                )}

                {flat.utilities && flat.utilities.length > 0 && (
                  <div className="flex items-center text-gray-600">
                    <span className="text-sm">Utilities: {flat.utilities.join(', ')}</span>
                  </div>
                )}
              </div>

              {/* Tenant Info */}
              {flat.current_tenant_id && flat.tenant ? (
                <div className="border-t border-gray-200 pt-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                      <User className="w-4 h-4 text-green-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{flat.tenant.full_name}</p>
                      <p className="text-xs text-gray-500">{flat.tenant.phone_number}</p>
                    </div>
                  </div>
                </div>
              ) : flat.request_status === 'pending' && flat.requesting_tenant ? (
                <div className="border-t border-gray-200 pt-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-yellow-800 bg-yellow-100 px-2 py-1 rounded">Pending Request</span>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                        <User className="w-4 h-4 text-yellow-600" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900">{flat.requesting_tenant.full_name}</p>
                        <p className="text-xs text-gray-500">Requested</p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="border-t border-gray-200 pt-4">
                  <p className="text-sm text-gray-500 text-center">No tenant assigned</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {apartment.flats.length === 0 && (
        <div className="text-center py-12">
          <Building2 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No flats found</h3>
          <p className="text-gray-600 mb-6">Get started by adding your first flat to this apartment</p>
          <button 
            onClick={() => router.push(`/landlord/properties/${apartmentId}/flats/add`)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2 mx-auto"
          >
            <Plus className="w-5 h-5" />
            <span>Add Flat</span>
          </button>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={deleteModal.isOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmDeleteFlat}
        title="Delete Confirmation"
        message="Are you sure you want to delete the flat {itemName}?"
        itemName={deleteModal.flatNumber || ''}
        isLoading={deleteModal.isLoading}
      />
    </LandlordDashboardLayout>
  );
};

export default ApartmentDetails;
