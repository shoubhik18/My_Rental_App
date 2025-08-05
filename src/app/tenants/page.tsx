'use client'

import { useState, useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { 
  fetchTenants, 
  addTenant, 
  updateTenant, 
  deleteTenant,
  assignTenantToFlat,
  clearError 
} from '@/store/slices/tenantsSlice'
import { fetchFlats } from '@/store/slices/flatsSlice'
import { fetchApartments } from '@/store/slices/apartmentsSlice'
import Layout from '@/components/layout/Layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  Plus, 
  Edit, 
  Trash2, 
  Users, 
  Home,
  Phone,
  Mail,
  Calendar,
  Search,
  Filter,
  X,
  MapPin
} from 'lucide-react'

export default function TenantsPage() {
  const dispatch = useAppDispatch()
  const { tenants, loading, error } = useAppSelector((state) => state.tenants)
  const { flats } = useAppSelector((state) => state.flats)
  const { apartments } = useAppSelector((state) => state.apartments)

  const [showForm, setShowForm] = useState(false)
  const [editingTenant, setEditingTenant] = useState<any>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    lease_start_date: '',
    lease_end_date: '',
    rent_amount: 0,
    status: 'inactive' as 'active' | 'inactive' | 'pending',
    flat_id: ''
  })

  useEffect(() => {
    dispatch(fetchTenants())
    dispatch(fetchFlats())
    dispatch(fetchApartments())
  }, [dispatch])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Prepare tenant data
    const tenantData = {
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      lease_start_date: formData.lease_start_date || undefined,
      lease_end_date: formData.lease_end_date || undefined,
      rent_amount: formData.rent_amount,
      status: formData.status
    }
    
    if (editingTenant) {
      await dispatch(updateTenant({ 
        id: editingTenant.id, 
        ...tenantData
      }))
      
      // Handle flat assignment for editing tenant
      if (formData.flat_id) {
        await dispatch(assignTenantToFlat({ 
          tenantId: editingTenant.id, 
          flatId: formData.flat_id 
        }))
      }
    } else {
      const newTenant = await dispatch(addTenant(tenantData))
      
      // Handle flat assignment for new tenant
      if (formData.flat_id && newTenant.payload) {
        await dispatch(assignTenantToFlat({ 
          tenantId: newTenant.payload.id, 
          flatId: formData.flat_id 
        }))
      }
    }
    
    handleCancel()
  }

  const handleEdit = (tenant: any) => {
    setEditingTenant(tenant)
    // Find the flat assigned to this tenant
    const assignedFlat = flats.find(f => f.tenant_id === tenant.id)
    setFormData({
      name: tenant.name,
      email: tenant.email,
      phone: tenant.phone,
      lease_start_date: tenant.lease_start_date || '',
      lease_end_date: tenant.lease_end_date || '',
      rent_amount: tenant.rent_amount,
      status: tenant.status as 'active' | 'inactive' | 'pending',
      flat_id: assignedFlat ? assignedFlat.id : ''
    })
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this tenant?')) {
      await dispatch(deleteTenant(id))
    }
  }

  const handleCancel = () => {
    setShowForm(false)
      setEditingTenant(null)
    setFormData({
      name: '',
      email: '',
      phone: '',
      lease_start_date: '',
      lease_end_date: '',
      rent_amount: 0,
      status: 'inactive' as 'active' | 'inactive' | 'pending',
      flat_id: ''
    })
  }

  const getTenantFlatInfo = (tenantId: string) => {
    const flat = flats.find(f => f.tenant_id === tenantId)
    if (!flat) return null
    
    const apartment = apartments.find(a => a.id === flat.apartment_id)
    return {
      flat_number: flat.flat_number,
      apartment_name: apartment ? apartment.name : 'Unknown Apartment'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'success'
      case 'inactive':
        return 'secondary'
      case 'pending':
        return 'warning'
      default:
        return 'secondary'
    }
  }

  const filteredTenants = tenants.filter(tenant => {
    const matchesSearch = tenant.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         tenant.email.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesFilter = filterStatus === 'all' || tenant.status === filterStatus
    
    return matchesSearch && matchesFilter
  })

  if (error) {
    return (
      <Layout>
        <div className="p-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 dark:bg-red-900 dark:border-red-700">
            <p className="text-red-800 dark:text-red-200">{error}</p>
            <Button 
              onClick={() => dispatch(clearError())}
              className="mt-2"
            >
              Dismiss
            </Button>
          </div>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="p-6 bg-gray-50 dark:bg-gray-900 min-h-screen">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
              Tenants Management
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              Manage tenants and their lease agreements
            </p>
          </div>
          <Button 
            onClick={() => setShowForm(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Tenant
          </Button>
        </div>

        {/* Search and Filter */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search tenants..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="pending">Pending</option>
            </select>
            {searchTerm && (
              <Button
                variant="outline"
                onClick={() => setSearchTerm('')}
                className="px-3"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Form */}
        {showForm && (
          <Card className="mb-6">
          <CardHeader>
              <CardTitle className="text-gray-900 dark:text-gray-100">
                {editingTenant ? 'Edit Tenant' : 'Add New Tenant'}
              </CardTitle>
          </CardHeader>
          <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
                          <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Status *
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => {
                        const newStatus = e.target.value as 'active' | 'inactive' | 'pending'
                        setFormData({ 
                          ...formData, 
                          status: newStatus
                        })
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
                      required
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="pending">Pending</option>
                    </select>
            </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Name *
                    </label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Enter name"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Email *
                    </label>
                    <Input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="Enter email"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Phone *
                    </label>
                    <Input
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="Enter phone number"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Rent Amount *
                    </label>
                    <Input
                      type="number"
                      value={formData.rent_amount}
                      onChange={(e) => setFormData({ ...formData, rent_amount: parseFloat(e.target.value) || 0 })}
                      placeholder="Enter rent amount"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Lease Start Date
                    </label>
                    <Input
                      type="date"
                      value={formData.lease_start_date}
                      onChange={(e) => setFormData({ ...formData, lease_start_date: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Lease End Date
                    </label>
                    <Input
                      type="date"
                      value={formData.lease_end_date}
                      onChange={(e) => setFormData({ ...formData, lease_end_date: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Assign Flat (Optional)
                    </label>
                    <select
                      value={formData.flat_id}
                      onChange={(e) => setFormData({ ...formData, flat_id: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
                    >
                      <option value="">No flat assigned</option>
                      {flats.filter(flat => flat.status === 'vacant').map(flat => {
                        const apartment = apartments.find(a => a.id === flat.apartment_id)
                        return (
                          <option key={flat.id} value={flat.id}>
                            {apartment ? apartment.name : 'Unknown'} - {flat.flat_number}
                          </option>
                        )
                      })}
                    </select>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={loading}>
                    {loading ? 'Saving...' : (editingTenant ? 'Update' : 'Create')}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Tenants Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTenants.map((tenant) => {
            const isLeaseExpired = tenant.lease_end_date && new Date(tenant.lease_end_date) < new Date()

            return (
              <Card key={tenant.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div className="flex items-center space-x-2">
                      <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                      <CardTitle className="text-lg text-gray-900 dark:text-gray-100">
                        {tenant.name}
                      </CardTitle>
                    </div>
                    <div className="flex flex-col items-end space-y-1">
                      <Badge variant={getStatusColor(tenant.status)}>
                        {tenant.status}
                      </Badge>
                      {isLeaseExpired && (
                        <Badge variant="error" className="text-xs">
                          Expired
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400">
                      <Home className="h-4 w-4" />
                      <span>
                        {(() => {
                          const flatInfo = getTenantFlatInfo(tenant.id)
                          if (flatInfo) {
                            return `${flatInfo.apartment_name} - ${flatInfo.flat_number}`
                          }
                          return 'No flat assigned'
                        })()}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                      <Mail className="h-4 w-4" />
                      <span>{tenant.email}</span>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                      <Phone className="h-4 w-4" />
                      <span>{tenant.phone}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600 dark:text-gray-400">Rent Amount:</span>
                      <span className="font-medium text-green-600 dark:text-green-400">
                        ${tenant.rent_amount}
                      </span>
                    </div>
                    {tenant.lease_start_date && (
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-400">Lease Start:</span>
                        <span className="font-medium text-gray-900 dark:text-gray-100">
                          {new Date(tenant.lease_start_date).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                    {tenant.lease_end_date && (
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-400">Lease End:</span>
                        <span className={`font-medium ${isLeaseExpired ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-100'}`}>
                          {new Date(tenant.lease_end_date).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEdit(tenant)}
                      className="flex-1"
                    >
                      <Edit className="h-4 w-4 mr-1" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDelete(tenant.id)}
                      className="flex-1"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
                </div>

        {/* Empty State */}
        {filteredTenants.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                No tenants found
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                {searchTerm || filterStatus !== 'all'
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Get started by adding your first tenant.'
                }
              </p>
              {!searchTerm && filterStatus === 'all' && (
                <Button onClick={() => setShowForm(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add First Tenant
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  )
} 