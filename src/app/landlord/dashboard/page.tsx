'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { 
  Building2, 
  Users, 
  CreditCard, 
  TrendingUp,
  ChevronDown,
  Loader2
} from 'lucide-react';

interface DashboardStats {
  totalProperties: number;
  occupiedUnits: number;
  rentCollected: number;
  newTenants: number;
  occupancyRate: number;
  rentCollectedPercentage: number;
  propertiesThisMonth: number;
}

interface Property {
  id: string;
  name: string;
  category: string;
  address?: string;
  units: number;
  monthlyRent: number;
  occupancyStatus: string;
}

interface RecentProperty {
  id: string;
  name: string;
  totalUnits: number;
  avgRent: number;
  occupancy: number;
}

interface MaintenanceRequest {
  id: string;
  title: string;
  unit?: string;
  property?: string;
  status: string;
  priority: string;
  daysAgo?: number;
}

const LandlordDashboard = () => {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>({
    totalProperties: 0,
    occupiedUnits: 0,
    rentCollected: 0,
    newTenants: 0,
    occupancyRate: 0,
    rentCollectedPercentage: 0,
    propertiesThisMonth: 0
  });
  const [propertiesList, setPropertiesList] = useState<Property[]>([]);
  const [recentProperties, setRecentProperties] = useState<RecentProperty[]>([]);
  const [flatMaintenanceRequests, setFlatMaintenanceRequests] = useState<MaintenanceRequest[]>([]);
  const [propertyMaintenanceRequests, setPropertyMaintenanceRequests] = useState<MaintenanceRequest[]>([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user || (user.user_type !== 'landlord' && user.user_type !== 'admin')) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const response = await fetch(`/api/landlord/dashboard-stats?user_id=${user.id}&user_type=${user.user_type}`);
        const data = await response.json();

        if (response.ok && data.stats) {
          setStats(data.stats);
          setPropertiesList(data.propertiesList || []);
          setRecentProperties(data.recentProperties || []);
          setFlatMaintenanceRequests(data.flatMaintenanceRequests || []);
          setPropertyMaintenanceRequests(data.propertyMaintenanceRequests || []);
        }
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'completed':
      case 'fully occupied':
        return 'bg-green-100 text-green-800';
      case 'in_progress':
      case 'partially occupied':
        return 'bg-yellow-100 text-yellow-800';
      case 'pending':
      case 'vacant':
        return 'bg-gray-100 text-gray-800';
      case 'urgent':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityBadgeColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'urgent':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <LandlordDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
        </div>
      </LandlordDashboardLayout>
    );
  }
  
  return (
    <LandlordDashboardLayout>
      {/* Welcome Section */}
      <div className="mb-6 sm:mb-8">
        <div className="flex items-center space-x-2 sm:space-x-3 mb-2">
          <Building2 className="w-6 h-6 sm:w-8 sm:h-8 text-purple-600" />
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Property DashBoard</h1>
        </div>
        <p className="text-gray-600 text-base sm:text-lg">Welcome back, {user?.full_name || 'User'}</p>
      </div>

      {/* Utility Bills Due Card */}
      {/*<div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
              <CreditCard className="w-6 h-6 text-red-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Utility Bills Due</h3>
              <p className="text-gray-600">Due: July 31st, 2025</p>
            </div>
          </div>
          <button className="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer">
            Pay Now
          </button>
        </div>
      </div>*/}

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6 sm:mb-8">
        {/* Total Properties */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs sm:text-sm text-gray-600 mb-1">Total Properties</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">{stats.totalProperties}</p>
              {stats.propertiesThisMonth > 0 && (
                <p className="text-xs sm:text-sm text-green-600">+{stats.propertiesThisMonth} this month</p>
              )}
            </div>
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
            </div>
          </div>
        </div>

        {/* Occupied Units */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs sm:text-sm text-gray-600 mb-1">Occupied units</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">{stats.occupiedUnits}</p>
              <p className="text-xs sm:text-sm text-blue-600">{stats.occupancyRate}% occupancy</p>
            </div>
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <Users className="w-5 h-5 sm:w-6 sm:h-6 text-green-600" />
            </div>
          </div>
        </div>

        {/* Rent Collected */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs sm:text-sm text-gray-600 mb-1">Rent Collected</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">{formatCurrency(stats.rentCollected)}</p>
              <p className="text-xs sm:text-sm text-green-600">{stats.rentCollectedPercentage}% this month</p>
            </div>
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-yellow-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-600" />
            </div>
          </div>
        </div>

        {/* New Tenants */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs sm:text-sm text-gray-600 mb-1">New Tenants</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900">{stats.newTenants}</p>
            </div>
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <Users className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Charts and Properties Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 mb-6 sm:mb-8">
        {/* Occupancy Rate Chart */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <h3 className="text-lg sm:text-xl font-semibold text-gray-900">Occupancy Rate</h3>
            <div className="flex items-center space-x-2">
              <span className="text-xs sm:text-sm text-gray-600">Weekly</span>
              <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-600" />
            </div>
          </div>
          
          {/* Pie Chart Placeholder */}
          <div className="flex items-center justify-center mb-4 sm:mb-6">
            <div className="relative w-40 h-40 sm:w-48 sm:h-48">
              {/* Occupied (Large purple segment) */}
              <div className="absolute inset-0 bg-purple-600 rounded-full"></div>
              {/* Available (Small light purple segment) - Calculate based on occupancy rate */}
              <div 
                className="absolute inset-0 bg-purple-200 rounded-full" 
                style={{ 
                  clipPath: stats.occupancyRate > 0 
                    ? `polygon(50% 50%, 100% 0%, 100% 100%, 50% 50%)` 
                    : 'none'
                }}
              ></div>
              {/* Center text */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-xl sm:text-2xl font-bold text-white">{stats.occupancyRate}%</div>
                  <div className="text-xs sm:text-sm text-white">Occupied</div>
                </div>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center space-x-4 sm:space-x-6">
            <div className="flex items-center space-x-2">
              <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-purple-600 rounded-full"></div>
              <span className="text-xs sm:text-sm text-gray-600">Occupied</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-purple-200 rounded-full"></div>
              <span className="text-xs sm:text-sm text-gray-600">Available</span>
            </div>
          </div>
        </div>

        {/* Properties Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <div className="mb-4 sm:mb-6">
            <h3 className="text-lg sm:text-xl font-semibold text-gray-900">Properties</h3>
            <p className="text-xs sm:text-sm text-gray-600">Overview of all your rental properties</p>
          </div>
          
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle px-4 sm:px-0">
              {propertiesList.length > 0 ? (
                <div className="space-y-3 sm:space-y-4">
                  {propertiesList.map((property) => (
                    <div 
                      key={property.id}
                      onClick={() => router.push(`/landlord/properties/${property.id}`)}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-0 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                    >
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm sm:text-base font-medium text-gray-900 truncate">{property.name}</h4>
                        <p className="text-xs sm:text-sm text-gray-600 truncate">{property.address || property.category}</p>
                      </div>
                      <div className="flex sm:flex-col sm:text-center gap-2 sm:gap-0">
                        <p className="text-xs sm:text-sm text-gray-600">{property.category}</p>
                        <p className="text-xs sm:text-sm text-gray-600">{property.units} units</p>
                      </div>
                      <div className="flex sm:flex-col sm:text-center gap-2 sm:gap-0">
                        <p className="text-sm sm:text-base font-medium text-gray-900">{formatCurrency(property.monthlyRent)}</p>
                        <p className="text-xs sm:text-sm text-gray-600">Monthly Rent</p>
                      </div>
                      <div className="sm:text-center">
                        <span className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeColor(property.occupancyStatus)}`}>
                          {property.occupancyStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500 text-sm">
                  No properties found
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section - Three Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Flats Maintenance Requests */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <div className="flex items-center space-x-2 sm:space-x-3 mb-3 sm:mb-4">
            <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-orange-600" />
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Flats Maintenance Requests</h3>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 mb-3 sm:mb-4">Pending requests requiring attention</p>
          
          <div className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
            {flatMaintenanceRequests.length > 0 ? (
              flatMaintenanceRequests.map((request) => (
                <div key={request.id} className="flex items-center justify-between gap-2 p-2 sm:p-3 bg-gray-50 rounded-lg">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm sm:text-base font-medium text-gray-900 truncate">{request.title}</p>
                    <p className="text-xs sm:text-sm text-gray-600">
                      {request.unit}
                      {request.daysAgo !== undefined && ` - ${request.daysAgo} ${request.daysAgo === 1 ? 'day' : 'days'}`}
                    </p>
                  </div>
                  <span className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${getPriorityBadgeColor(request.priority)}`}>
                    {request.priority.charAt(0).toUpperCase() + request.priority.slice(1)}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-4 text-gray-500 text-sm">No maintenance requests</div>
            )}
          </div>
          
          <button 
            onClick={() => router.push('/landlord/maintenance')}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-lg text-sm sm:text-base font-medium transition-colors cursor-pointer"
          >
            View all
          </button>
        </div>

        {/* Property Maintenance Requests */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <div className="flex items-center space-x-2 sm:space-x-3 mb-3 sm:mb-4">
            <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Property Maintenance Requests</h3>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 mb-3 sm:mb-4">Pending requests requiring attention</p>
          
          <div className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
            {propertyMaintenanceRequests.length > 0 ? (
              propertyMaintenanceRequests.map((request) => (
                <div key={request.id} className="flex items-center justify-between gap-2 p-2 sm:p-3 bg-gray-50 rounded-lg">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm sm:text-base font-medium text-gray-900 truncate">{request.title}</p>
                    <p className="text-xs sm:text-sm text-gray-600">{request.property}</p>
                  </div>
                  <span className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${getPriorityBadgeColor(request.priority)}`}>
                    {request.priority.charAt(0).toUpperCase() + request.priority.slice(1)}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-4 text-gray-500 text-sm">No maintenance requests</div>
            )}
          </div>
          
          <button 
            onClick={() => router.push('/landlord/maintenance')}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-lg text-sm sm:text-base font-medium transition-colors cursor-pointer"
          >
            View all
          </button>
        </div>

        {/* Recent Properties */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <div className="flex items-center space-x-2 sm:space-x-3 mb-3 sm:mb-4">
            <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-green-600" />
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Recent Properties</h3>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 mb-3 sm:mb-4">Your latest property additions</p>
          
          <div className="space-y-3 sm:space-y-4">
            {recentProperties.length > 0 ? (
              recentProperties.map((property) => (
                <div 
                  key={property.id}
                  onClick={() => router.push(`/landlord/properties/${property.id}`)}
                  className="flex items-center space-x-2 sm:space-x-3 p-2 sm:p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gray-200 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-gray-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm sm:text-base font-medium text-gray-900 truncate">{property.name}</h4>
                    <p className="text-xs sm:text-sm text-gray-600">
                      {property.totalUnits} units. {formatCurrency(property.avgRent)}/month
                    </p>
                  </div>
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium flex-shrink-0 ${property.occupancy === 100 ? 'bg-green-100 text-green-800' : property.occupancy > 0 ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-800'}`}>
                    {property.occupancy}% occupied
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-4 text-gray-500 text-sm">No recent properties</div>
            )}
          </div>
        </div>
      </div>
    </LandlordDashboardLayout>
  );
};

export default LandlordDashboard;
