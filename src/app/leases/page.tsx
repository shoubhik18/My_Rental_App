'use client'

import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { fetchFlats } from '@/store/slices/flatsSlice'
import { fetchTenants } from '@/store/slices/tenantsSlice'
import Layout from '@/components/layout/Layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { 
  FileText, 
  CheckCircle, 
  AlertTriangle, 
  Calendar,
  DollarSign,
  Plus
} from 'lucide-react'

export default function LeasesPage() {
  const dispatch = useAppDispatch()
  const { flats } = useAppSelector((state) => state.flats)
  const { tenants } = useAppSelector((state) => state.tenants)

  useEffect(() => {
    dispatch(fetchFlats())
    dispatch(fetchTenants())
  }, [dispatch])

  // Mock lease data based on occupied flats
  const leases = flats
    .filter(flat => flat.status === 'occupied')
    .map(flat => {
      const tenant = tenants.find(t => t.id === flat.tenant_id)
      return {
        id: flat.id,
        flat: flat,
        tenant: tenant,
        startDate: '2024-01-01',
        endDate: '2024-12-31',
        monthlyRent: flat.monthly_rent,
        securityDeposit: flat.monthly_rent * 2,
        status: 'active'
      }
    })

  const leaseStats = {
    total: leases.length,
    active: leases.filter(l => l.status === 'active').length,
    expired: 0,
    monthlyRevenue: leases.reduce((sum, lease) => sum + lease.monthlyRent, 0)
  }

  return (
    <Layout>
      <div className="p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Lease Management</h1>
            <p className="text-gray-600 mt-2">Manage all lease agreements and contracts</p>
          </div>
          <Button className="bg-black hover:bg-gray-800">
            <Plus className="h-4 w-4 mr-2" />
            Add Lease
          </Button>
        </div>

        {/* Info Banner */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <p className="text-blue-800 text-sm">
            Real-time Mode: All lease data is managed locally with instant updates. Lease status can be updated instantly.
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Leases</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{leaseStats.total}</div>
              <p className="text-xs text-muted-foreground">All lease agreements</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Leases</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{leaseStats.active}</div>
              <p className="text-xs text-green-600">Currently active</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Expired Leases</CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{leaseStats.expired}</div>
              <p className="text-xs text-red-600">Past due date</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Monthly Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">${leaseStats.monthlyRevenue.toLocaleString()}</div>
              <p className="text-xs text-purple-600">From active leases</p>
            </CardContent>
          </Card>
        </div>

        {/* Filter */}
        <div className="flex items-center space-x-2 mb-6">
          <label className="text-sm font-medium">Filter by Status:</label>
          <select className="border border-gray-300 rounded-md px-3 py-2">
            <option value="all">All Leases</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
          </select>
        </div>

        {/* Leases Table */}
        <Card>
          <CardHeader>
            <CardTitle>Lease Records</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium">Flat/Tenant</th>
                    <th className="text-left py-3 px-4 font-medium">Lease Period</th>
                    <th className="text-left py-3 px-4 font-medium">Monthly Rent</th>
                    <th className="text-left py-3 px-4 font-medium">Security Deposit</th>
                    <th className="text-left py-3 px-4 font-medium">Status</th>
                    <th className="text-left py-3 px-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leases.map((lease) => (
                    <tr key={lease.id} className="border-b hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div>
                          <div className="font-medium">
                            Flat {lease.flat.flat_number} / {lease.tenant?.name || 'No tenant'}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm">
                          {lease.startDate} - {lease.endDate}
                        </div>
                        <Badge variant="destructive" className="text-xs mt-1">Expired</Badge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold">${lease.monthlyRent.toLocaleString()}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold">${lease.securityDeposit.toLocaleString()}</div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={lease.status}
                          className="text-sm px-2 py-1 rounded-full border bg-green-100 text-green-800 border-green-200"
                        >
                          <option value="active">Active</option>
                          <option value="expired">Expired</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex space-x-2">
                          <Button variant="outline" size="sm">
                            Edit
                          </Button>
                          <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700">
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Overdue Payment Notification */}
        <div className="fixed bottom-6 right-6 bg-red-500 text-white p-4 rounded-lg shadow-lg">
          <h3 className="font-semibold">Overdue Payment</h3>
          <p className="text-sm">Payment of $2000 is overdue for lease 10</p>
        </div>
      </div>
    </Layout>
  )
} 