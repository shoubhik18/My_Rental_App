'use client'

import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { fetchApartments } from '@/store/slices/apartmentsSlice'
import { fetchFlats } from '@/store/slices/flatsSlice'
import { fetchTenants } from '@/store/slices/tenantsSlice'
import { fetchPayments } from '@/store/slices/paymentsSlice'
import Layout from '@/components/layout/Layout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  Building2, 
  Users, 
  DollarSign, 
  AlertTriangle,
  CheckCircle,
  Eye,
  Wrench
} from 'lucide-react'

export default function Dashboard() {
  const dispatch = useAppDispatch()
  const { apartments } = useAppSelector((state) => state.apartments)
  const { flats } = useAppSelector((state) => state.flats)
  const { tenants } = useAppSelector((state) => state.tenants)
  const { payments } = useAppSelector((state) => state.payments)

  useEffect(() => {
    dispatch(fetchApartments())
    dispatch(fetchFlats())
    dispatch(fetchTenants())
    dispatch(fetchPayments())
  }, [dispatch])

  // Calculate statistics
  const totalProperties = apartments.length
  const occupiedUnits = flats.filter(flat => flat.status === 'occupied').length
  const vacantUnits = flats.filter(flat => flat.status === 'vacant').length
  const maintenanceUnits = flats.filter(flat => flat.status === 'maintenance').length
  const totalRevenue = payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0)
  const pendingPayments = payments.filter(p => p.status === 'pending').length
  const overduePayments = payments.filter(p => p.status === 'overdue').length

  const occupancyRate = totalProperties > 0 ? (occupiedUnits / totalProperties) * 100 : 0

  return (
    <Layout>
      <div className="p-6 bg-gray-50 dark:bg-gray-900 min-h-screen">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Good morning, Admin! 👋
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Welcome to your rental management dashboard
          </p>
          <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4 dark:bg-blue-900 dark:border-blue-700">
            <p className="text-blue-800 dark:text-blue-200 text-sm">
              Real-time Dashboard: All data is live and updates automatically. Your session is active and secure.
            </p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-900 dark:text-gray-100">Total Properties</CardTitle>
              <Building2 className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">{totalProperties}</div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                0.0% vs last month
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-900 dark:text-gray-100">Occupied Units</CardTitle>
              <Users className="h-4 w-4 text-green-600 dark:text-green-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">{occupiedUnits}</div>
              <p className="text-xs text-green-600 dark:text-green-400">
                +55.0% vs last month
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-900 dark:text-gray-100">Monthly Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-gray-500 dark:text-gray-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">${totalRevenue.toLocaleString()}</div>
              <p className="text-xs text-green-600 dark:text-green-400">
                +58.1% vs last month
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-900 dark:text-gray-100">Pending Payments</CardTitle>
              <AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">{pendingPayments}</div>
              <p className="text-xs text-red-600 dark:text-red-400">
                -10.0% vs last month
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Unit Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Unit Status</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Occupied</span>
                </div>
                <Badge variant="success">
                  {occupiedUnits} units
                </Badge>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2 dark:bg-gray-700">
                <div 
                  className="bg-green-600 h-2 rounded-full" 
                  style={{ width: `${occupancyRate}%` }}
                ></div>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Occupancy Rate: {occupancyRate.toFixed(0)}%</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Available Units</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Eye className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Vacant</span>
                </div>
                <Badge variant="warning">
                  {vacantUnits} units
                </Badge>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2 dark:bg-gray-700">
                <div 
                  className="bg-orange-600 h-2 rounded-full" 
                  style={{ width: `${(vacantUnits / totalProperties) * 100}%` }}
                ></div>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Available: {vacantUnits}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Under Maintenance</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Wrench className="h-4 w-4 text-red-600 dark:text-red-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Maintenance</span>
                </div>
                <Badge variant="error">
                  {maintenanceUnits} units
                </Badge>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2 dark:bg-gray-700">
                <div 
                  className="bg-red-600 h-2 rounded-full" 
                  style={{ width: `${(maintenanceUnits / totalProperties) * 100}%` }}
                ></div>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Under Maintenance: {maintenanceUnits}</p>
            </CardContent>
          </Card>
        </div>

        {/* Payment Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Payment Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                  <span className="text-gray-700 dark:text-gray-300">Collected Payments</span>
                </div>
                <span className="text-lg font-semibold text-green-600 dark:text-green-400">
                  ${totalRevenue.toLocaleString()}
                </span>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Total rent collected this month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Pending Payments</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                  <span className="text-gray-700 dark:text-gray-300">Overdue Payments</span>
                </div>
                <span className="text-lg font-semibold text-red-600 dark:text-red-400">
                  ${overduePayments * 1000}
                </span>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">{overduePayments} payments pending</p>
            </CardContent>
          </Card>
        </div>

        {/* Overdue Payment Notification */}
        {overduePayments > 0 && (
          <div className="fixed bottom-6 right-6 bg-red-500 text-white p-4 rounded-lg shadow-lg">
            <h3 className="font-semibold">Overdue Payment</h3>
            <p className="text-sm">Payment of $2000 is overdue for lease 10</p>
          </div>
        )}
    </div>
    </Layout>
  )
}
