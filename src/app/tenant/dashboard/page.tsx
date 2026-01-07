'use client';

import React, { useEffect, useState } from 'react';
import TenantDashboardLayout from '@/components/dashboard/TenantDashboardLayout';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import { 
  CreditCard, 
  Wrench, 
  Users, 
  Bell, 
  MapPin,
  FileText,
  TrendingUp
} from 'lucide-react';

interface RentDueInfo {
  show: boolean;
  rentAmount: number;
  dueDate: string;
  flatNumber: string;
  apartmentName: string;
}

interface Flat {
  id: string;
  number: string;
  apartment: {
    id: string;
    name: string;
    full_address: string;
  };
}

interface Contract {
  contract_start_date: string;
  contract_end_date: string;
  rent_amount: number;
  advance_received: number;
  security_deposit: number;
}

interface RecentActivity {
  id: string;
  type: 'payment' | 'maintenance' | 'document';
  title: string;
  description: string;
  date: string;
  icon: string;
}

interface MaintenanceRequest {
  id: string;
  title: string;
  status: string;
  created_at: string;
}

const TenantDashboard = () => {
  const { user } = useAuth();
  const router = useRouter();
  const [rentDueInfo, setRentDueInfo] = useState<RentDueInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [flat, setFlat] = useState<Flat | null>(null);
  const [contract, setContract] = useState<Contract | null>(null);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [maintenanceRequests, setMaintenanceRequests] = useState<MaintenanceRequest[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  // Fetch rent due information
  useEffect(() => {
    const fetchRentDueInfo = async () => {
      if (!user || user.user_type !== 'tenant') {
        setRentDueInfo(null);
        return;
      }

      try {
        // Get current date
        const currentDate = new Date();
        const currentDay = currentDate.getDate();
        const currentMonth = currentDate.getMonth() + 1;
        const currentYear = currentDate.getFullYear();

        // Only show from 5th of month onwards
        if (currentDay < 5) {
          setRentDueInfo(null);
          return;
        }

        // Get tenant's flat and contract
        const flatResponse = await fetch(`/api/tenant/flat?user_id=${user.id}`);
        const flatData = await flatResponse.json();

        if (!flatData.flat || !flatData.contract) {
          setRentDueInfo(null);
          return;
        }

        // Check if rent is already paid for current month
        const firstDayOfMonth = new Date(currentYear, currentMonth - 1, 1);
        const lastDayOfMonth = new Date(currentYear, currentMonth, 0);
        const endOfMonth = new Date(lastDayOfMonth.getTime() + 24 * 60 * 60 * 1000 - 1);

        const paymentResponse = await fetch(
          `/api/payments?user_id=${user.id}&user_type=${user.user_type}&payment_type=rent`
        );
        const paymentData = await paymentResponse.json();

        // Check if rent is fully paid for current month (handle partial payments)
        interface Payment {
          date_paid?: string;
          status?: string;
          flat_id?: string;
          amount?: number | string;
        }
        
        const rentAmount = flatData.contract.rent_amount || flatData.flat.rent_amount || 0;
        const totalPaid = paymentData.payments?.reduce((sum: number, payment: Payment) => {
          if (!payment.date_paid || payment.status !== 'paid') return sum;
          const paymentDate = new Date(payment.date_paid);
          if (payment.flat_id === flatData.flat.id &&
              paymentDate >= firstDayOfMonth &&
              paymentDate <= endOfMonth) {
            return sum + parseFloat(payment.amount?.toString() || '0');
          }
          return sum;
        }, 0) || 0;

        // Only hide card if rent is fully paid (total paid >= rent amount)
        if (totalPaid >= rentAmount) {
          setRentDueInfo(null);
          return;
        }

        // Calculate due date (end of month)
        const dueDate = new Date(currentYear, currentMonth, 0);

        // Calculate remaining amount (rent - total paid)
        const remainingAmount = rentAmount - totalPaid;

        setRentDueInfo({
          show: true,
          rentAmount: remainingAmount > 0 ? remainingAmount : rentAmount, // Show remaining if partial payment, else full amount
          dueDate: dueDate.toISOString(),
          flatNumber: flatData.flat.number || 'N/A',
          apartmentName: flatData.flat.apartment?.name || 'N/A'
        });
      } catch (error) {
        console.error('Error fetching rent due info:', error);
        setRentDueInfo(null);
      }
    };

    if (user) {
      fetchRentDueInfo();
    }
  }, [user]);

  // Fetch dashboard data
  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user || user.user_type !== 'tenant') {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const response = await fetch(`/api/tenant/dashboard-stats?user_id=${user.id}`);
        const data = await response.json();

        if (response.ok) {
          setFlat(data.flat);
          setContract(data.contract);
          setRecentActivity(data.recentActivity || []);
          setMaintenanceRequests(data.maintenanceRequests || []);
          setUnreadNotifications(data.unreadNotifications || 0);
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

  // Trigger rent reminder check on dashboard load
  useEffect(() => {
    const checkRentReminders = async () => {
      if (!user || user.user_type !== 'tenant') return;

      try {
        // Call the rent reminder check API (only works on 5th and 10th of month)
        await fetch(`/api/notifications/rent-reminder?user_id=${user.id}`);
      } catch (error) {
        console.error('Error checking rent reminders:', error);
        // Silently fail - don't show error to user
      }
    };

    // Check on component mount
    checkRentReminders();
  }, [user]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'in_progress':
        return 'bg-orange-100 text-orange-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <TenantDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </TenantDashboardLayout>
    );
  }

  return (
    <TenantDashboardLayout>
      {/* Welcome Section */}
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
          Welcome back, {user?.full_name || 'User'}
        </h1>
        <p className="text-gray-600 text-base sm:text-lg">
          See what&apos;s happening with your rental
        </p>
      </div>

      {/* Rent Payment Due Card - Dynamic (only shows from 5th of month until rent is paid) */}
      {rentDueInfo && rentDueInfo.show && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3 sm:space-x-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                <CreditCard className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">Rent Payment Due</h3>
                <p className="text-sm sm:text-base text-gray-600">
                  Due: {new Date(rentDueInfo.dueDate).toLocaleDateString('en-US', { 
                    month: 'long', 
                    day: 'numeric', 
                    year: 'numeric' 
                  })}
                </p>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  Amount: ₹{rentDueInfo.rentAmount.toLocaleString()}
                </p>
              </div>
            </div>
            <button 
              onClick={() => router.push('/tenant/payments')}
              className="w-full sm:w-auto bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer"
            >
              Pay Now
            </button>
          </div>
        </div>
      )}

      {/* Feature Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6 sm:mb-8">
        {/* Payment History */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 hover:shadow-md transition-shadow cursor-pointer">
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
            <CreditCard className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
          </div>
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">Payment History</h3>
          <p className="text-sm sm:text-base text-gray-600">View past payments</p>
        </div>

        {/* Maintenance */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 hover:shadow-md transition-shadow cursor-pointer">
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-100 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
            <Wrench className="w-5 h-5 sm:w-6 sm:h-6 text-green-600" />
          </div>
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">Maintenance</h3>
          <p className="text-sm sm:text-base text-gray-600">Request Service</p>
        </div>

        {/* Documents */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 hover:shadow-md transition-shadow cursor-pointer">
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-yellow-100 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-600" />
          </div>
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">Documents</h3>
          <p className="text-sm sm:text-base text-gray-600">Lease & files</p>
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 hover:shadow-md transition-shadow cursor-pointer">
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gray-100 rounded-lg flex items-center justify-center mb-3 sm:mb-4">
            <Bell className="w-5 h-5 sm:w-6 sm:h-6 text-gray-600" />
          </div>
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">Notifications</h3>
          <p className="text-sm sm:text-base text-gray-600">
            {unreadNotifications} unread notification{unreadNotifications !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Property and Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        {/* Your Rental Property */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-3 sm:mb-4">Your Rental Property</h3>
          <p className="text-sm sm:text-base text-gray-600 mb-4 sm:mb-6">Property details and lease information</p>
          
          {/* Property Address */}
          <div className="mb-4 sm:mb-6">
            <h4 className="text-sm sm:text-base font-medium text-gray-900 mb-2 sm:mb-3">Property Address</h4>
            {flat?.apartment ? (
              <div className="flex items-start space-x-2 sm:space-x-3">
                <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-gray-400 mt-0.5 flex-shrink-0" />
                <p className="text-sm sm:text-base text-gray-700">{flat.apartment.full_address}</p>
              </div>
            ) : (
              <p className="text-sm sm:text-base text-gray-500">No property assigned</p>
            )}
          </div>

          {/* Lease Details */}
          <div>
            <h4 className="text-sm sm:text-base font-medium text-gray-900 mb-2 sm:mb-3">Lease Details</h4>
            {contract ? (
              <div className="space-y-2 sm:space-y-3">
                <div className="flex justify-between text-sm sm:text-base">
                  <span className="text-gray-600">Lease Start:</span>
                  <span className="font-medium text-gray-900">{formatDate(contract.contract_start_date)}</span>
                </div>
                <div className="flex justify-between text-sm sm:text-base">
                  <span className="text-gray-600">Lease End:</span>
                  <span className="font-medium text-gray-900">{formatDate(contract.contract_end_date)}</span>
                </div>
                <div className="flex justify-between text-sm sm:text-base">
                  <span className="text-gray-600">Monthly Rent:</span>
                  <span className="font-medium text-gray-900">{formatCurrency(contract.rent_amount)}</span>
                </div>
                <div className="flex justify-between text-sm sm:text-base">
                  <span className="text-gray-600">Advance:</span>
                  <span className="font-medium text-gray-900">{formatCurrency(contract.advance_received)}</span>
                </div>
                <div className="flex justify-between text-sm sm:text-base">
                  <span className="text-gray-600">Security Deposit:</span>
                  <span className="font-medium text-gray-900">{formatCurrency(contract.security_deposit)}</span>
                </div>
              </div>
            ) : (
              <p className="text-sm sm:text-base text-gray-500">No active contract</p>
            )}
          </div>
        </div>

        {/* Recent Activity and Maintenance */}
        <div className="space-y-4 sm:space-y-6">
          {/* Recent Activity */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
            <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-3 sm:mb-4">Recent Activity</h3>
            <div className="space-y-3 sm:space-y-4">
              {recentActivity.length > 0 ? (
                recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-center justify-between gap-2 sm:gap-0 p-2 sm:p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center space-x-2 sm:space-x-3 flex-1 min-w-0">
                      <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                        activity.type === 'payment' ? 'bg-green-100' :
                        activity.type === 'maintenance' ? 'bg-blue-100' :
                        'bg-yellow-100'
                      }`}>
                        {activity.type === 'payment' ? (
                          <TrendingUp className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${activity.type === 'payment' ? 'text-green-600' : ''}`} />
                        ) : activity.type === 'maintenance' ? (
                          <Wrench className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-600" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-yellow-600" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm sm:text-base font-medium text-gray-900 truncate">{activity.title}</p>
                        <p className="text-xs sm:text-sm text-gray-600">{activity.description}</p>
                      </div>
                    </div>
                    <span className="text-xs bg-gray-100 text-gray-800 px-2 py-1 rounded-full flex-shrink-0">{activity.date}</span>
                  </div>
                ))
              ) : (
                <div className="text-center py-4 text-gray-500 text-sm">No recent activity</div>
              )}
            </div>
          </div>

          {/* Maintenance Requests */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
            <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-3 sm:mb-4">Maintenance Requests</h3>
            <div className="space-y-3 sm:space-y-4 mb-4 sm:mb-6">
              {maintenanceRequests.length > 0 ? (
                maintenanceRequests.map((request) => {
                  const requestDate = new Date(request.created_at);
                  const formattedDate = formatDate(request.created_at);
                  
                  return (
                    <div key={request.id} className="flex items-center justify-between gap-2 sm:gap-0 p-2 sm:p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-2 sm:space-x-3 flex-1 min-w-0">
                        <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                          request.status === 'completed' ? 'bg-green-100' :
                          request.status === 'in_progress' ? 'bg-orange-100' :
                          'bg-yellow-100'
                        }`}>
                          <Wrench className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                            request.status === 'completed' ? 'text-green-600' :
                            request.status === 'in_progress' ? 'text-orange-600' :
                            'text-yellow-600'
                          }`} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm sm:text-base font-medium text-gray-900 truncate">{request.title}</p>
                          <p className="text-xs sm:text-sm text-gray-600">Submitted {formattedDate}</p>
                        </div>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full flex-shrink-0 ${getStatusBadgeColor(request.status)}`}>
                        {request.status.charAt(0).toUpperCase() + request.status.slice(1).replace('_', ' ')}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-4 text-gray-500 text-sm">No maintenance requests</div>
              )}
            </div>

            <button 
              onClick={() => router.push('/tenant/maintenance')}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2.5 sm:py-3 px-4 rounded-lg text-sm sm:text-base font-medium transition-colors cursor-pointer flex items-center justify-center space-x-2"
            >
              <Wrench className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Submit new Request</span>
            </button>
          </div>
        </div>
      </div>
    </TenantDashboardLayout>
  );
};

export default TenantDashboard;
