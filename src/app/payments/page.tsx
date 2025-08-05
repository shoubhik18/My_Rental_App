'use client'

import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { fetchPayments, addPayment, updatePayment, deletePayment } from '@/store/slices/paymentsSlice'
import { fetchFlats } from '@/store/slices/flatsSlice'
import { fetchTenants } from '@/store/slices/tenantsSlice'
import Layout from '@/components/layout/Layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { 
  DollarSign, 
  Clock, 
  AlertTriangle, 
  CheckCircle,
  Plus,
  Calendar,
  CreditCard,
  Edit,
  Trash2,
  Building2,
  Users
} from 'lucide-react'

export default function PaymentsPage() {
  const dispatch = useAppDispatch()
  const { payments, loading } = useAppSelector((state) => state.payments)
  const { flats } = useAppSelector((state) => state.flats)
  const { tenants } = useAppSelector((state) => state.tenants)
  const [statusFilter, setStatusFilter] = useState('all')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingPayment, setEditingPayment] = useState<any>(null)

  useEffect(() => {
    dispatch(fetchPayments())
    dispatch(fetchFlats())
    dispatch(fetchTenants())
  }, [dispatch])

  const filteredPayments = statusFilter === 'all' 
    ? payments 
    : payments.filter(payment => payment.status === statusFilter)

  const paymentStats = {
    totalCollected: payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0),
    pendingAmount: payments.filter(p => p.status === 'pending').reduce((sum, p) => sum + p.amount, 0),
    overdueAmount: payments.filter(p => p.status === 'overdue').reduce((sum, p) => sum + p.amount, 0),
    totalPayments: payments.length,
  }

  const getPaymentDetails = (payment: any) => {
    const flat = flats.find(f => f.id === payment.flat_id)
    const tenant = tenants.find(t => t.id === payment.tenant_id)
    return { flat, tenant }
  }

  const handleAddPayment = async (formData: any) => {
    try {
      await dispatch(addPayment({
        flat_id: formData.flat_id,
        tenant_id: formData.tenant_id,
        amount: parseFloat(formData.amount),
        due_date: formData.due_date,
        payment_date: formData.payment_date || null,
        payment_method: formData.payment_method,
        status: formData.status,
        notes: formData.notes,
      })).unwrap()
      setShowAddForm(false)
    } catch (error) {
      console.error('Failed to add payment:', error)
    }
  }

  const handleUpdatePayment = async (id: string, formData: any) => {
    try {
      await dispatch(updatePayment({
        id,
        flat_id: formData.flat_id,
        tenant_id: formData.tenant_id,
        amount: parseFloat(formData.amount),
        due_date: formData.due_date,
        payment_date: formData.payment_date || null,
        payment_method: formData.payment_method,
        status: formData.status,
        notes: formData.notes,
      })).unwrap()
      setEditingPayment(null)
    } catch (error) {
      console.error('Failed to update payment:', error)
    }
  }

  const handleDeletePayment = async (id: string) => {
    if (confirm('Are you sure you want to delete this payment?')) {
      try {
        await dispatch(deletePayment(id)).unwrap()
      } catch (error) {
        console.error('Failed to delete payment:', error)
      }
    }
  }

  return (
    <Layout>
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Payments Management</h1>
            <p className="text-gray-600 mt-2">Track and manage all rent payments</p>
          </div>
          <Button onClick={() => setShowAddForm(true)} className="bg-black hover:bg-gray-800">
            <Plus className="h-4 w-4 mr-2" />
            Add Payment
          </Button>
        </div>

        {/* Info Banner */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <p className="text-blue-800 text-sm">
            Real-time Mode: All changes are saved locally and persist between sessions. Payment status can be updated instantly.
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Collected</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">${paymentStats.totalCollected.toLocaleString()}</div>
              <p className="text-xs text-green-600">{payments.filter(p => p.status === 'paid').length} payments</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Payments</CardTitle>
              <Clock className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">${paymentStats.pendingAmount.toLocaleString()}</div>
              <p className="text-xs text-orange-600">{payments.filter(p => p.status === 'pending').length} payments</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Overdue Payments</CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">${paymentStats.overdueAmount.toLocaleString()}</div>
              <p className="text-xs text-red-600">{payments.filter(p => p.status === 'overdue').length} payments</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Payments</CardTitle>
              <DollarSign className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{paymentStats.totalPayments}</div>
              <p className="text-xs text-blue-600">All time payments</p>
            </CardContent>
          </Card>
        </div>

        {/* Filter */}
        <div className="flex items-center space-x-2 mb-6">
          <label className="text-sm font-medium">Filter by Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2"
          >
            <option value="all">All Payments</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="overdue">Overdue</option>
          </select>
        </div>

        {/* Payments Table */}
        <Card>
          <CardHeader>
            <CardTitle>Payment Records</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium">Flat/Tenant</th>
                    <th className="text-left py-3 px-4 font-medium">Amount</th>
                    <th className="text-left py-3 px-4 font-medium">
                      <div className="flex items-center space-x-1">
                        <Calendar className="h-4 w-4" />
                        <span>Due Date</span>
                      </div>
                    </th>
                    <th className="text-left py-3 px-4 font-medium">
                      <div className="flex items-center space-x-1">
                        <CreditCard className="h-4 w-4" />
                        <span>Payment Method</span>
                      </div>
                    </th>
                    <th className="text-left py-3 px-4 font-medium">Status</th>
                    <th className="text-left py-3 px-4 font-medium">Notes</th>
                    <th className="text-left py-3 px-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((payment) => {
                    const { flat, tenant } = getPaymentDetails(payment)
                    return (
                      <tr key={payment.id} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-4">
                          <div>
                            <div className="font-medium">
                              {flat ? `Flat ${flat.flat_number}` : 'N/A'} / {tenant?.name || 'N/A'}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold">${payment.amount.toLocaleString()}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-sm">{new Date(payment.due_date).toLocaleDateString()}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-sm capitalize">{payment.payment_method.replace('_', ' ')}</div>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={payment.status}
                            onChange={(e) => {
                              dispatch(updatePayment({
                                id: payment.id,
                                status: e.target.value as 'paid' | 'pending' | 'overdue'
                              }))
                            }}
                            className={`text-sm px-2 py-1 rounded-full border ${
                              payment.status === 'paid' ? 'bg-green-100 text-green-800 border-green-200' :
                              payment.status === 'pending' ? 'bg-orange-100 text-orange-800 border-orange-200' :
                              'bg-red-100 text-red-800 border-red-200'
                            }`}
                          >
                            <option value="paid">Paid</option>
                            <option value="pending">Pending</option>
                            <option value="overdue">Overdue</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-sm text-gray-600">{payment.notes || 'Monthly rent payment'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingPayment(payment)}
                            >
                              <Edit className="h-4 w-4 mr-1" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeletePayment(payment.id)}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Add/Edit Modal */}
        {(showAddForm || editingPayment) && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
              <h2 className="text-xl font-semibold mb-4">
                {editingPayment ? 'Edit Payment' : 'Add New Payment'}
              </h2>
              
              <form onSubmit={(e) => {
                e.preventDefault()
                const formData = new FormData(e.currentTarget)
                const data = Object.fromEntries(formData)
                
                if (editingPayment) {
                  handleUpdatePayment(editingPayment.id, data)
                } else {
                  handleAddPayment(data)
                }
              }}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Flat</label>
                    <select
                      name="flat_id"
                      defaultValue={editingPayment?.flat_id || ''}
                      className="w-full border border-gray-300 rounded-md px-3 py-2"
                      required
                    >
                      <option value="">Select Flat</option>
                      {flats.map(flat => (
                        <option key={flat.id} value={flat.id}>
                          Flat {flat.flat_number} - ${flat.monthly_rent}/month
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Tenant</label>
                    <select
                      name="tenant_id"
                      defaultValue={editingPayment?.tenant_id || ''}
                      className="w-full border border-gray-300 rounded-md px-3 py-2"
                      required
                    >
                      <option value="">Select Tenant</option>
                      {tenants.map(tenant => (
                        <option key={tenant.id} value={tenant.id}>
                          {tenant.name} - {tenant.email}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Amount</label>
                    <Input
                      name="amount"
                      type="number"
                      step="0.01"
                      defaultValue={editingPayment?.amount}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Due Date</label>
                    <Input
                      name="due_date"
                      type="date"
                      defaultValue={editingPayment?.due_date}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Payment Date (Optional)</label>
                    <Input
                      name="payment_date"
                      type="date"
                      defaultValue={editingPayment?.payment_date}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Payment Method</label>
                    <select
                      name="payment_method"
                      defaultValue={editingPayment?.payment_method || 'bank_transfer'}
                      className="w-full border border-gray-300 rounded-md px-3 py-2"
                      required
                    >
                      <option value="cash">Cash</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="check">Check</option>
                      <option value="online">Online</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Status</label>
                    <select
                      name="status"
                      defaultValue={editingPayment?.status || 'pending'}
                      className="w-full border border-gray-300 rounded-md px-3 py-2"
                      required
                    >
                      <option value="paid">Paid</option>
                      <option value="pending">Pending</option>
                      <option value="overdue">Overdue</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Notes</label>
                    <Input
                      name="notes"
                      defaultValue={editingPayment?.notes}
                      placeholder="Monthly rent payment"
                    />
                  </div>

                  <div className="flex space-x-2 pt-4">
                    <Button type="submit" className="flex-1">
                      {editingPayment ? 'Update Payment' : 'Add Payment'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShowAddForm(false)
                        setEditingPayment(null)
                      }}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
} 