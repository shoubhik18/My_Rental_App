/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { 
  Wrench, 
  AlertTriangle, 
  Clock, 
  CheckCircle, 
  Plus,  
  Search,
  Edit,
  User,
  Phone,
  MapPin,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';

interface MaintenanceRequest {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'accepted' | 'rejected' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  media_urls: string[];
  notes?: string;
  assigned_to?: string;
  posted_date: string;
  completed_date?: string;
  estimated_cost?: number;
  actual_cost?: number;
  flat: {
    id: string;
    number: string;
    apartment: {
      id: string;
      name: string;
      full_address: string;
    };
  };
  tenant: {
    id: string;
    full_name: string;
    phone_number: string;
    email: string;
  };
}

interface MaintenanceStats {
  total: number;
  pending: number;
  in_progress: number;
  completed: number;
  urgent: number;
}

const LandlordMaintenance = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [maintenanceRequests, setMaintenanceRequests] = useState<MaintenanceRequest[]>([]);
  const [stats, setStats] = useState<MaintenanceStats>({
    total: 0,
    pending: 0,
    in_progress: 0,
    completed: 0,
    urgent: 0
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [apartmentFilter, setApartmentFilter] = useState('all');
  const [selectedRequest, setSelectedRequest] = useState<MaintenanceRequest | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Fetch maintenance requests
  const fetchMaintenanceRequests = useCallback(async () => {
    if (!user || !isAuthenticated) return;
    
    try {
      setLoading(true);
      console.log('Fetching maintenance requests for user:', user);
      const response = await fetch(`/api/maintenance-requests?user_type=landlord&user_id=${user.id}&page=1&limit=100`);
      const data = await response.json();
      
      if (response.ok) {
        console.log('Maintenance requests fetched successfully:', data);
        setMaintenanceRequests(data.maintenanceRequests || []);
        calculateStats(data.maintenanceRequests || []);
      } else {
        console.error('API Error:', data);
        toast.error(data.error || 'Failed to fetch maintenance requests');
      }
    } catch (error) {
      console.error('Error fetching maintenance requests:', error);
      toast.error('An error occurred while fetching maintenance requests');
    } finally {
      setLoading(false);
    }
  }, [user, isAuthenticated]);

  // Calculate statistics
  const calculateStats = (requests: MaintenanceRequest[]) => {
    const newStats = {
      total: requests.length,
      pending: requests.filter(r => r.status === 'pending').length,
      in_progress: requests.filter(r => r.status === 'in_progress').length,
      completed: requests.filter(r => r.status === 'completed').length,
      urgent: requests.filter(r => r.priority === 'urgent').length
    };
    setStats(newStats);
  };

  // Update maintenance request status
  const updateMaintenanceStatus = async (requestId: string, newStatus: string, notes?: string) => {
    if (!user) return;
    
    try {
      setUpdatingStatus(true);
      const formData = new FormData();
      formData.append('status', newStatus);
      if (notes) {
        formData.append('landlord_note', notes);
      }
      formData.append('user_id', user.id);
      formData.append('user_type', 'landlord');

      const response = await fetch(`/api/maintenance-requests/${requestId}`, {
        method: 'PUT',
        body: formData
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Maintenance request updated successfully!');
        fetchMaintenanceRequests(); // Refresh the list
        setShowUpdateModal(false);
        setSelectedRequest(null);
      } else {
        toast.error(data.error || 'Failed to update maintenance request');
      }
    } catch (error) {
      console.error('Error updating maintenance request:', error);
      toast.error('An error occurred while updating maintenance request');
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Filter maintenance requests
  const filteredRequests = maintenanceRequests.filter(request => {
    const matchesSearch = request.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         request.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         request.tenant.full_name.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || request.status === statusFilter;
    const matchesPriority = priorityFilter === 'all' || request.priority === priorityFilter;
    const matchesApartment = apartmentFilter === 'all' || request.flat.apartment.id === apartmentFilter;

    return matchesSearch && matchesStatus && matchesPriority && matchesApartment;
  });

  // Get unique apartments for filter
  const uniqueApartments = Array.from(
    new Set(maintenanceRequests.map(request => request.flat.apartment.id))
  ).map(id => {
    const request = maintenanceRequests.find(r => r.flat.apartment.id === id);
    return {
      id: id,
      name: request?.flat.apartment.name || 'Unknown'
    };
  });

  // Get status badge styling
  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-orange-100 text-orange-800',
      accepted: 'bg-blue-100 text-blue-800',
      rejected: 'bg-red-100 text-red-800',
      in_progress: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-green-100 text-green-800'
    };
    return styles[status as keyof typeof styles] || 'bg-gray-100 text-gray-800';
  };

  // Get priority badge styling
  const getPriorityBadge = (priority: string) => {
    const styles = {
      low: 'bg-gray-100 text-gray-800',
      medium: 'bg-blue-100 text-blue-800',
      high: 'bg-orange-100 text-orange-800',
      urgent: 'bg-red-100 text-red-800'
    };
    return styles[priority as keyof typeof styles] || 'bg-gray-100 text-gray-800';
  };


  // Get time ago
  const getTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
    
    const diffInWeeks = Math.floor(diffInDays / 7);
    return `${diffInWeeks} week${diffInWeeks > 1 ? 's' : ''} ago`;
  };

  useEffect(() => {
    if (isAuthenticated && user) {
      fetchMaintenanceRequests();
    }
  }, [isAuthenticated, user, fetchMaintenanceRequests]);

  if (isLoading || loading) {
    return (
      <LandlordDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </LandlordDashboardLayout>
    );
  }

  return (
    <LandlordDashboardLayout>
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Maintenance</h1>
            <p className="text-gray-600 text-lg">Track and manage maintenance requests</p>
          </div>
          <button className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2">
            <Plus className="w-5 h-5" />
            <span>Create Request</span>
          </button>
        </div>
      </div>

      {/* Maintenance Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* Total Requests */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Requests</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
              <p className="text-sm text-blue-600">All time</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Wrench className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        {/* Pending Requests */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Pending</p>
              <p className="text-2xl font-bold text-gray-900">{stats.pending}</p>
              <p className="text-sm text-orange-600">Requires attention</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>

        {/* Urgent Requests */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Urgent</p>
              <p className="text-2xl font-bold text-gray-900">{stats.urgent}</p>
              <p className="text-sm text-red-600">Immediate action</p>
            </div>
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
          </div>
        </div>

        {/* Completed */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Completed</p>
              <p className="text-2xl font-bold text-gray-900">{stats.completed}</p>
              <p className="text-sm text-green-600">Successfully resolved</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-green-600" />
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
              placeholder="Search maintenance requests..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 placeholder-gray-400"
            />
          </div>
          <select 
            value={apartmentFilter}
            onChange={(e) => setApartmentFilter(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
          >
            <option value="all">All Properties</option>
            {uniqueApartments.map(apartment => (
              <option key={apartment.id} value={apartment.id}>
                {apartment.name}
              </option>
            ))}
          </select>
          <select 
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
          <select 
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
          >
            <option value="all">All Priority</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
      </div>

      {/* Maintenance Requests */}
      <div className="space-y-6">
        {filteredRequests.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
            <Wrench className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Maintenance Requests Found</h3>
            <p className="text-gray-600">
              {maintenanceRequests.length === 0 
                ? "No maintenance requests have been submitted yet."
                : "No requests match your current filters. Try adjusting your search criteria."
              }
            </p>
          </div>
        ) : (
          filteredRequests.map((request) => (
            <div 
              key={request.id} 
              className={`bg-white rounded-xl shadow-sm border p-6 ${
                request.priority === 'urgent' ? 'border-red-200' : 
                request.status === 'completed' ? 'border-green-200' :
                request.status === 'in_progress' ? 'border-blue-200' : 'border-gray-200'
              }`}
            >
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-3">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPriorityBadge(request.priority)}`}>
                      {request.priority.charAt(0).toUpperCase() + request.priority.slice(1)}
                    </span>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadge(request.status)}`}>
                      {request.status.replace('_', ' ').charAt(0).toUpperCase() + request.status.replace('_', ' ').slice(1)}
                </span>
                    <span className="text-sm text-gray-500">{getTimeAgo(request.posted_date)}</span>
              </div>
                  
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{request.title}</h3>
                  <p className="text-gray-600 mb-3">{request.description}</p>
                  
                  <div className="flex items-center space-x-6 text-sm text-gray-600 mb-3">
                    <div className="flex items-center space-x-1">
                      <MapPin className="w-4 h-4" />
                      <span>{request.flat.apartment.name} - Unit {request.flat.number}</span>
              </div>
                    <div className="flex items-center space-x-1">
                      <User className="w-4 h-4" />
                      <span>{request.tenant.full_name}</span>
            </div>
                    <div className="flex items-center space-x-1">
                      <Phone className="w-4 h-4" />
                      <span>{request.tenant.phone_number}</span>
          </div>
        </div>

                  {/* Images */}
                  {request.media_urls && request.media_urls.length > 0 && (
                    <div className="mb-3">
                      <p className="text-sm font-medium text-gray-700 mb-2">Images:</p>
                      <div className="flex flex-wrap gap-2">
                        {request.media_urls.map((url, index) => (
                          <img
                            key={index}
                            src={url}
                            alt={`Maintenance image ${index + 1}`}
                            className="w-16 h-16 object-cover rounded-lg border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => window.open(url, '_blank')}
                          />
                        ))}
              </div>
            </div>
                  )}

                  {request.notes && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
                      <p className="text-sm text-blue-800">
                        <strong>Landlord Note:</strong> {request.notes}
                      </p>
            </div>
                  )}

                  {request.estimated_cost && (
                    <div className="text-sm text-gray-600">
                      <strong>Estimated Cost:</strong> ₹{request.estimated_cost.toLocaleString()}
          </div>
                  )}
        </div>

                <div className="flex flex-col space-y-2 ml-4">
                  {request.status === 'pending' && (
                    <>
                      <button 
                        onClick={() => updateMaintenanceStatus(request.id, 'accepted')}
                        className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                      >
                        Accept
                      </button>
                      <button 
                        onClick={() => updateMaintenanceStatus(request.id, 'rejected')}
                        className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  
                  {request.status === 'accepted' && (
                    <button 
                      onClick={() => updateMaintenanceStatus(request.id, 'in_progress')}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                    >
                      Start Work
                    </button>
                  )}
                  
                  {request.status === 'in_progress' && (
                    <button 
                      onClick={() => updateMaintenanceStatus(request.id, 'completed')}
                      className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                    >
                Mark Complete
              </button>
                  )}
                  
                  <button 
                    onClick={() => {
                      setSelectedRequest(request);
                      setShowUpdateModal(true);
                    }}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center space-x-1"
                  >
                    <Edit className="w-4 h-4" />
                    <span>Update</span>
              </button>
            </div>
          </div>
            </div>
          ))
        )}
        </div>

      {/* Status Update Modal */}
      {showUpdateModal && selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Update Maintenance Request</h2>
              <button
                onClick={() => {
                  setShowUpdateModal(false);
                  setSelectedRequest(null);
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="p-6">
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{selectedRequest.title}</h3>
                <p className="text-gray-600 text-sm">{selectedRequest.description}</p>
          </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Update Status
                  </label>
                  <select
                    id="status-select"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                    defaultValue={selectedRequest.status}
                  >
                    <option value="pending">Pending</option>
                    <option value="accepted">Accepted</option>
                    <option value="rejected">Rejected</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
        </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Add Note (Optional)
                  </label>
                  <textarea
                    id="landlord-note"
                    rows={3}
                    placeholder="Add a note for the tenant..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  />
              </div>
            </div>

              <div className="flex items-center justify-end space-x-3 mt-6">
                <button
                  onClick={() => {
                    setShowUpdateModal(false);
                    setSelectedRequest(null);
                  }}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer font-medium"
                  disabled={updatingStatus}
                >
                  Cancel
              </button>
                <button
                  onClick={() => {
                    const statusSelect = document.getElementById('status-select') as HTMLSelectElement;
                    const noteTextarea = document.getElementById('landlord-note') as HTMLTextAreaElement;
                    
                    const newStatus = statusSelect.value;
                    const note = noteTextarea.value.trim();
                    
                    updateMaintenanceStatus(selectedRequest.id, newStatus, note || undefined);
                  }}
                  disabled={updatingStatus}
                  className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {updatingStatus ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      <span>Updating...</span>
                    </>
                  ) : (
                    <span>Update Status</span>
                  )}
              </button>
            </div>
          </div>
        </div>
      </div>
      )}
    </LandlordDashboardLayout>
  );
};

export default LandlordMaintenance;
