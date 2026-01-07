'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import TenantDashboardLayout from '@/components/dashboard/TenantDashboardLayout';
import { CreditCard, Building2, Loader2, Upload, X, FileText, Eye, Download, Plus, Filter } from 'lucide-react';
import toast from 'react-hot-toast';

interface BankAccount {
  display_name: string;
  bank_name: string;
  account_holder_name: string;
  account_number: string;
  ifsc_code: string;
  upi_id: string | null;
}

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

const TenantPayments = () => {
  const { user } = useAuth();
  const [bankAccount, setBankAccount] = useState<BankAccount | null>(null);
  const [loadingBankAccount, setLoadingBankAccount] = useState(false);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [paymentTypeFilter, setPaymentTypeFilter] = useState<string>('all');

  // Form state
  const [formData, setFormData] = useState({
    payment_type: 'rent',
    amount: '',
    due_date: '',
    method_of_payment: 'bank_transfer'
  });

  useEffect(() => {
    if (user?.id) {
      fetchBankAccountDetails();
      fetchPayments();
    }
  }, [user?.id]);

  const fetchBankAccountDetails = async () => {
    if (!user?.id) return;
    try {
      setLoadingBankAccount(true);
      const response = await fetch(`/api/tenant/flat/bank-account?user_id=${user.id}`);
      const data = await response.json();

      if (response.ok && data.bank_account) {
        setBankAccount(data.bank_account);
      } else {
        console.log('Bank account not found for this flat');
      }
    } catch (error) {
      console.error('Error fetching bank account details:', error);
      toast.error('Failed to load bank account details');
    } finally {
      setLoadingBankAccount(false);
    }
  };

  const fetchPayments = async () => {
    if (!user?.id) return;
    try {
      setLoadingPayments(true);
      const url = paymentTypeFilter !== 'all' 
        ? `/api/payments?user_id=${user.id}&user_type=tenant&payment_type=${paymentTypeFilter}`
        : `/api/payments?user_id=${user.id}&user_type=tenant`;
      const response = await fetch(url);
      const data = await response.json();

      if (response.ok) {
        setPayments(data.payments || []);
      } else {
        toast.error(data.error || 'Failed to fetch payments');
      }
    } catch (error) {
      console.error('Error fetching payments:', error);
      toast.error('Failed to fetch payments');
    } finally {
      setLoadingPayments(false);
    }
  };

  useEffect(() => {
    if (user?.id) {
      fetchPayments();
    }
  }, [paymentTypeFilter, user?.id]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be less than 10MB');
      return;
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('File must be an image (JPEG, PNG, WebP) or PDF');
      return;
    }

    setSelectedFile(file);

    // Create preview for images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFilePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFilePreview(null);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedFile) return;

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    try {
      setUploading(true);
      const submitFormData = new FormData();
      submitFormData.append('payment_type', formData.payment_type);
      submitFormData.append('amount', formData.amount);
      if (formData.due_date) {
        submitFormData.append('due_date', formData.due_date);
      }
      submitFormData.append('method_of_payment', formData.method_of_payment);
      submitFormData.append('payment_proof', selectedFile);
      submitFormData.append('user_id', user.id);
      submitFormData.append('user_type', 'tenant');

      const response = await fetch('/api/payments', {
        method: 'POST',
        body: submitFormData
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Payment submitted successfully!');
        setShowPaymentForm(false);
        setSelectedFile(null);
        setFilePreview(null);
        setFormData({
          payment_type: 'rent',
          amount: '',
          due_date: '',
          method_of_payment: 'bank_transfer'
        });
        fetchPayments();
      } else {
        toast.error(data.error || 'Failed to submit payment');
      }
    } catch (error) {
      console.error('Error submitting payment:', error);
      toast.error('Failed to submit payment');
    } finally {
      setUploading(false);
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
    <TenantDashboardLayout>
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Payments</h1>
            <p className="text-gray-600 text-lg">Manage your rent payments and view history</p>
          </div>
          <button
            onClick={() => setShowPaymentForm(!showPaymentForm)}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
          >
            <Plus className="w-5 h-5" />
            <span>{showPaymentForm ? 'Cancel' : 'Make Payment'}</span>
          </button>
        </div>
      </div>

      {/* Payment Upload Form */}
      {showPaymentForm && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Submit Payment</h2>
          <form onSubmit={handleSubmitPayment} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.payment_type}
                  onChange={(e) => setFormData({ ...formData, payment_type: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  required
                >
                  <option value="rent">Rent</option>
                  <option value="electricity_bill">Electricity</option>
                  <option value="gas_bill">Gas</option>
                  <option value="water_bill">Water</option>
                  <option value="maintenance_fee">Maintenance</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Amount <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  placeholder="0.00"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Due Date (Optional)
                </label>
                <input
                  type="date"
                  value={formData.due_date}
                  onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Method <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.method_of_payment}
                  onChange={(e) => setFormData({ ...formData, method_of_payment: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  required
                >
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="online">Online</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payment Proof <span className="text-red-500">*</span>
              </label>
              {!selectedFile ? (
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-purple-500 transition-colors">
                  <input
                    type="file"
                    id="payment-proof"
                    accept="image/*,application/pdf"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <label
                    htmlFor="payment-proof"
                    className="cursor-pointer flex flex-col items-center"
                  >
                    <Upload className="w-8 h-8 text-gray-400 mb-2" />
                    <span className="text-sm text-gray-600">Click to upload payment proof</span>
                    <span className="text-xs text-gray-500 mt-1">Images or PDF (max 10MB)</span>
                  </label>
                </div>
              ) : (
                <div className="border border-gray-300 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      {filePreview ? (
                        <img src={filePreview} alt="Preview" className="w-16 h-16 object-cover rounded" />
                      ) : (
                        <FileText className="w-8 h-8 text-gray-400" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-gray-900">{selectedFile.name}</p>
                        <p className="text-xs text-gray-500">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveFile}
                      className="text-red-600 hover:text-red-700"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowPaymentForm(false);
                  setSelectedFile(null);
                  setFilePreview(null);
                }}
                className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading || !selectedFile}
                className="px-6 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white rounded-lg font-medium transition-colors cursor-pointer"
              >
                {uploading ? 'Submitting...' : 'Submit Payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Bank Account Details */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-gray-900">Payment Bank Account</h2>
          <div className="flex items-center space-x-2">
            <CreditCard className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-medium text-blue-600">Payment Details</span>
          </div>
        </div>

        {loadingBankAccount ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : bankAccount ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Display Name</h3>
              <p className="text-lg font-semibold text-gray-900">{bankAccount.display_name}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Bank Name</h3>
              <p className="text-lg font-semibold text-gray-900">{bankAccount.bank_name}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Account Holder Name</h3>
              <p className="text-lg font-semibold text-gray-900">{bankAccount.account_holder_name}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Account Number</h3>
              <p className="text-lg font-semibold text-gray-900">{bankAccount.account_number}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">IFSC Code</h3>
              <p className="text-lg font-semibold text-gray-900">{bankAccount.ifsc_code}</p>
            </div>
            {bankAccount.upi_id && (
              <div>
                <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">UPI ID</h3>
                <p className="text-lg font-semibold text-gray-900">{bankAccount.upi_id}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <Building2 className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">Bank account details not configured for your flat</p>
            <p className="text-sm text-gray-500 mt-2">Please contact your landlord</p>
          </div>
        )}
      </div>

      {/* Payment History */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Payment History</h2>
          <div className="flex items-center space-x-3">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={paymentTypeFilter}
              onChange={(e) => setPaymentTypeFilter(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-sm text-gray-900"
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

        {loadingPayments ? (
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
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date Paid</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Proof</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {payments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{getPaymentTypeLabel(payment.payment_type)}</div>
                      <div className="text-sm text-gray-500">{payment.flat.apartment.name} - Flat {payment.flat.number}</div>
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
                    <td className="px-6 py-4 whitespace-nowrap">
                      {payment.invoice_url ? (
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => window.open(payment.invoice_url!, '_blank')}
                            className="text-purple-600 hover:text-purple-900 cursor-pointer flex items-center space-x-1"
                          >
                            <Eye className="w-4 h-4" />
                            <span className="text-sm">View</span>
                          </button>
                          <button
                            onClick={() => {
                              const link = document.createElement('a');
                              link.href = payment.invoice_url!;
                              link.download = `payment-proof-${payment.id}.pdf`;
                              link.target = '_blank';
                              link.click();
                            }}
                            className="text-blue-600 hover:text-blue-900 cursor-pointer flex items-center space-x-1"
                          >
                            <Download className="w-4 h-4" />
                            <span className="text-sm">Download</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-400">No proof</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </TenantDashboardLayout>
  );
};

export default TenantPayments;
