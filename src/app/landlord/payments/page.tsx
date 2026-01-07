'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { CreditCard, TrendingUp, Calendar, Filter, Download, Eye, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface Payment {
  id: string;
  payment_type: string;
  amount: string;
  date_paid: string | null;
  due_date: string | null;
  status: 'pending' | 'paid' | 'overdue' | 'rejected' | 'failed';
  invoice_url: string | null;
  method_of_payment: string | null;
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

interface PaymentStats {
  totalCollected: number;
  pending: number;
  overdue: number;
  collectionRate: number;
}

const LandlordPayments = () => {
  const { user } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [stats, setStats] = useState<PaymentStats>({
    totalCollected: 0,
    pending: 0,
    overdue: 0,
    collectionRate: 0
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState<string>('all');
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id) {
      fetchPayments();
    }
  }, [user?.id, statusFilter, paymentTypeFilter]);

  const fetchPayments = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      let url = `/api/payments/landlord?user_id=${user.id}&user_type=${user.user_type}`;
      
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
        setStats(data.stats || {
          totalCollected: 0,
          pending: 0,
          overdue: 0,
          collectionRate: 0
        });
      } else {
        toast.error(data.error || 'Failed to fetch payments');
      }
    } catch (error) {
      console.error('Error fetching payments:', error);
      toast.error('Failed to fetch payments');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (paymentId: string, newStatus: 'paid' | 'rejected') => {
    if (!user) return;
    try {
      setUpdatingStatus(paymentId);
      const response = await fetch(`/api/payments/${paymentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          user_id: user.id,
          user_type: user.user_type
        })
      });

      const data = await response.json();
      if (response.ok) {
        toast.success(`Payment ${newStatus === 'paid' ? 'approved' : 'rejected'} successfully`);
        fetchPayments();
      } else {
        toast.error(data.error || `Failed to ${newStatus} payment`);
      }
    } catch (error) {
      console.error('Error updating payment status:', error);
      toast.error('Failed to update payment status');
    } finally {
      setUpdatingStatus(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'overdue':
        return 'bg-red-100 text-red-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'failed':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPaymentTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      rent: 'Rent',
      electricity_bill: 'Electricity',
      gas_bill: 'Gas',
      water_bill: 'Water',
      maintenance_fee: 'Maintenance',
      other: 'Other'
    };
    return labels[type] || type;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(parseFloat(amount));
  };

  return (
    <LandlordDashboardLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Payments</h1>
        <p className="text-gray-600 text-lg">Track rent collections and payment history</p>
      </div>

      {/* Payment Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* Total Collected */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Collected</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.totalCollected.toString())}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        {/* Pending Payments */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Pending Payments</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.pending.toString())}</p>
              <p className="text-sm text-orange-600">
                {payments.filter(p => p.status === 'pending').length} payments
              </p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <CreditCard className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>

        {/* Overdue Payments */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Overdue</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.overdue.toString())}</p>
              <p className="text-sm text-red-600">
                {payments.filter(p => p.status === 'overdue').length} payments
              </p>
            </div>
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
              <CreditCard className="w-6 h-6 text-red-600" />
            </div>
          </div>
        </div>

        {/* Collection Rate */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Collection Rate</p>
              <p className="text-2xl font-bold text-gray-900">{stats.collectionRate}%</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters and Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 flex gap-4">
            <div className="relative flex-1">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className="relative flex-1">
              <select
                value={paymentTypeFilter}
                onChange={(e) => setPaymentTypeFilter(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
              >
                <option value="all">All Types</option>
                <option value="rent">Rent</option>
                <option value="electricity_bill">Electricity</option>
                <option value="gas_bill">Gas</option>
                <option value="water_bill">Water</option>
                <option value="maintenance_fee">Maintenance</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Payment History Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Payment History</h3>
        </div>
        
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
          </div>
        ) : payments.length === 0 ? (
          <div className="text-center py-12">
            <CreditCard className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">No payments found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tenant</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Property</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date Paid</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {payments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center">
                          <span className="text-white text-sm font-medium">
                            {payment.payer?.full_name?.charAt(0).toUpperCase() || 'T'}
                          </span>
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-900">{payment.payer?.full_name || 'Unknown Tenant'}</div>
                          <div className="text-sm text-gray-500">{payment.payer?.email || 'N/A'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{payment.flat?.apartment?.name || 'N/A'}</div>
                      <div className="text-sm text-gray-500">Unit {payment.flat?.number || 'N/A'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{getPaymentTypeLabel(payment.payment_type)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{formatCurrency(payment.amount)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{formatDate(payment.date_paid)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(payment.status)}`}>
                        {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        {payment.invoice_url && (
                          <button
                            onClick={() => window.open(payment.invoice_url!, '_blank')}
                            className="text-purple-600 hover:text-purple-900 cursor-pointer flex items-center space-x-1"
                            title="View Payment Proof"
                          >
                            <Eye className="w-4 h-4" />
                            <span>View</span>
                          </button>
                        )}
                        {payment.status === 'pending' && (
                          <>
                            <button
                              onClick={() => handleUpdateStatus(payment.id, 'paid')}
                              disabled={updatingStatus === payment.id}
                              className="text-green-600 hover:text-green-900 cursor-pointer flex items-center space-x-1 disabled:opacity-50"
                              title="Approve Payment"
                            >
                              {updatingStatus === payment.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <CheckCircle className="w-4 h-4" />
                              )}
                              <span>Approve</span>
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(payment.id, 'rejected')}
                              disabled={updatingStatus === payment.id}
                              className="text-red-600 hover:text-red-900 cursor-pointer flex items-center space-x-1 disabled:opacity-50"
                              title="Reject Payment"
                            >
                              {updatingStatus === payment.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <XCircle className="w-4 h-4" />
                              )}
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </LandlordDashboardLayout>
  );
};

export default LandlordPayments;
