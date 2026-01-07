'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { Bell, Plus, Search, Filter, AlertTriangle, CheckCircle, Clock, TrendingUp, Loader2, Eye, CheckCircle2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface UtilityPayment {
  id: string;
  payment_type: string;
  amount: string;
  date_paid: string | null;
  due_date: string | null;
  status: 'pending' | 'paid' | 'overdue' | 'rejected' | 'failed';
  invoice_url: string | null;
  method_of_payment: string | null;
  transaction_reference: string | null;
  created_at: string;
  payer: {
    id: string;
    full_name: string;
    email: string;
    phone_number: string;
  };
  flat: {
    id: string;
    number: string;
    apartment: {
      id: string;
      name: string;
      full_address: string;
    };
  };
}

interface UtilityStats {
  total: number;
  paid: number;
  pending: number;
  overdue: number;
}

const LandlordUtilities = () => {
  const { user } = useAuth();
  const [payments, setPayments] = useState<UtilityPayment[]>([]);
  const [stats, setStats] = useState<UtilityStats>({
    total: 0,
    paid: 0,
    pending: 0,
    overdue: 0
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState<string>('all');

  useEffect(() => {
    if (user?.id) {
      fetchUtilityPayments();
    }
  }, [user?.id, statusFilter, paymentTypeFilter]);

  const fetchUtilityPayments = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      let url = `/api/utilities/payments?user_id=${user.id}&user_type=${user.user_type}`;
      
      if (statusFilter !== 'all') {
        url += `&status=${statusFilter}`;
      }
      
      if (paymentTypeFilter !== 'all') {
        url += `&payment_type=${paymentTypeFilter}`;
      }

      const response = await fetch(url);
      const data = await response.json();

      if (response.ok) {
        setPayments(data.payments || []);
        setStats(data.stats || { total: 0, paid: 0, pending: 0, overdue: 0 });
      } else {
        toast.error(data.error || 'Failed to fetch utility payments');
      }
    } catch (error) {
      console.error('Error fetching utility payments:', error);
      toast.error('An error occurred while fetching utility payments');
    } finally {
      setLoading(false);
    }
  };

  const handleApprovePayment = async (paymentId: string) => {
    if (!user?.id) return;
    try {
      const response = await fetch(`/api/payments/${paymentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'paid',
          user_id: user.id,
          user_type: user.user_type
        })
      });

      const data = await response.json();
      if (response.ok) {
        toast.success('Payment approved successfully');
        fetchUtilityPayments();
      } else {
        toast.error(data.error || 'Failed to approve payment');
      }
    } catch (error) {
      console.error('Error approving payment:', error);
      toast.error('Failed to approve payment');
    }
  };

  const handleRejectPayment = async (paymentId: string) => {
    if (!user?.id) return;
    try {
      const response = await fetch(`/api/payments/${paymentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'rejected',
          user_id: user.id,
          user_type: user.user_type
        })
      });

      const data = await response.json();
      if (response.ok) {
        toast.success('Payment rejected');
        fetchUtilityPayments();
      } else {
        toast.error(data.error || 'Failed to reject payment');
      }
    } catch (error) {
      console.error('Error rejecting payment:', error);
      toast.error('Failed to reject payment');
    }
  };

  const getPaymentTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      electricity_bill: 'Electricity',
      gas_bill: 'Gas',
      water_bill: 'Water',
      maintenance_fee: 'Maintenance',
      other: 'Other'
    };
    return labels[type] || type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'pending':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'overdue':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'rejected':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const formatCurrency = (amount: string | number) => {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return `₹${num.toLocaleString('en-IN')}`;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  return (
    <LandlordDashboardLayout>
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Utilities</h1>
            <p className="text-gray-600 text-lg">Manage utility bills and services</p>
          </div>
          <button className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2">
            <Plus className="w-5 h-5" />
            <span>Add Utility Bill</span>
          </button>
        </div>
      </div>

      {/* Utility Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* Total Bills */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Bills</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.total)}</p>
              <p className="text-sm text-blue-600">{payments.length} payment{payments.length !== 1 ? 's' : ''}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Bell className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        {/* Paid Bills */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Paid</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.paid)}</p>
              <p className="text-sm text-green-600">
                {stats.total > 0 ? Math.round((stats.paid / stats.total) * 100) : 0}% completed
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        {/* Pending Bills */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Pending</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.pending)}</p>
              <p className="text-sm text-orange-600">
                {payments.filter(p => p.status === 'pending').length} bill{payments.filter(p => p.status === 'pending').length !== 1 ? 's' : ''} due
              </p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>

        {/* Overdue Bills */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Overdue</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.overdue)}</p>
              <p className="text-sm text-red-600">
                {payments.filter(p => p.status === 'overdue').length} bill{payments.filter(p => p.status === 'overdue').length !== 1 ? 's' : ''} overdue
              </p>
            </div>
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-red-600" />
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
              placeholder="Search utility bills..."
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 placeholder-gray-400"
            />
          </div>
          <select
            value={paymentTypeFilter}
            onChange={(e) => setPaymentTypeFilter(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
          >
            <option value="all">All Types</option>
            <option value="electricity_bill">Electricity</option>
            <option value="gas_bill">Gas</option>
            <option value="water_bill">Water</option>
            <option value="maintenance_fee">Maintenance</option>
            <option value="other">Other</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
          >
            <option value="all">All Status</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="overdue">Overdue</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Utility Bills List */}
      {loading ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
        </div>
      ) : payments.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
          <Bell className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 text-lg">No utility payments found</p>
          <p className="text-sm text-gray-500 mt-2">Payments for utilities (electricity, gas, water, etc.) will appear here</p>
        </div>
      ) : (
        <div className="space-y-6">
          {payments.map((payment) => (
            <div key={payment.id} className={`bg-white rounded-xl shadow-sm border ${getStatusColor(payment.status)} p-6`}>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-3">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      payment.status === 'paid' ? 'bg-green-100 text-green-800' :
                      payment.status === 'pending' ? 'bg-orange-100 text-orange-800' :
                      payment.status === 'overdue' ? 'bg-red-100 text-red-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                    </span>
                    {payment.date_paid && (
                      <span className="text-sm text-gray-500">
                        {payment.status === 'paid' ? 'Paid' : 'Due'}: {formatDate(payment.date_paid)}
                      </span>
                    )}
                    {payment.due_date && payment.status !== 'paid' && (
                      <span className="text-sm text-gray-500">
                        Due: {formatDate(payment.due_date)}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    {getPaymentTypeLabel(payment.payment_type)} Bill - {payment.flat?.apartment?.name || 'N/A'}
                  </h3>
                  <p className="text-gray-600 mb-3">
                    Payment from {payment.payer?.full_name || 'Unknown Tenant'} for Unit {payment.flat?.number || 'N/A'}
                  </p>
                  <div className="flex items-center space-x-6 text-sm text-gray-600">
                    <span>Property: {payment.flat?.apartment?.name || 'N/A'}</span>
                    <span>Tenant: {payment.payer?.email || 'N/A'}</span>
                    {payment.transaction_reference && (
                      <span>Ref: {payment.transaction_reference}</span>
                    )}
                  </div>
                </div>
                <div className="text-right ml-6">
                  <div className="text-2xl font-bold text-gray-900 mb-2">{formatCurrency(payment.amount)}</div>
                  {payment.status === 'pending' && (
                    <div className="text-sm text-orange-600 mb-3">Awaiting approval</div>
                  )}
                  {payment.status === 'paid' && (
                    <div className="text-sm text-green-600 mb-3">Paid on {formatDate(payment.date_paid)}</div>
                  )}
                  {payment.status === 'overdue' && (
                    <div className="text-sm text-red-600 mb-3">Overdue</div>
                  )}
                  <div className="flex space-x-2">
                    {payment.invoice_url && (
                      <a
                        href={payment.invoice_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center space-x-1"
                      >
                        <Eye className="w-4 h-4" />
                        <span>View Proof</span>
                      </a>
                    )}
                    {payment.status === 'pending' && (
                      <>
                        <button
                          onClick={() => handleApprovePayment(payment.id)}
                          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center space-x-1"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Approve</span>
                        </button>
                        <button
                          onClick={() => handleRejectPayment(payment.id)}
                          className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center space-x-1"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Utility Usage Chart */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mt-8">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold text-gray-900">Utility Usage Trends</h3>
          <select className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900">
            <option>Last 6 Months</option>
            <option>Last Year</option>
            <option>Last 2 Years</option>
          </select>
        </div>
        
        {/* Chart Placeholder */}
        <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
          <div className="text-center">
            <TrendingUp className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">Utility usage chart will be displayed here</p>
            <p className="text-sm text-gray-400">Showing consumption trends over time</p>
          </div>
        </div>
      </div>
    </LandlordDashboardLayout>
  );
};

export default LandlordUtilities;
