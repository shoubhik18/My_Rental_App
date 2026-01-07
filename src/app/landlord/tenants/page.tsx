'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { 
  Users, 
  Plus, 
  Search, 
  Filter, 
  Phone, 
  Mail, 
  MapPin, 
  Calendar,
  DollarSign,
  FileText
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Tenant {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  whatsapp_number?: string;
  status: 'active' | 'inactive';
  profile_picture_url?: string;
  current_flat?: {
    id: string;
    number: string;
    rent_amount: number;
    apartment: {
      id: string;
      name: string;
      full_address: string;
    };
  };
  contract?: {
    id: string;
    contract_start_date: string;
    contract_end_date: string;
    rent_amount: number;
    status: 'active' | 'expired' | 'terminated';
  };
}

interface TenantStats {
  total_tenants: number;
  active_tenants: number;
  paid_payments: number;
  due_payments: number;
  avg_lease_length: number;
}

const LandlordTenants = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [stats, setStats] = useState<TenantStats>({
    total_tenants: 0,
    active_tenants: 0,
    paid_payments: 0,
    due_payments: 0,
    avg_lease_length: 0
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchTenants = useCallback(async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const response = await fetch(`/api/tenants?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();
      
      if (response.ok) {
        setTenants(data.tenants || []);
      } else {
        toast.error(data.error || 'Failed to fetch tenants');
      }
    } catch (error) {
      console.error('Error fetching tenants:', error);
      toast.error('An error occurred while fetching tenants');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const fetchTenantStats = useCallback(async () => {
    if (!user) return;
    
    try {
      const response = await fetch(`/api/tenants/stats?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();
      
      if (response.ok) {
        setStats(data.stats || {
          total_tenants: 0,
          active_tenants: 0,
          paid_payments: 0,
          due_payments: 0,
          avg_lease_length: 0
        });
      } else {
        console.error('Error fetching tenant stats:', data.error);
      }
    } catch (error) {
      console.error('Error fetching tenant stats:', error);
    }
  }, [user]);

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
      fetchTenants();
      fetchTenantStats();
    }
  }, [isAuthenticated, user, isLoading, router, fetchTenants, fetchTenantStats]);

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'inactive':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const filteredTenants = tenants.filter(tenant =>
    tenant.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tenant.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tenant.phone_number.includes(searchQuery) ||
    tenant.current_flat?.apartment.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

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

  return (
    <LandlordDashboardLayout>
      {/* Header Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-purple-600 mb-2">Tenants</h1>
            <p className="text-gray-600 text-lg">Manage tenant information and leases</p>
          </div>
          <div className="flex items-center space-x-4">
            
            {/* <button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2">
              <Plus className="w-5 h-5" />
              <span>Add Tenant</span>
            </button> */}
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Tenants</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total_tenants}</p>
              <p className="text-sm text-gray-500">Active Tenants</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Paid Payments</p>
              <p className="text-2xl font-bold text-gray-900">{stats.paid_payments}</p>
              <p className="text-sm text-green-600">89% current</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Due Payments</p>
              <p className="text-2xl font-bold text-gray-900">{stats.due_payments}</p>
              <p className="text-sm text-orange-600">Requires Attention</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
              <FileText className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Avg Lease Length</p>
              <p className="text-2xl font-bold text-gray-900">{stats.avg_lease_length} mon</p>
              <p className="text-sm text-gray-500">Average term</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
              <Calendar className="w-6 h-6 text-purple-600" />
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
              placeholder="Search Tenants...."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 placeholder-gray-400"
            />
          </div>
          <button className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2">
            <Filter className="w-5 h-5" />
            <span>Filters</span>
          </button>
        </div>
      </div>

      {/* Tenants Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTenants.map((tenant) => (
          <div 
            key={tenant.id} 
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => router.push(`/landlord/tenants/${tenant.id}`)}
          >
            {/* Top Section: Profile Picture, Name, Status */}
            <div className="flex items-center mb-6">
              {/* Profile Picture */}
              <div className="mr-4">
                {tenant.profile_picture_url ? (
                  <img
                    src={tenant.profile_picture_url}
                    alt={tenant.full_name}
                    className="w-16 h-16 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-pink-500 rounded-full flex items-center justify-center">
                    <span className="text-white text-xl font-semibold">{getInitials(tenant.full_name)}</span>
                  </div>
                )}
              </div>
              
              {/* Name */}
              <div className="flex-1">
                <h3 className="text-xl font-bold text-gray-900">{tenant.full_name}</h3>
              </div>
              
              {/* Status Badge */}
              <div>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(tenant.status)}`}>
                  {tenant.status === 'active' ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>

            {/* Two Column Layout */}
            <div className="grid grid-cols-2 gap-6">
              {/* Left Column: Contact Information */}
              <div className="space-y-3">
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <Mail className="w-4 h-4" />
                  <span>{tenant.email}</span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <Phone className="w-4 h-4" />
                  <span>{tenant.phone_number}</span>
                </div>
                {tenant.current_flat && (
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <MapPin className="w-4 h-4" />
                    <span>Unit {tenant.current_flat.number}, {tenant.current_flat.apartment.name}</span>
                  </div>
                )}
              </div>

              {/* Right Column: Lease Information */}
              <div className="space-y-3">
                {tenant.contract ? (
                  <>
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Calendar className="w-4 h-4" />
                      <span>Lease starts: {formatDate(tenant.contract.contract_start_date)}</span>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Calendar className="w-4 h-4" />
                      <span>Lease ends: {formatDate(tenant.contract.contract_end_date)}</span>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <DollarSign className="w-4 h-4" />
                      <span>Rent: {formatCurrency(tenant.contract.rent_amount)}/month</span>
                    </div>
                  </>
                ) : tenant.current_flat ? (
                  <>
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Calendar className="w-4 h-4" />
                      <span>Lease starts: N/A</span>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Calendar className="w-4 h-4" />
                      <span>Lease ends: N/A</span>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <DollarSign className="w-4 h-4" />
                      <span>Rent: {formatCurrency(tenant.current_flat.rent_amount || 0)}/month</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Calendar className="w-4 h-4" />
                      <span>Lease starts: N/A</span>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <Calendar className="w-4 h-4" />
                      <span>Lease ends: N/A</span>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-600">
                      <DollarSign className="w-4 h-4" />
                      <span>Rent: N/A</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {filteredTenants.length === 0 && (
        <div className="text-center py-12">
          <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No tenants found</h3>
          <p className="text-gray-600 mb-6">
            {searchQuery ? 'No tenants match your search criteria.' : 'You don\'t have any tenants yet.'}
          </p>
          {!searchQuery && (
            <button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2 mx-auto">
              <Plus className="w-5 h-5" />
              <span>Add Tenant</span>
            </button>
          )}
        </div>
      )}
    </LandlordDashboardLayout>
  );
};

export default LandlordTenants;
