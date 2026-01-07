/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import DeleteConfirmationModal from '@/components/modals/DeleteConfirmationModal';
import toast from 'react-hot-toast';
import { 
  Building2, 
  Plus, 
  Search, 
  Users, 
  CreditCard, 
  Coins,
  MapPin,
  Eye,
  Edit,
  Trash2,
  TrendingUp
} from 'lucide-react';

interface Property {
  id: string;
  name: string;
  full_address: string;
  main_image_url: string;
  category: string;
  flats: Array<{
    id: string;
    status: string;
    rent_amount: number;
    flat_requested_by?: string;
    request_status?: string;
    request_date?: string;
  }>;
  landlord: {
    id: string;
    full_name: string;
    email: string;
  };
}

interface PropertyStats {
  totalProperties: number;
  occupiedUnits: number;
  rentCollected: number;
  pendingRequests: number;
}

const LandlordProperties = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [stats, setStats] = useState<PropertyStats>({
    totalProperties: 0,
    occupiedUnits: 0,
    rentCollected: 0,
    pendingRequests: 0
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    apartmentId: string | null;
    apartmentName: string | null;
    isLoading: boolean;
  }>({
    isOpen: false,
    apartmentId: null,
    apartmentName: null,
    isLoading: false
  });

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

    if (isAuthenticated && user) {
      fetchProperties();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user, isLoading, router]);

  const fetchProperties = async () => {
    try {
      setLoading(true);
      // Filter apartments by the logged-in landlord's ID
      const response = await fetch(`/api/apartments?landlord_id=${user?.id}`);
      const data = await response.json();
      
      if (data.apartments) {
        setProperties(data.apartments);
        
        // Calculate stats
        const totalProperties = data.apartments.length;
        let occupiedUnits = 0;
        let totalRent = 0;
        
        data.apartments.forEach((property: Property) => {
          property.flats.forEach((flat) => {
            if (flat.status === 'occupied') {
              occupiedUnits++;
              totalRent += flat.rent_amount || 0;
            }
          });
        });

        setStats({
          totalProperties,
          occupiedUnits,
          rentCollected: totalRent,
          pendingRequests: 5 // Placeholder - would come from maintenance API
        });
      }
    } catch (error) {
      console.error('Error fetching properties:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProperties = properties.filter(property =>
    property.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    property.full_address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getOccupancyStatus = (property: Property) => {
    const totalUnits = property.flats.length;
    const occupiedUnits = property.flats.filter(flat => flat.status === 'occupied').length;
    return `${occupiedUnits}/${totalUnits} Occupied`;
  };


  const handleDeleteApartment = (apartmentId: string, apartmentName: string) => {
    setDeleteModal({
      isOpen: true,
      apartmentId,
      apartmentName,
      isLoading: false
    });
  };

  const handleCloseDeleteModal = () => {
    setDeleteModal({
      isOpen: false,
      apartmentId: null,
      apartmentName: null,
      isLoading: false
    });
  };

  const handleConfirmDeleteApartment = async () => {
    if (!user || !deleteModal.apartmentId) return;

    setDeleteModal(prev => ({ ...prev, isLoading: true }));

    try {
      const response = await fetch(`/api/apartments/${deleteModal.apartmentId}?user_id=${user.id}&user_type=${user.user_type}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Apartment deleted successfully');
        // Refresh properties list
        fetchProperties();
        handleCloseDeleteModal();
      } else {
        toast.error(data.error || 'Failed to delete apartment');
      }
    } catch (error) {
      console.error('Error deleting apartment:', error);
      toast.error('An error occurred while deleting the apartment');
    } finally {
      setDeleteModal(prev => ({ ...prev, isLoading: false }));
    }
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

  // Show error if user is not authenticated or not a landlord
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

  return (
    <LandlordDashboardLayout>
      {/* Header Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Properties</h1>
            <p className="text-gray-600 text-lg">Manage your rental properties</p>
          </div>
          <div className="flex items-center space-x-4">
            {/* <button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer">
              Lease
            </button>
            <button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer">
              Rent
            </button> */}
            <button 
              onClick={() => router.push('/landlord/properties/add')}
              className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
            >
              <Plus className="w-5 h-5" />
              <span>+ Add Property</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* Total Properties Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 mb-1">Total Properties</p>
              <p className="text-3xl font-bold text-gray-900">{stats.totalProperties}</p>
              <p className="text-sm text-blue-600 flex items-center mt-1">
                <TrendingUp className="w-4 h-4 mr-1" />
                +2 this month
              </p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
              <Building2 className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        {/* Occupied Units Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 mb-1">Occupied units</p>
              <p className="text-3xl font-bold text-gray-900">{stats.occupiedUnits}</p>
              <p className="text-sm text-green-600">
                {stats.totalProperties > 0 ? Math.round((stats.occupiedUnits / stats.totalProperties) * 100) : 0}% occupancy
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
              <Users className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        {/* Rent Collected Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 mb-1">Rent Collected</p>
              <p className="text-3xl font-bold text-gray-900">₹{stats.rentCollected.toLocaleString()}</p>
              <p className="text-sm text-green-600">92% this month</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
              <CreditCard className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        {/* Pending Requests Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 mb-1">Pending Requests</p>
              <p className="text-3xl font-bold text-gray-900">{stats.pendingRequests}</p>
              <p className="text-sm text-red-600">2 urgent</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
              <Coins className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search properties by name, location, or type..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 placeholder-gray-400"
            />
          </div>
          {/* <button className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2">
            <Filter className="w-5 h-5" />
            <span>Filters</span>
          </button> */}
        </div>
      </div>

      {/* Properties Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredProperties.map((property) => (
          <div 
            key={property.id} 
            onClick={() => router.push(`/landlord/properties/${property.id}`)}
            className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
          >
            {/* Property Image */}
            <div className="h-48 relative overflow-hidden">
              {property.main_image_url ? (
                <>
                  <img
                    src={property.main_image_url}
                    alt={property.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      // Fallback to placeholder if image fails to load
                      const target = e.target as HTMLImageElement;
                      target.style.display = 'none';
                      const placeholder = target.nextElementSibling as HTMLElement;
                      if (placeholder) {
                        placeholder.classList.remove('hidden');
                      }
                    }}
                  />
                  <div className="hidden absolute inset-0 bg-gradient-to-br from-purple-100 to-blue-100 flex items-center justify-center">
                    <Building2 className="w-16 h-16 text-purple-600" />
                  </div>
                </>
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-purple-100 to-blue-100 flex items-center justify-center">
                  <Building2 className="w-16 h-16 text-purple-600" />
                </div>
              )}
            </div>

            {/* Property Details */}
            <div className="p-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-2">{property.name}</h3>
              
              {/* Location */}
              <div className="flex items-center text-gray-600 mb-3">
                <MapPin className="w-4 h-4 mr-2 text-gray-400" />
                <span className="text-sm">{property.full_address}</span>
              </div>

              {/* Units */}
              <div className="flex items-center text-gray-700 mb-3">
                <Building2 className="w-4 h-4 mr-2 text-gray-400" />
                <span className="text-sm">{property.flats.length} Units</span>
              </div>

              {/* Occupancy */}
              <div className="flex items-center text-gray-700 mb-4">
                <Users className="w-4 h-4 mr-2 text-gray-400" />
                <span className="text-sm">{getOccupancyStatus(property)}</span>
              </div>

              {/* Pending Requests Badge */}
              {property.flats.some(flat => flat.request_status === 'pending' && flat.flat_requested_by) && (
                <div className="mb-4">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                    {property.flats.filter(flat => flat.request_status === 'pending' && flat.flat_requested_by).length} Pending Request{property.flats.filter(flat => flat.request_status === 'pending' && flat.flat_requested_by).length > 1 ? 's' : ''}
                  </span>
                </div>
              )}

              {/* Action Icons */}
              <div className="flex items-center justify-end mb-4">
                <div className="flex items-center space-x-2">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(`/landlord/properties/${property.id}`);
                    }}
                    className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                    title="View Apartment Details"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(`/landlord/properties/${property.id}/edit`);
                    }}
                    className="p-2 text-gray-400 hover:text-green-600 transition-colors"
                    title="Edit Apartment"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteApartment(property.id, property.name);
                    }}
                    className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                    title="Delete Apartment"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {filteredProperties.length === 0 && !loading && (
        <div className="text-center py-12">
          <Building2 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No properties found</h3>
          <p className="text-gray-600 mb-6">
            {searchTerm ? 'Try adjusting your search terms' : 'Get started by adding your first property'}
          </p>
          {!searchTerm && (
            <button 
              onClick={() => router.push('/landlord/properties/add')}
              className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2 mx-auto"
            >
              <Plus className="w-5 h-5" />
              <span>Add Property</span>
            </button>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={deleteModal.isOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmDeleteApartment}
        title="Delete Confirmation"
        message="Are you sure you want to delete the apartment {itemName}?"
        itemName={deleteModal.apartmentName || ''}
        isLoading={deleteModal.isLoading}
      />
    </LandlordDashboardLayout>
  );
};

export default LandlordProperties;
