'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { 
  ArrowLeft, 
  Phone, 
  Mail, 
  MapPin, 
  Calendar,
  DollarSign,
  Eye,
  FileText,
  User,
  Clock,
  Building,
  Shield,
  Edit
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Employee {
  id: string;
  employee_id: string;
  full_name: string;
  email: string;
  phone_number: string;
  status: 'active' | 'inactive';
  shift_timings: string;
  role: string;
  joining_date: string;
  salary: number;
  address: string;
  emergency_contact_name: string;
  emergency_contact_number: string;
  apartment?: {
    id: string;
    name: string;
    full_address: string;
  };
  documents?: {
    id: string;
    name: string;
    type: string;
    document_url: string;
    uploaded_at: string;
  }[];
}

const EmployeeDetails = () => {
  const router = useRouter();
  const params = useParams();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [employeeId, setEmployeeId] = useState<string>('');
  const [editedEmployee, setEditedEmployee] = useState<Employee | null>(null);
  const [editingDocuments, setEditingDocuments] = useState<{ [key: string]: boolean }>({});
  const [documentFiles, setDocumentFiles] = useState<{ [key: string]: File | null }>({});
  const [uploadingDocuments, setUploadingDocuments] = useState<{ [key: string]: boolean }>({});
  const [availableApartments, setAvailableApartments] = useState<Array<{ id: string; name: string; full_address: string }>>([]);

  useEffect(() => {
    if (params?.employeeId) {
      setEmployeeId(params.employeeId as string);
    }
  }, [params]);

  const fetchEmployeeDetails = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/employees/${employeeId}?user_id=${user?.id}&user_type=${user?.user_type}`);
      const data = await response.json();
      
      if (response.ok) {
        setEmployee(data.employee);
        setEditedEmployee(data.employee);
      } else {
        toast.error(data.error || 'Failed to fetch employee details');
        router.push('/landlord/employees');
      }
    } catch (error) {
      console.error('Error fetching employee details:', error);
      toast.error('Failed to fetch employee details');
      router.push('/landlord/employees');
    } finally {
      setLoading(false);
    }
  }, [employeeId, user, router]);

  const fetchAvailableApartments = useCallback(async () => {
    if (!user) return;
    try {
      const response = await fetch(`/api/apartments?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();
      if (response.ok) {
        setAvailableApartments(data.apartments || []);
      } else {
        console.error('Failed to fetch apartments:', data.error);
      }
    } catch (error) {
      console.error('Error fetching apartments:', error);
    }
  }, [user]);

  useEffect(() => {
    // Check authentication
    if (!isLoading && (!isAuthenticated || !user)) {
      toast.error('Please login to access this page');
      router.push('/login');
      return;
    }

    if (!isLoading && user && user.user_type !== 'landlord' && user.user_type !== 'admin') {
      toast.error('Only landlords can access this page');
      router.push('/dashboard');
      return;
    }

    if (isAuthenticated && user && employeeId) {
      fetchEmployeeDetails();
      fetchAvailableApartments();
    }
  }, [isAuthenticated, user, isLoading, employeeId, router, fetchEmployeeDetails, fetchAvailableApartments]);

  const openDocument = (documentUrl: string) => {
    console.log('Opening document:', documentUrl);
    if (documentUrl && documentUrl.startsWith('http')) {
      window.open(documentUrl, '_blank', 'noopener,noreferrer');
    } else if (documentUrl) {
      const fullUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${documentUrl}`;
      console.log('Constructed URL:', fullUrl);
      window.open(fullUrl, '_blank', 'noopener,noreferrer');
    } else {
      toast.error('Document URL is not available');
    }
  };

  const handleEditToggle = () => {
    if (isEditing) {
      // Cancel editing - reset to original data
      setEditedEmployee(employee);
      setIsEditing(false);
    } else {
      // Start editing
      setIsEditing(true);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    if (editedEmployee) {
      setEditedEmployee({
        ...editedEmployee,
        [field]: value
      });
    }
  };

  const handleSaveChanges = async () => {
    if (!editedEmployee || !user) {
      toast.error('Missing employee data or user information');
      return;
    }

    // Basic validation
    if (!editedEmployee.full_name?.trim()) {
      toast.error('Full name is required');
      return;
    }
    // Email is optional, but if provided, validate format
    if (editedEmployee.email?.trim() && !/\S+@\S+\.\S+/.test(editedEmployee.email.trim())) {
      toast.error('Please enter a valid email address');
      return;
    }
    if (!editedEmployee.phone_number?.trim()) {
      toast.error('Phone number is required');
      return;
    }

    setUpdating(true);
    try {
      const formData = new FormData();
      
      // Add form fields
      formData.append('employee_id', editedEmployee.employee_id);
      formData.append('full_name', editedEmployee.full_name);
      formData.append('status', editedEmployee.status);
      formData.append('shift_timings', editedEmployee.shift_timings);
      formData.append('role', editedEmployee.role);
      formData.append('email', editedEmployee.email?.trim() || '');
      formData.append('phone_number', editedEmployee.phone_number);
      formData.append('joining_date', editedEmployee.joining_date);
      formData.append('salary', editedEmployee.salary.toString());
      formData.append('address', editedEmployee.address);
      formData.append('emergency_contact_name', editedEmployee.emergency_contact_name);
      formData.append('emergency_contact_number', editedEmployee.emergency_contact_number);
      formData.append('apartment_id', editedEmployee.apartment?.id || '');
      
      // Add authentication fields
      formData.append('user_id', user.id);
      formData.append('user_type', user.user_type);

      const response = await fetch(`/api/employees/${employeeId}?user_id=${user.id}&user_type=${user.user_type}`, {
        method: 'PUT',
        body: formData
      });

      const data = await response.json();

      if (response.ok) {
        // Use the updated employee data from the API response
        if (data.employee) {
          setEmployee(data.employee);
          setEditedEmployee(data.employee);
        }
        setIsEditing(false);
        toast.success('Employee updated successfully!');
      } else {
        toast.error(data.error || 'Failed to update employee');
      }
    } catch (error) {
      console.error('Error updating employee:', error);
      toast.error('Failed to update employee. Please try again.');
    } finally {
      setUpdating(false);
    }
  };

  const handleDocumentEditToggle = (documentId: string) => {
    setEditingDocuments(prev => ({
      ...prev,
      [documentId]: !prev[documentId]
    }));
    
    // Reset file selection when canceling
    if (editingDocuments[documentId]) {
      setDocumentFiles(prev => ({
        ...prev,
        [documentId]: null
      }));
    }
  };

  const handleDocumentFileChange = (documentId: string, file: File | null) => {
    setDocumentFiles(prev => ({
      ...prev,
      [documentId]: file
    }));
  };

  const handleDocumentUpdate = async (documentId: string) => {
    if (!user || !documentFiles[documentId]) {
      toast.error('Please select a file to upload');
      return;
    }

    setUploadingDocuments(prev => ({
      ...prev,
      [documentId]: true
    }));

    try {
      const formData = new FormData();
      formData.append('document', documentFiles[documentId]!);
      formData.append('user_id', user.id);
      formData.append('user_type', user.user_type);

      const response = await fetch(`/api/employees/${employeeId}/documents/${documentId}?user_id=${user.id}&user_type=${user.user_type}`, {
        method: 'PUT',
        body: formData
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Document updated successfully!');
        setEditingDocuments(prev => ({
          ...prev,
          [documentId]: false
        }));
        setDocumentFiles(prev => ({
          ...prev,
          [documentId]: null
        }));
        // Refresh employee data to get updated document
        fetchEmployeeDetails();
      } else {
        toast.error(data.error || 'Failed to update document');
      }
    } catch (error) {
      console.error('Error updating document:', error);
      toast.error('Failed to update document. Please try again.');
    } finally {
      setUploadingDocuments(prev => ({
        ...prev,
        [documentId]: false
      }));
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'inactive':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role.toLowerCase()) {
      case 'watchman':
      case 'security':
        return <Shield className="w-5 h-5" />;
      case 'maintenance':
        return <FileText className="w-5 h-5" />;
      case 'cleaner':
        return <User className="w-5 h-5" />;
      case 'manager':
        return <Building className="w-5 h-5" />;
      default:
        return <User className="w-5 h-5" />;
    }
  };

  if (isLoading || loading) {
    return (
      <LandlordDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </LandlordDashboardLayout>
    );
  }

  // Show error if user is not authenticated or not a landlord
  if (!isAuthenticated || !user || (user.user_type !== 'landlord' && user.user_type !== 'admin')) {
    return (
      <LandlordDashboardLayout>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-red-600 mb-2">Access Denied</h3>
          <p className="text-gray-600">Only landlords can access this page.</p>
        </div>
      </LandlordDashboardLayout>
    );
  }

  if (!employee) {
    return (
      <LandlordDashboardLayout>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Employee Not Found</h3>
          <p className="text-gray-600">The employee you&apos;re looking for doesn&apos;t exist.</p>
        </div>
      </LandlordDashboardLayout>
    );
  }

  return (
    <LandlordDashboardLayout>
      {/* Header Section */}
      <div className="mb-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Employee Details</h1>
          <p className="text-gray-600 text-lg">View employee information and documents</p>
          <div className="w-full h-px bg-purple-200 mt-4"></div>
        </div>
        
        {/* Back Button */}
        <button
          onClick={() => router.push('/landlord/employees')}
          className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back</span>
        </button>
      </div>

      {/* Employee Information */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Employee Info</h2>
            <p className="text-gray-600 mt-1">Employee personal and employment details</p>
          </div>
          <div className="flex space-x-2">
            {isEditing ? (
              <>
                <button
                  onClick={handleSaveChanges}
                  disabled={updating}
                  className="bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
                >
                  {updating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Edit className="w-4 h-4" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
                <button
                  onClick={handleEditToggle}
                  className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                onClick={handleEditToggle}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
              >
                <Edit className="w-4 h-4" />
                <span>Update Info</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Full Name</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedEmployee?.full_name || ''}
                  onChange={(e) => handleInputChange('full_name', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              ) : (
                <div className="flex items-center space-x-2">
                  <User className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-900 font-medium">{employee.full_name}</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Email</label>
              {isEditing ? (
                <input
                  type="email"
                  value={editedEmployee?.email || ''}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              ) : (
                <div className="flex items-center space-x-2">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-900">{employee.email}</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Phone Number</label>
              {isEditing ? (
                <input
                  type="tel"
                  value={editedEmployee?.phone_number || ''}
                  onChange={(e) => handleInputChange('phone_number', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              ) : (
                <div className="flex items-center space-x-2">
                  <Phone className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-900">{employee.phone_number}</span>
                </div>
              )}
            </div>
          </div>

          {/* Employment Information */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Role</label>
              {isEditing ? (
                <select
                  value={editedEmployee?.role || ''}
                  onChange={(e) => handleInputChange('role', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="watchman">Watchman</option>
                  <option value="security">Security</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="cleaner">Cleaner</option>
                  <option value="manager">Manager</option>
                </select>
              ) : (
                <div className="flex items-center space-x-2">
                  {getRoleIcon(employee.role)}
                  <span className="text-gray-900 capitalize">{employee.role}</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Shift Timings</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedEmployee?.shift_timings || ''}
                  onChange={(e) => handleInputChange('shift_timings', e.target.value)}
                  placeholder="e.g., 9 AM - 6 PM"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              ) : (
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-gray-400" />
                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-sm font-medium">
                    {employee.shift_timings || 'Not specified'}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Hired Date</label>
              {isEditing ? (
                <input
                  type="date"
                  value={editedEmployee?.joining_date || ''}
                  onChange={(e) => handleInputChange('joining_date', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              ) : (
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-900">
                    {employee.joining_date ? new Date(employee.joining_date).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    }) : 'Not specified'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Financial & Status Information */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Salary</label>
              {isEditing ? (
                <input
                  type="number"
                  value={editedEmployee?.salary || ''}
                  onChange={(e) => handleInputChange('salary', e.target.value)}
                  placeholder="Enter salary amount"
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              ) : (
                <div className="flex items-center space-x-2">
                  <DollarSign className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-900 font-medium">
                    {employee.salary ? `₹${employee.salary.toLocaleString()}/month` : 'Not specified'}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Status</label>
              {isEditing ? (
                <select
                  value={editedEmployee?.status || ''}
                  onChange={(e) => handleInputChange('status', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              ) : (
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(employee.status)}`}>
                  {employee.status.charAt(0).toUpperCase() + employee.status.slice(1)}
                </span>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Employee ID</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedEmployee?.employee_id || ''}
                  onChange={(e) => handleInputChange('employee_id', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 font-mono text-sm"
                />
              ) : (
                <span className="text-gray-900 font-mono text-sm">{employee.employee_id}</span>
              )}
            </div>
          </div>
        </div>

        {/* Address */}
        <div className="mt-6 pt-6 border-t border-gray-200">
          <label className="block text-sm font-medium text-gray-500 mb-2">Address</label>
          {isEditing ? (
            <textarea
              value={editedEmployee?.address || ''}
              onChange={(e) => handleInputChange('address', e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
              placeholder="Enter full address"
            />
          ) : (
            <div className="flex items-start space-x-2">
              <MapPin className="w-4 h-4 text-gray-400 mt-0.5" />
              <span className="text-gray-900">{employee.address || 'Not specified'}</span>
            </div>
          )}
        </div>

        {/* Apartment Assignment */}
        <div className="mt-6 pt-6 border-t border-gray-200">
          <label className="block text-sm font-medium text-gray-500 mb-2">Apartment Assignment</label>
          {isEditing ? (
            <select
              value={editedEmployee?.apartment?.id || ''}
              onChange={(e) => {
                const selectedApartment = availableApartments.find(apt => apt.id === e.target.value);
                if (editedEmployee) {
                  setEditedEmployee({
                    ...editedEmployee,
                    apartment: selectedApartment
                  });
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
            >
              <option value="">Not assigned to any apartment</option>
              {availableApartments.map((apartment) => (
                <option key={apartment.id} value={apartment.id}>
                  {apartment.name} - {apartment.full_address}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center space-x-2">
              <Building className="w-4 h-4 text-gray-400" />
              <div>
                {employee.apartment ? (
                  <>
                    <span className="text-gray-900 font-medium">{employee.apartment.name}</span>
                    <p className="text-sm text-gray-600">{employee.apartment.full_address}</p>
                  </>
                ) : (
                  <span className="text-gray-500 italic">Not assigned to any apartment</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Emergency Contact */}
        <div className="mt-6 pt-6 border-t border-gray-200">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Emergency Contact</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Contact Name</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedEmployee?.emergency_contact_name || ''}
                  onChange={(e) => handleInputChange('emergency_contact_name', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              ) : (
                <span className="text-gray-900">{employee.emergency_contact_name}</span>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1">Contact Number</label>
              {isEditing ? (
                <input
                  type="tel"
                  value={editedEmployee?.emergency_contact_number || ''}
                  onChange={(e) => handleInputChange('emergency_contact_number', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              ) : (
                <div className="flex items-center space-x-2">
                  <Phone className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-900">{employee.emergency_contact_number}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Documents Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Documents</h2>
        </div>
        
        {employee.documents && employee.documents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {employee.documents.map((doc) => (
              <div key={doc.id} className="text-center">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-medium text-teal-600">{doc.name}</h4>
                  <button
                    onClick={() => handleDocumentEditToggle(doc.id)}
                    className="text-blue-600 hover:text-blue-800 text-xs font-medium"
                  >
                    {editingDocuments[doc.id] ? 'Cancel' : 'Edit'}
                  </button>
                </div>
                
                {editingDocuments[doc.id] ? (
                  <div className="space-y-3">
                    <div className="w-full h-48 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center relative overflow-hidden bg-gray-50">
                      <div className="absolute inset-0 bg-gradient-to-br from-gray-200 to-gray-300 opacity-50"></div>
                      <FileText className="w-8 h-8 text-gray-600 relative z-10" />
                    </div>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                      onChange={(e) => handleDocumentFileChange(doc.id, e.target.files?.[0] || null)}
                      className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleDocumentUpdate(doc.id)}
                        disabled={!documentFiles[doc.id] || uploadingDocuments[doc.id]}
                        className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white py-2 px-3 rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center justify-center space-x-1"
                      >
                        {uploadingDocuments[doc.id] ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                            <span>Uploading...</span>
                          </>
                        ) : (
                          <span>Update</span>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div 
                      className="w-full h-48 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center relative overflow-hidden bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                      onClick={() => openDocument(doc.document_url)}
                    >
                      <div className="absolute inset-0 bg-gradient-to-br from-gray-200 to-gray-300 opacity-50"></div>
                      <Eye className="w-8 h-8 text-gray-600 relative z-10" />
                    </div>
                    <p className="text-xs text-gray-500 mt-2">Click to view document</p>
                  </>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Documents</h3>
            <p className="text-gray-600">No documents have been uploaded for this employee.</p>
          </div>
        )}
      </div>
    </LandlordDashboardLayout>
  );
};

export default EmployeeDetails;
