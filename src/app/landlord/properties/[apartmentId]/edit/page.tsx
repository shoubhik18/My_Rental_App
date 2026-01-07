/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { ArrowLeft, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';

interface FormData {
  name: string;
  category: string;
  full_address: string;
  map_link: string;
  area_sqft: string;
  lift_available: boolean;
  security_available: boolean;
  power_backup_available: boolean;
  water_supply_available: boolean;
  parking_available: boolean;
  watchman_id: string;
  watchman_shift_timings: string;
}

interface FormErrors {
  name?: string;
  category?: string;
  full_address?: string;
  area_sqft?: string;
}

interface ApartmentData {
  id: string;
  name: string;
  category: string;
  full_address: string;
  map_link: string;
  area_sqft: string;
  lift_available: boolean;
  security_available: boolean;
  power_backup_available: boolean;
  water_supply_available: boolean;
  parking_available: boolean;
  main_image_url: string;
  additional_images: string[];
  employees: Employee[];
}

interface Employee {
  id: string;
  employee_id: string;
  full_name: string;
  role: string;
  status: string;
  shift_timings: string;
}

const EditProperty = () => {
  const router = useRouter();
  const params = useParams();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [apartmentId, setApartmentId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(true);
  const [mainImage, setMainImage] = useState<File | null>(null);
  const [additionalImages, setAdditionalImages] = useState<File[]>([]);
  const [mainImagePreview, setMainImagePreview] = useState<string>('');
  const [additionalImagePreviews, setAdditionalImagePreviews] = useState<string[]>([]);
  const [existingImages, setExistingImages] = useState<{
    main: string;
    additional: string[];
  }>({ main: '', additional: [] });
  const [availableWatchmen, setAvailableWatchmen] = useState<Employee[]>([]);
  const [bankAccounts, setBankAccounts] = useState<Array<{ id: string; display_name: string; is_default: boolean }>>([]);
  const [newBank, setNewBank] = useState({
    display_name: '',
    bank_name: '',
    account_holder_name: '',
    account_number: '',
    ifsc_code: '',
    upi_id: ''
  });

  // Use refs for file inputs to avoid positioning issues
  const mainImageInputRef = useRef<HTMLInputElement>(null);
  const additionalImagesInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<FormData>({
    name: '',
    category: '',
    full_address: '',
    map_link: '',
    area_sqft: '',
    lift_available: false,
    security_available: false,
    power_backup_available: false,
    water_supply_available: false,
    parking_available: false,
    watchman_id: '',
    watchman_shift_timings: ''
  });

  const [errors, setErrors] = useState<FormErrors>({});

  // Get apartment ID from params
  useEffect(() => {
    if (params?.apartmentId) {
      setApartmentId(params.apartmentId as string);
    }
  }, [params]);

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
  }, [isAuthenticated, user, isLoading, router]);

  const fetchAvailableWatchmen = useCallback(async () => {
    if (!user) return;
    
    try {
      const response = await fetch(`/api/employees?user_id=${user.id}&user_type=${user.user_type}&role=watchman,security`);
      const data = await response.json();
      
      if (response.ok) {
        setAvailableWatchmen(data.employees || []);
      } else {
        console.error('Failed to fetch watchmen:', data.error);
      }
    } catch (error) {
      console.error('Error fetching watchmen:', error);
    }
  }, [user]);

  // Fetch apartment data for editing
  useEffect(() => {
    const fetchApartmentData = async () => {
      if (!apartmentId || !user) return;

      try {
        setFetchingData(true);
        const response = await fetch(`/api/apartments/${apartmentId}?user_id=${user.id}&user_type=${user.user_type}`);
        
        if (!response.ok) {
          throw new Error('Failed to fetch apartment data');
        }

        const data = await response.json();
        const apartment: ApartmentData = data.apartment;

        // Find current watchman
        const currentWatchman = apartment.employees?.find(emp => 
          (emp.role === 'watchman' || emp.role === 'security') && emp.status === 'active'
        );

        // Populate form data
        setFormData({
          name: apartment.name || '',
          category: apartment.category || '',
          full_address: apartment.full_address || '',
          map_link: apartment.map_link || '',
          area_sqft: apartment.area_sqft || '',
          lift_available: apartment.lift_available || false,
          security_available: apartment.security_available || false,
          power_backup_available: apartment.power_backup_available || false,
          water_supply_available: apartment.water_supply_available || false,
          parking_available: apartment.parking_available || false,
          watchman_id: currentWatchman?.id || '',
          watchman_shift_timings: currentWatchman?.shift_timings || ''
        });

        // Set existing images
        setExistingImages({
          main: apartment.main_image_url || '',
          additional: apartment.additional_images || []
        });

        // Set previews for existing images
        setMainImagePreview(apartment.main_image_url || '');
        setAdditionalImagePreviews(apartment.additional_images || []);

        // Fetch available watchmen
        await fetchAvailableWatchmen();

      } catch (error) {
        console.error('Error fetching apartment data:', error);
        toast.error('Failed to load apartment data');
        router.push('/landlord/properties');
      } finally {
        setFetchingData(false);
      }
    };

    if (apartmentId && user) {
      fetchApartmentData();
    }
  }, [apartmentId, user, router, fetchAvailableWatchmen]);

  // Fetch bank accounts for this apartment
  useEffect(() => {
    const run = async () => {
      if (!apartmentId || !user) return;
      try {
        const res = await fetch(`/api/apartments/${apartmentId}/bank-accounts?user_id=${user.id}&user_type=${user.user_type}`);
        const data = await res.json();
        if (res.ok) {
          setBankAccounts((data.accounts || []).map((a: { id: string; display_name: string; is_default: boolean }) => ({ id: a.id, display_name: a.display_name, is_default: a.is_default })));
        }
      } catch (e) {
        console.error('Failed to fetch bank accounts', e);
      }
    };
    run();
  }, [apartmentId, user]);

  const handleCreateBank = async () => {
    if (!user || !apartmentId) return;
    if (!newBank.display_name || !newBank.bank_name || !newBank.account_holder_name || !newBank.account_number || !newBank.ifsc_code) {
      toast.error('Fill all required bank fields');
      return;
    }
    try {
      const form = new FormData();
      form.append('user_id', user.id);
      form.append('user_type', user.user_type);
      form.append('display_name', newBank.display_name);
      form.append('bank_name', newBank.bank_name);
      form.append('account_holder_name', newBank.account_holder_name);
      form.append('account_number', newBank.account_number);
      form.append('ifsc_code', newBank.ifsc_code);
      if (newBank.upi_id) form.append('upi_id', newBank.upi_id);
      const res = await fetch(`/api/apartments/${apartmentId}/bank-accounts`, { method: 'POST', body: form });
      const data = await res.json();
      if (res.ok) {
        setNewBank({ display_name: '', bank_name: '', account_holder_name: '', account_number: '', ifsc_code: '', upi_id: '' });
        setBankAccounts(prev => [{ id: data.account.id, display_name: data.account.display_name, is_default: data.account.is_default }, ...prev]);
        toast.success('Bank account added');
      } else {
        toast.error(data.error || 'Failed to add bank account');
      }
    } catch (e) {
      console.error(e);
      toast.error('Failed to add bank account');
    }
  };

  const handleSetDefault = async (bankAccountId: string) => {
    if (!user || !apartmentId) return;
    try {
      const form = new FormData();
      form.append('user_id', user.id);
      form.append('user_type', user.user_type);
      form.append('is_default', 'true');
      const res = await fetch(`/api/apartments/${apartmentId}/bank-accounts/${bankAccountId}`, { method: 'PUT', body: form });
      if (res.ok) {
        setBankAccounts(prev => prev.map(a => ({ ...a, is_default: a.id === bankAccountId })));
        toast.success('Default account updated');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteBank = async (bankAccountId: string) => {
    if (!user || !apartmentId) return;
    try {
      const res = await fetch(`/api/apartments/${apartmentId}/bank-accounts/${bankAccountId}?user_id=${user.id}&user_type=${user.user_type}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setBankAccounts(prev => prev.filter(a => a.id !== bankAccountId));
        toast.success('Bank account deleted');
      } else {
        toast.error(data.error || 'Unable to delete bank account');
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({
        ...prev,
        [name]: checked
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }

    // Clear error when user starts typing
    if (errors[name as keyof FormErrors]) {
      setErrors(prev => ({
        ...prev,
        [name]: undefined
      }));
    }
  };

  // Handle main image upload button click
  const handleMainImageClick = () => {
    mainImageInputRef.current?.click();
  };

  // Handle main image upload
  const handleMainImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file');
        return;
      }

      // Validate file size (10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast.error('Image size should be less than 10MB');
        return;
      }

      setMainImage(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = () => {
        setMainImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle additional images upload button click
  const handleAdditionalImagesClick = () => {
    additionalImagesInputRef.current?.click();
  };

  // Handle additional images upload
  const handleAdditionalImagesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Validate each file
    const validFiles = files.filter(file => {
      if (!file.type.startsWith('image/')) {
        toast.error(`${file.name} is not an image file`);
        return false;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`${file.name} size should be less than 10MB`);
        return false;
      }
      return true;
    });

    if (validFiles.length + additionalImages.length + existingImages.additional.length > 6) {
      toast.error('Maximum 6 additional images allowed');
      return;
    }

    setAdditionalImages(prev => [...prev, ...validFiles]);

    // Create previews
    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        setAdditionalImagePreviews(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  // Remove main image
  const removeMainImage = () => {
    setMainImage(null);
    setMainImagePreview(existingImages.main);
  };

  // Remove additional image
  const removeAdditionalImage = (index: number) => {
    const isExistingImage = index < existingImages.additional.length;
    
    if (isExistingImage) {
      // Remove from existing images
      const newExistingImages = existingImages.additional.filter((_, i) => i !== index);
      setExistingImages(prev => ({ ...prev, additional: newExistingImages }));
      setAdditionalImagePreviews(prev => prev.filter((_, i) => i !== index));
    } else {
      // Remove from new images
      const adjustedIndex = index - existingImages.additional.length;
      setAdditionalImages(prev => prev.filter((_, i) => i !== adjustedIndex));
      setAdditionalImagePreviews(prev => prev.filter((_, i) => i !== index));
    }
  };

  // Form validation
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Property name is required';
    }

    if (!formData.category) {
      newErrors.category = 'Property category is required';
    }

    if (!formData.full_address.trim()) {
      newErrors.full_address = 'Full address is required';
    }

    if (!formData.area_sqft || (typeof formData.area_sqft === 'string' && !formData.area_sqft.trim())) {
      newErrors.area_sqft = 'Built-up area is required';
    }

    if (!mainImagePreview) {
      toast.error('Main image is required');
      return false;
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

    setLoading(true);

    try {
      const formDataToSend = new FormData();
      
      // Add form fields
      formDataToSend.append('name', formData.name.trim());
      formDataToSend.append('category', formData.category);
      formDataToSend.append('full_address', formData.full_address.trim());
      formDataToSend.append('map_link', formData.map_link.trim());
      formDataToSend.append('area_sqft', formData.area_sqft);
      formDataToSend.append('lift_available', formData.lift_available.toString());
      formDataToSend.append('security_available', formData.security_available.toString());
      formDataToSend.append('power_backup_available', formData.power_backup_available.toString());
      formDataToSend.append('water_supply_available', formData.water_supply_available.toString());
      formDataToSend.append('parking_available', formData.parking_available.toString());
      formDataToSend.append('watchman_id', formData.watchman_id);
      formDataToSend.append('watchman_shift_timings', formData.watchman_shift_timings);
      
      // Add authentication fields
      formDataToSend.append('user_id', user.id);
      formDataToSend.append('user_type', user.user_type);

      // Add main image (only if new image is selected)
      if (mainImage) {
        formDataToSend.append('main_image', mainImage);
      }

      // Add additional images (only new ones)
      additionalImages.forEach((image) => {
        formDataToSend.append('additional_images', image);
      });

      // Add existing images info for deletion tracking
      formDataToSend.append('existing_main_image', existingImages.main);
      formDataToSend.append('existing_additional_images', JSON.stringify(existingImages.additional));

      const response = await fetch(`/api/apartments/${apartmentId}?user_id=${user.id}&user_type=${user.user_type}`, {
        method: 'PUT',
        body: formDataToSend
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Property updated successfully!');
        router.push('/landlord/properties');
      } else {
        toast.error(data.error || 'Failed to update property');
      }
    } catch (error) {
      console.error('Error updating property:', error);
      toast.error('An error occurred while updating the property');
    } finally {
      setLoading(false);
    }
  };

  // Show loading while checking authentication or fetching data
  if (isLoading || fetchingData || (!isAuthenticated && !user)) {
    return (
      <LandlordDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </LandlordDashboardLayout>
    );
  }

  // Show error if user is not a landlord
  if (user && user.user_type !== 'landlord' && user.user_type !== 'admin') {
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
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Edit Property</h1>
          <p className="text-gray-600 text-lg">Update your rental property details</p>
          <div className="w-full h-px bg-purple-200 mt-4"></div>
        </div>
        
        {/* Back Button */}
        <button
          onClick={() => router.push('/landlord/properties')}
          className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back</span>
        </button>
      </div>

      {/* Form Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-8">Edit Property Details</h2>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Bank Accounts Manager */}
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Bank Accounts</h3>
            {bankAccounts.length > 0 && (
              <div className="space-y-2 mb-6">
                {bankAccounts.map((acc) => (
                  <div key={acc.id} className="flex items-center justify-between border rounded-lg p-3">
                    <div className="text-sm text-gray-800">{acc.display_name}</div>
                    <div className="flex items-center space-x-3">
                      <button type="button" onClick={() => handleSetDefault(acc.id)} className={`px-3 py-1 rounded text-sm ${acc.is_default ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>{acc.is_default ? 'Default' : 'Set Default'}</button>
                      <button type="button" onClick={() => handleDeleteBank(acc.id)} className="px-3 py-1 rounded text-sm bg-red-100 text-red-700">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <input type="text" placeholder="Display Name" value={newBank.display_name} onChange={(e) => setNewBank(prev => ({ ...prev, display_name: e.target.value }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
              <input type="text" placeholder="Bank Name" value={newBank.bank_name} onChange={(e) => setNewBank(prev => ({ ...prev, bank_name: e.target.value }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
              <input type="text" placeholder="Account Holder Name" value={newBank.account_holder_name} onChange={(e) => setNewBank(prev => ({ ...prev, account_holder_name: e.target.value }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
              <input type="text" placeholder="Account Number" value={newBank.account_number} onChange={(e) => setNewBank(prev => ({ ...prev, account_number: e.target.value }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
              <input type="text" placeholder="IFSC Code" value={newBank.ifsc_code} onChange={(e) => setNewBank(prev => ({ ...prev, ifsc_code: e.target.value }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
              <input type="text" placeholder="UPI ID (optional)" value={newBank.upi_id} onChange={(e) => setNewBank(prev => ({ ...prev, upi_id: e.target.value }))} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
            </div>
            <div className="mt-3">
              <button type="button" onClick={handleCreateBank} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer">Add Bank Account</button>
            </div>
          </div>
          {/* Property Title & Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-teal-600 mb-2">
                Property Title *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="Enter property title"
                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                  errors.name ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.name && (
                <p className="text-red-500 text-sm mt-1">{errors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-teal-600 mb-2">
                Property Category *
              </label>
              <select
                name="category"
                value={formData.category}
                onChange={handleInputChange}
                className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                  errors.category ? 'border-red-500' : 'border-gray-300'
                }`}
              >
                <option value="">Select category</option>
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
              </select>
              {errors.category && (
                <p className="text-red-500 text-sm mt-1">{errors.category}</p>
              )}
            </div>
          </div>

          {/* Location - 2 Column Layout */}
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Location</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Full Address *
                </label>
                <input
                  type="text"
                  name="full_address"
                  value={formData.full_address}
                  onChange={handleInputChange}
                  placeholder="Enter full address"
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                    errors.full_address ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.full_address && (
                  <p className="text-red-500 text-sm mt-1">{errors.full_address}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Google Map Link (optional)
                </label>
                <input
                  type="url"
                  name="map_link"
                  value={formData.map_link}
                  onChange={handleInputChange}
                  placeholder="https://maps.app.goo.gl/..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                />
              </div>
            </div>
          </div>

          {/* Specifications */}
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Specifications</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Built-up Area *
                </label>
                <input
                  type="text"
                  name="area_sqft"
                  value={formData.area_sqft}
                  onChange={handleInputChange}
                  placeholder="e.g., 3,400 sqft"
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                    errors.area_sqft ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.area_sqft && (
                  <p className="text-red-500 text-sm mt-1">{errors.area_sqft}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Parking Availability
                </label>
                <input
                  type="text"
                  name="parking_available"
                  value={formData.parking_available ? 'Yes' : 'No'}
                  readOnly
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-900 cursor-pointer"
                  onClick={() => setFormData(prev => ({ ...prev, parking_available: !prev.parking_available }))}
                />
              </div>
            </div>
          </div>

          {/* Amenities */}
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Amenities</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { key: 'lift_available', label: 'Lift' },
                { key: 'security_available', label: 'Security' },
                { key: 'water_supply_available', label: 'Water Supply' },
                { key: 'power_backup_available', label: 'Power Backup' }
              ].map((amenity) => (
                <div key={amenity.key} className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    name={amenity.key}
                    checked={formData[amenity.key as keyof FormData] as boolean}
                    onChange={handleInputChange}
                    className="w-4 h-4 text-purple-600 bg-gray-100 border-gray-300 rounded focus:ring-purple-500 focus:ring-2 cursor-pointer"
                  />
                  <label className="text-sm font-medium text-gray-700 cursor-pointer">
                    {amenity.label}
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* Watchman Assignment */}
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Watchman Assignment</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Select Watchman
                </label>
                <select
                  name="watchman_id"
                  value={formData.watchman_id}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="">No watchman assigned</option>
                  {availableWatchmen.map((watchman) => (
                    <option key={watchman.id} value={watchman.id}>
                      {watchman.full_name} ({watchman.employee_id})
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Shift Timings
                </label>
                <input
                  type="text"
                  name="watchman_shift_timings"
                  value={formData.watchman_shift_timings}
                  onChange={handleInputChange}
                  placeholder="e.g., 9 AM - 6 PM"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 placeholder-gray-400"
                />
              </div>
            </div>
          </div>

          {/* Media Uploads */}
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Media Uploads</h3>
            
            {/* Main Image */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-teal-600 mb-2">
                Main Image *
              </label>
              <div 
                className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-purple-400 transition-colors cursor-pointer"
                onClick={handleMainImageClick}
              >
                {mainImagePreview ? (
                  <div className="relative">
                    <img
                      src={mainImagePreview}
                      alt="Main image preview"
                      className="w-32 h-32 object-cover rounded-lg mx-auto"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeMainImage();
                      }}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div>
                    <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600 mb-2">Click to upload main image</p>
                    <p className="text-sm text-gray-500">JPEG, PNG, WebP up to 10MB</p>
                  </div>
                )}
              </div>
              {/* Hidden file input */}
              <input
                ref={mainImageInputRef}
                type="file"
                accept="image/*"
                onChange={handleMainImageUpload}
                className="hidden"
              />
            </div>

            {/* Additional Images */}
            <div>
              <label className="block text-sm font-medium text-teal-600 mb-2">
                Additional Images (Max 6)
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {/* Existing and new images */}
                {additionalImagePreviews.map((preview, index) => (
                  <div key={index} className="relative">
                    <img
                      src={preview}
                      alt={`Additional image ${index + 1}`}
                      className="w-24 h-24 object-cover rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => removeAdditionalImage(index)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {/* Upload button */}
                {additionalImagePreviews.length < 6 && (
                  <div 
                    className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-purple-400 transition-colors cursor-pointer"
                    onClick={handleAdditionalImagesClick}
                  >
                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-xs text-gray-500">Add more</p>
                  </div>
                )}
              </div>
              {/* Hidden file input */}
              <input
                ref={additionalImagesInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleAdditionalImagesUpload}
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
                  <span>Updating Property...</span>
                </>
              ) : (
                <span>Update Property</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </LandlordDashboardLayout>
  );
};

export default EditProperty;
