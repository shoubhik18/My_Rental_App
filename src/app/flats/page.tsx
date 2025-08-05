'use client'

import { useState, useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { 
  fetchFlats, 
  addFlat, 
  updateFlat, 
  deleteFlat,
  assignTenantToFlat,
  removeTenantFromFlat,
  clearError 
} from '@/store/slices/flatsSlice'
import { fetchApartments } from '@/store/slices/apartmentsSlice'
import { fetchTenants } from '@/store/slices/tenantsSlice'
import Layout from '@/components/layout/Layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  Plus, 
  Edit, 
  Trash2, 
  Building2, 
  Home,
  Users,
  DollarSign,
  Search,
  Filter,
  X,
  MapPin
} from 'lucide-react'

export default function FlatsPage() {
  const dispatch = useAppDispatch()
  const { flats, loading, error } = useAppSelector((state) => state.flats)
  const { apartments } = useAppSelector((state) => state.apartments)
  const { tenants } = useAppSelector((state) => state.tenants)
  
  // Debug: Log flats data to see what's being returned
  useEffect(() => {
    if (flats.length > 0) {
      console.log('Flats data in component:', flats)
      console.log('First flat tenant data:', flats[0]?.tenants)
    }
  }, [flats])

  const [showForm, setShowForm] = useState(false)
  const [editingFlat, setEditingFlat] = useState<any>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterApartment, setFilterApartment] = useState('all')

  const [formData, setFormData] = useState({
    apartment_id: '',
    flat_number: '',
    bhk: 1,
    square_feet: 0,
    monthly_rent: 0,
    status: 'vacant' as 'occupied' | 'vacant' | 'maintenance',
    description: '',
    floor: 1,
    bedrooms: 1,
    bathrooms: 1
  })

  useEffect(() => {
    dispatch(fetchFlats())
    dispatch(fetchApartments())
    dispatch(fetchTenants())
  }, [dispatch])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (editingFlat) {
      await dispatch(updateFlat({ 
        id: editingFlat.id, 
        apartment_id: formData.apartment_id,
        flat_number: formData.flat_number,
        bhk: formData.bhk,
        square_feet: formData.square_feet,
        monthly_rent: formData.monthly_rent,
        status: formData.status,
        description: formData.description,
        floor: formData.floor,
        bedrooms: formData.bedrooms,
        bathrooms: formData.bathrooms
      }))
    } else {
      await dispatch(addFlat({
        apartment_id: formData.apartment_id,
        flat_number: formData.flat_number,
        bhk: formData.bhk,
        square_feet: formData.square_feet,
        monthly_rent: formData.monthly_rent,
        status: formData.status,
        description: formData.description,
        floor: formData.floor,
        bedrooms: formData.bedrooms,
        bathrooms: formData.bathrooms
      }))
    }
    
    handleCancel()
  }

  const handleEdit = (flat: any) => {
    setEditingFlat(flat)
    setFormData({
      apartment_id: flat.apartment_id,
      flat_number: flat.flat_number,
      bhk: flat.bhk,
      square_feet: flat.square_feet,
      monthly_rent: flat.monthly_rent,
      status: flat.status as 'occupied' | 'vacant' | 'maintenance',
      description: flat.description,
      floor: flat.floor || 1,
      bedrooms: flat.bedrooms || 1,
      bathrooms: flat.bathrooms || 1
    })
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this flat?')) {
      await dispatch(deleteFlat(id))
    }
  }

  const handleAssignTenant = async (flatId: string, tenantId: string) => {
    try {
      await dispatch(assignTenantToFlat({ flatId, tenantId }))
    } catch (error) {
      console.error('Failed to assign tenant:', error)
    }
  }

  const handleRemoveTenant = async (flatId: string) => {
    if (window.confirm('Are you sure you want to remove the tenant from this flat?')) {
      try {
        await dispatch(removeTenantFromFlat(flatId))
      } catch (error) {
        console.error('Failed to remove tenant:', error)
      }
    }
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingFlat(null)
    setFormData({
      apartment_id: '',
      flat_number: '',
      bhk: 1,
      square_feet: 0,
      monthly_rent: 0,
      status: 'vacant' as 'occupied' | 'vacant' | 'maintenance',
      description: '',
      floor: 1,
      bedrooms: 1,
      bathrooms: 1
    })
  }

  const getApartmentName = (apartmentId: string) => {
    const apartment = apartments.find(apt => apt.id === apartmentId)
    return apartment ? apartment.name : 'Unknown Apartment'
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'occupied':
        return 'success'
      case 'vacant':
        return 'warning'
      case 'maintenance':
        return 'error'
      default:
        return 'secondary'
    }
  }
  
     // Helper function to get tenant name
   const getTenantName = (flat: any) => {
     if (flat.tenants?.name) {
       return flat.tenants.name
     }
     if (flat.tenant_id) {
       // Fallback: try to find tenant by ID from tenants list
       const tenant = tenants.find(t => t.id === flat.tenant_id)
       if (tenant) {
         return tenant.name
       }
       console.log('Flat has tenant_id but no tenant data:', flat.tenant_id)
       return 'Tenant assigned (ID: ' + flat.tenant_id.substring(0, 8) + '...)'
     }
     return 'No tenant assigned'
   }

  // Debug: Log the flats data to see what's being returned
  console.log('Flats data:', flats)
  
  const filteredFlats = flats.filter(flat => {
    const matchesSearch = flat.flat_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         getApartmentName(flat.apartment_id).toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesStatusFilter = filterStatus === 'all' || flat.status === filterStatus
    const matchesApartmentFilter = filterApartment === 'all' || flat.apartment_id === filterApartment
    
    return matchesSearch && matchesStatusFilter && matchesApartmentFilter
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
              Flats Management
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              Manage flats within your apartment buildings
            </p>
          </div>
          <Button 
            onClick={() => setShowForm(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Flat
          </Button>
        </div>

        {/* Search and Filter */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search flats..."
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
              <option value="occupied">Occupied</option>
              <option value="vacant">Vacant</option>
              <option value="maintenance">Maintenance</option>
            </select>
            <select
              value={filterApartment}
              onChange={(e) => setFilterApartment(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
            >
              <option value="all">All Apartments</option>
              {apartments.map(apartment => (
                <option key={apartment.id} value={apartment.id}>
                  {apartment.name}
                </option>
              ))}
            </select>
            {(searchTerm || filterStatus !== 'all' || filterApartment !== 'all') && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchTerm('')
                  setFilterStatus('all')
                  setFilterApartment('all')
                }}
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
                {editingFlat ? 'Edit Flat' : 'Add New Flat'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Apartment *
                    </label>
                    <select
                      value={formData.apartment_id}
                      onChange={(e) => setFormData({ ...formData, apartment_id: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
                      required
                    >
                      <option value="">Select Apartment</option>
                      {apartments.map(apartment => (
                        <option key={apartment.id} value={apartment.id}>
                          {apartment.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Flat Number *
                    </label>
                    <Input
                      value={formData.flat_number}
                      onChange={(e) => setFormData({ ...formData, flat_number: e.target.value })}
                      placeholder="e.g., A-101, B-202"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      BHK *
                    </label>
                    <select
                      value={formData.bhk}
                      onChange={(e) => setFormData({ ...formData, bhk: parseInt(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
                      required
                    >
                      <option value={1}>1 BHK</option>
                      <option value={2}>2 BHK</option>
                      <option value={3}>3 BHK</option>
                      <option value={4}>4 BHK</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Square Feet *
                    </label>
                    <Input
                      type="number"
                      value={formData.square_feet}
                      onChange={(e) => setFormData({ ...formData, square_feet: parseInt(e.target.value) })}
                      placeholder="Area in sq ft"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Monthly Rent *
                    </label>
                    <Input
                      type="number"
                      value={formData.monthly_rent}
                      onChange={(e) => setFormData({ ...formData, monthly_rent: parseFloat(e.target.value) })}
                      placeholder="Rent amount"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Status *
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as 'occupied' | 'vacant' | 'maintenance' })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
                      required
                    >
                      <option value="vacant">Vacant</option>
                      <option value="occupied">Occupied</option>
                      <option value="maintenance">Maintenance</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Enter description"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 placeholder-gray-500 focus:border-gray-500 focus:ring-gray-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 dark:placeholder-gray-400 dark:focus:border-gray-400 dark:focus:ring-gray-400"
                    rows={3}
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={loading}>
                    {loading ? 'Saving...' : (editingFlat ? 'Update' : 'Create')}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Flats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredFlats.map((flat) => (
            <Card key={flat.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="flex items-center space-x-2">
                    <Home className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    <CardTitle className="text-lg text-gray-900 dark:text-gray-100">
                      {flat.flat_number}
                    </CardTitle>
                  </div>
                  <div className="flex flex-col items-end space-y-1">
                    <Badge variant={getStatusColor(flat.status)}>
                    {flat.status}
                  </Badge>
                                         {flat.status === 'occupied' && (
                       <div className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                         👤 {getTenantName(flat)}
                       </div>
                     )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                    <Building2 className="h-4 w-4" />
                    <span>{getApartmentName(flat.apartment_id)}</span>
                  </div>
                                                       {flat.status === 'occupied' && (
                    <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                      <Users className="h-4 w-4" />
                      <span className="font-medium text-blue-600 dark:text-blue-400">
                        {getTenantName(flat)}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRemoveTenant(flat.id)}
                        className="ml-2"
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                  {flat.status === 'vacant' && (
                    <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                      <Users className="h-4 w-4" />
                      <select
                        onChange={(e) => {
                          if (e.target.value) {
                            handleAssignTenant(flat.id, e.target.value)
                          }
                        }}
                        className="px-2 py-1 text-sm border border-gray-300 rounded bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100"
                        defaultValue=""
                      >
                                               <option value="">Assign Tenant</option>
                       {tenants.map(tenant => (
                         <option key={tenant.id} value={tenant.id}>
                           {tenant.name} ({tenant.status})
                         </option>
                       ))}
                      </select>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">BHK:</span>
                    <span className="font-medium text-gray-900 dark:text-gray-100">
                      {flat.bhk} BHK
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Area:</span>
                    <span className="font-medium text-gray-900 dark:text-gray-100">
                      {flat.square_feet} sq ft
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Rent:</span>
                    <span className="font-medium text-green-600 dark:text-green-400">
                      ${flat.monthly_rent}
                    </span>
                  </div>
                </div>

                {flat.description && (
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    {flat.description}
                </div>
                )}

                <div className="flex gap-2 pt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEdit(flat)}
                    className="flex-1"
                  >
                    <Edit className="h-4 w-4 mr-1" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDelete(flat.id)}
                    className="flex-1"
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Empty State */}
        {filteredFlats.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Home className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
                No flats found
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                {searchTerm || filterStatus !== 'all' || filterApartment !== 'all'
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Get started by adding your first flat.'
                }
              </p>
              {!searchTerm && filterStatus === 'all' && filterApartment === 'all' && (
                <Button onClick={() => setShowForm(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add First Flat
                    </Button>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  )
} 