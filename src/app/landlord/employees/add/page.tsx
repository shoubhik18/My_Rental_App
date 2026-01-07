'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { ArrowLeft, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';

interface FormData {
  employee_id: string;
  full_name: string;
  status: string;
  shift_timings: string;
  role: string;
  email: string;
  phone_number: string;
  joining_date: string;
  salary: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_number: string;
  apartment_id: string;
}

interface FormErrors {
  employee_id?: string;
  full_name?: string;
  role?: string;
  email?: string;
  phone_number?: string;
  joining_date?: string;
  emergency_contact_name?: string;
  emergency_contact_number?: string;
}

interface Apartment {
  id: string;
  name: string;
  full_address: string;
  has_watchman: boolean;
}

const AddEmployee = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [loading, setLoading] = useState(false);
  const [idProofFile, setIdProofFile] = useState<File | null>(null);
  const [idProofPreview, setIdProofPreview] = useState<string>('');
  const [availableApartments, setAvailableApartments] = useState<Apartment[]>([]);

  // Use ref for file input to avoid positioning issues
  const idProofInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<FormData>({
    employee_id: '',
    full_name: '',
    status: 'active',
    shift_timings: '',
    role: '',
    email: '',
    phone_number: '',
    joining_date: '',
    salary: '',
    address: '',
    emergency_contact_name: '',
    emergency_contact_number: '',
    apartment_id: ''
  });

  const [errors, setErrors] = useState<FormErrors>({});

  // Function to fetch available apartments
  const fetchAvailableApartments = useCallback(async () => {
    if (!user) return;
    
    try {
      const response = await fetch(`/api/apartments?user_id=${user.id}&user_type=${user.user_type}&without_watchman=true`);
      const data = await response.json();
      
      if (response.ok) {
        setAvailableApartments(data.apartments || []);
      } else {
        console.error('Failed to fetch apartments:', data.error);
        toast.error('Failed to load apartments');
      }
    } catch (error) {
      console.error('Error fetching apartments:', error);
      toast.error('Failed to load apartments');
    }
  }, [user]);

  // Check authentication and user type
  useEffect(() => {
    if (isLoading) {
      return;
    }
    
    if (!isAuthenticated || !user) {
      toast.error('Please login to access this page');
      router.push('/login');
      return;
    }

    if (user.user_type !== 'landlord' && user.user_type !== 'admin') {
      toast.error('Only landlords can access this page');
      router.push('/dashboard');
      return;
    }

    // Fetch available apartments (without watchmen)
    fetchAvailableApartments();
  }, [isAuthenticated, user, isLoading, router, fetchAvailableApartments]);

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear error when user starts typing
    if (errors[name as keyof FormErrors]) {
      setErrors(prev => ({
        ...prev,
        [name]: undefined
      }));
    }
  };

  // Handle ID proof file selection
  const handleIdProofChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        toast.error('File size must be less than 10MB');
        return;
      }

      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
      if (!allowedTypes.includes(file.type)) {
        toast.error('Please upload a valid image (JPEG, PNG) or PDF file');
        return;
      }

      setIdProofFile(file);
      
      // Create preview for images
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          setIdProofPreview(e.target?.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        setIdProofPreview('');
      }
    }
  };

  // Handle ID proof file click
  const handleIdProofClick = () => {
    idProofInputRef.current?.click();
  };

  // Remove ID proof file
  const removeIdProof = () => {
    setIdProofFile(null);
    setIdProofPreview('');
    if (idProofInputRef.current) {
      idProofInputRef.current.value = '';
    }
  };

  // Form validation
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.employee_id.trim()) {
      newErrors.employee_id = 'Employee ID is required';
    }

    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    }

    if (!formData.role) {
      newErrors.role = 'Role is required';
    }

    // Email is optional, but if provided, validate format
    if (formData.email.trim() && !/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!formData.phone_number.trim()) {
      newErrors.phone_number = 'Phone number is required';
    }

    if (!formData.joining_date) {
      newErrors.joining_date = 'Joining date is required';
    }

    if (!formData.emergency_contact_name.trim()) {
      newErrors.emergency_contact_name = 'Emergency contact name is required';
    }

    if (!formData.emergency_contact_number.trim()) {
      newErrors.emergency_contact_number = 'Emergency contact number is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    if (!isAuthenticated || !user || (user.user_type !== 'landlord' && user.user_type !== 'admin')) {
      toast.error('Authentication required. Please login again.');
      router.push('/login');
      return;
    }

    if (!idProofFile) {
      toast.error('Please upload an ID proof document');
      return;
    }

    setLoading(true);

    try {
      const formDataToSend = new FormData();
      
      // Add form fields
      formDataToSend.append('employee_id', formData.employee_id.trim());
      formDataToSend.append('full_name', formData.full_name.trim());
      formDataToSend.append('status', formData.status);
      formDataToSend.append('shift_timings', formData.shift_timings.trim());
      formDataToSend.append('role', formData.role);
      formDataToSend.append('email', formData.email.trim() || '');
      formDataToSend.append('phone_number', formData.phone_number.trim());
      formDataToSend.append('joining_date', formData.joining_date);
      formDataToSend.append('salary', formData.salary || '0');
      formDataToSend.append('address', formData.address.trim());
      formDataToSend.append('emergency_contact_name', formData.emergency_contact_name.trim());
      formDataToSend.append('emergency_contact_number', formData.emergency_contact_number.trim());
      formDataToSend.append('apartment_id', formData.apartment_id);
      
      // Add authentication fields
      formDataToSend.append('user_id', user.id);
      formDataToSend.append('user_type', user.user_type);

      // Add ID proof file
      formDataToSend.append('id_proof', idProofFile);

      const response = await fetch(`/api/employees?user_id=${user.id}&user_type=${user.user_type}`, {
        method: 'POST',
        body: formDataToSend
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Employee added successfully!');
        router.push('/landlord/employees');
      } else {
        toast.error(data.error || 'Failed to add employee');
      }
    } catch (error) {
      console.error('Error adding employee:', error);
      toast.error('Failed to add employee. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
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

  return (
    <LandlordDashboardLayout>
      {/* Header Section */}
      <div className="mb-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Add Employee Details</h1>
          <p className="text-gray-600 text-lg">Add a new employee to your team</p>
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

      {/* Form Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Basic Information */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Basic Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Employee ID *
                </label>
                <input
                  type="text"
                  name="employee_id"
                  value={formData.employee_id}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  placeholder="Enter employee ID"
                />
                {errors.employee_id && (
                  <p className="text-red-500 text-sm mt-1">{errors.employee_id}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Full Name *
                </label>
                <input
                  type="text"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  placeholder="Enter full name"
                />
                {errors.full_name && (
                  <p className="text-red-500 text-sm mt-1">{errors.full_name}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Role *
                </label>
                <select
                  name="role"
                  value={formData.role}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="">Select role</option>
                  <option value="watchman">Watchman</option>
                  <option value="security">Security</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="cleaner">Cleaner</option>
                  <option value="manager">Manager</option>
                </select>
                {errors.role && (
                  <p className="text-red-500 text-sm mt-1">{errors.role}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Status
                </label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  placeholder="Enter email address"
                />
                {errors.email && (
                  <p className="text-red-500 text-sm mt-1">{errors.email}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  name="phone_number"
                  value={formData.phone_number}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  placeholder="Enter phone number"
                />
                {errors.phone_number && (
                  <p className="text-red-500 text-sm mt-1">{errors.phone_number}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Joining Date *
                </label>
                <input
                  type="date"
                  name="joining_date"
                  value={formData.joining_date}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
                {errors.joining_date && (
                  <p className="text-red-500 text-sm mt-1">{errors.joining_date}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Salary (₹)
                </label>
                <input
                  type="number"
                  name="salary"
                  value={formData.salary}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  placeholder="Enter salary amount"
                  min="0"
                  step="0.01"
                />
              </div>
            </div>

            <div className="mt-6">
              <label className="block text-sm font-medium text-teal-600 mb-2">
                Shift Timings
              </label>
              <input
                type="text"
                name="shift_timings"
                value={formData.shift_timings}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                placeholder="e.g., 9 AM - 6 PM"
              />
            </div>

            <div className="mt-6">
              <label className="block text-sm font-medium text-teal-600 mb-2">
                Address
              </label>
              <textarea
                name="address"
                value={formData.address}
                onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                rows={3}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                placeholder="Enter full address"
              />
            </div>
          </div>

          {/* Emergency Contact */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Emergency Contact</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Emergency Contact Name *
                </label>
                <input
                  type="text"
                  name="emergency_contact_name"
                  value={formData.emergency_contact_name}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  placeholder="Enter emergency contact name"
                />
                {errors.emergency_contact_name && (
                  <p className="text-red-500 text-sm mt-1">{errors.emergency_contact_name}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Emergency Contact Number *
                </label>
                <input
                  type="tel"
                  name="emergency_contact_number"
                  value={formData.emergency_contact_number}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  placeholder="Enter emergency contact number"
                />
                {errors.emergency_contact_number && (
                  <p className="text-red-500 text-sm mt-1">{errors.emergency_contact_number}</p>
                )}
              </div>
            </div>
          </div>

          {/* Apartment Assignment */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Apartment Assignment</h2>
            <div>
              <label className="block text-sm font-medium text-teal-600 mb-2">
                Assign to Apartment
              </label>
              <select
                name="apartment_id"
                value={formData.apartment_id}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
              >
                <option value="">No apartment assigned</option>
                {availableApartments.map((apartment) => (
                  <option key={apartment.id} value={apartment.id}>
                    {apartment.name} - {apartment.full_address}
                  </option>
                ))}
              </select>
              <p className="text-sm text-gray-500 mt-2">
                Only apartments without assigned watchmen are shown
              </p>
            </div>
          </div>

          {/* ID Proof Upload */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">ID Proof Document</h2>
            <div>
              <label className="block text-sm font-medium text-teal-600 mb-2">
                Upload ID Proof *
              </label>
              <div 
                className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-purple-400 transition-colors cursor-pointer"
                onClick={handleIdProofClick}
              >
                {idProofPreview ? (
                  <div className="relative">
                    <Image
                      src={idProofPreview}
                      alt="ID proof preview"
                      width={128}
                      height={128}
                      className="w-32 h-32 object-cover rounded-lg mx-auto"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeIdProof();
                      }}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600 mb-2">Click to upload ID proof</p>
                    <p className="text-sm text-gray-500">Supports: JPEG, PNG, PDF (Max 10MB)</p>
                  </div>
                )}
              </div>
              <input
                ref={idProofInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,application/pdf"
                onChange={handleIdProofChange}
                className="hidden"
              />
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-6 border-t border-gray-200">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white py-3 px-6 rounded-lg font-medium transition-colors cursor-pointer flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  <span>Adding Employee...</span>
                </>
              ) : (
                <span>Add Employee</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </LandlordDashboardLayout>
  );
};

export default AddEmployee;
