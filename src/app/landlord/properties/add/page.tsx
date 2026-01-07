/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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
}

interface FormErrors {
  name?: string;
  category?: string;
  full_address?: string;
  area_sqft?: string;
}

const AddProperty = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [loading, setLoading] = useState(false);
  const [mainImage, setMainImage] = useState<File | null>(null);
  const [additionalImages, setAdditionalImages] = useState<File[]>([]);
  const [mainImagePreview, setMainImagePreview] = useState<string>('');
  const [additionalImagePreviews, setAdditionalImagePreviews] = useState<string[]>([]);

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
    parking_available: false
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [bankAccounts, setBankAccounts] = useState<Array<{
    id?: string;
    display_name: string;
    bank_name: string;
    account_holder_name: string;
    account_number: string;
    ifsc_code: string;
    upi_id?: string;
    is_default?: boolean;
  }>>([
    { display_name: '', bank_name: '', account_holder_name: '', account_number: '', ifsc_code: '', upi_id: '', is_default: true }
  ]);

  // Check authentication and user type
  useEffect(() => {
    // Debug: Log current state
    console.log('Add Property - Current Redux State:', { isAuthenticated, user, isLoading });
    console.log('Add Property - localStorage user:', localStorage.getItem('user'));
    
    // Don't redirect if still loading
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

  const handleBankInputChange = (idx: number, name: string, value: string) => {
    setBankAccounts(prev => prev.map((acc, i) => {
      if (i === idx) {
        return { ...acc, [name]: value };
      }
      return acc;
    }));
  };

  const addAnotherAccount = () => {
    setBankAccounts(prev => [...prev, { display_name: '', bank_name: '', account_holder_name: '', account_number: '', ifsc_code: '', upi_id: '', is_default: false }]);
  };

  const removeAccount = (idx: number) => {
    setBankAccounts(prev => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length > 0 && !next.some(a => a.is_default)) {
        next[0].is_default = true;
      }
      return next.length > 0 ? next : [{ display_name: '', bank_name: '', account_holder_name: '', account_number: '', ifsc_code: '', upi_id: '', is_default: true }];
    });
  };

  const setDefaultAccount = (idx: number) => {
    setBankAccounts(prev => prev.map((acc, i) => ({ ...acc, is_default: i === idx })));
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

    if (validFiles.length + additionalImages.length > 6) {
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
    setMainImagePreview('');
  };

  // Remove additional image
  const removeAdditionalImage = (index: number) => {
    setAdditionalImages(prev => prev.filter((_, i) => i !== index));
    setAdditionalImagePreviews(prev => prev.filter((_, i) => i !== index));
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

    if (!formData.area_sqft.trim()) {
      newErrors.area_sqft = 'Built-up area is required';
    }

    if (!mainImage) {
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

    // Double-check authentication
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
      
      // Add authentication fields - THIS WAS MISSING!
      formDataToSend.append('user_id', user.id);
      formDataToSend.append('user_type', user.user_type);

      // Debug: Log what we're sending
      console.log('Sending user data:', { user_id: user.id, user_type: user.user_type });

      // Add main image
      if (mainImage) {
        formDataToSend.append('main_image', mainImage);
      }

      // Add additional images
      additionalImages.forEach((image) => {
        formDataToSend.append('additional_images', image);
      });

      const response = await fetch('/api/apartments', {
        method: 'POST',
        body: formDataToSend
      });

      const data = await response.json();

      if (response.ok) {
        // Create all provided bank accounts
        try {
          const toCreate = bankAccounts.filter(acc => acc.display_name || acc.bank_name || acc.account_holder_name || acc.account_number || acc.ifsc_code);
          if (toCreate.length === 0) {
            toast.error('Please add at least one bank account');
          } else {
            for (const acc of toCreate) {
              const accForm = new FormData();
              accForm.append('user_id', user.id);
              accForm.append('user_type', user.user_type);
              accForm.append('display_name', acc.display_name);
              accForm.append('bank_name', acc.bank_name);
              accForm.append('account_holder_name', acc.account_holder_name);
              accForm.append('account_number', acc.account_number);
              accForm.append('ifsc_code', acc.ifsc_code);
              if (acc.upi_id) accForm.append('upi_id', acc.upi_id);
              if (acc.is_default) accForm.append('is_default', 'true');
              await fetch(`/api/apartments/${data.apartment?.id}/bank-accounts`, { method: 'POST', body: accForm });
            }
          }
        } catch (e) {
          console.error('Failed to create bank accounts:', e);
        }

        toast.success('Property created successfully!');
        router.push('/landlord/properties');
      } else {
        toast.error(data.error || 'Failed to create property');
      }
    } catch (error) {
      console.error('Error creating property:', error);
      toast.error('An error occurred while creating the property');
    } finally {
      setLoading(false);
    }
  };

  // Show loading while checking authentication
  if (isLoading || (!isAuthenticated && !user)) {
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
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Properties</h1>
          <p className="text-gray-600 text-lg">Manage your rental properties</p>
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
        <h2 className="text-2xl font-bold text-gray-900 mb-8">Add Property Details</h2>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Bank Accounts - inside main form */}
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Bank Accounts</h3>
            <div className="space-y-6">
              {bankAccounts.map((acc, idx) => (
                <div key={idx} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-2">
                      <input type="radio" name="defaultAccount" checked={!!acc.is_default} onChange={() => setDefaultAccount(idx)} className="w-4 h-4 text-purple-600" />
                      <span className="text-sm text-gray-700">Default for apartment</span>
                    </div>
                    {bankAccounts.length > 1 && (
                      <button type="button" onClick={() => removeAccount(idx)} className="text-red-600 text-sm">Remove</button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <input type="text" placeholder="Display Name" value={acc.display_name} onChange={(e) => handleBankInputChange(idx, 'display_name', e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
                    <input type="text" placeholder="Bank Name" value={acc.bank_name} onChange={(e) => handleBankInputChange(idx, 'bank_name', e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
                    <input type="text" placeholder="Account Holder Name" value={acc.account_holder_name} onChange={(e) => handleBankInputChange(idx, 'account_holder_name', e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
                    <input type="text" placeholder="Account Number" value={acc.account_number} onChange={(e) => handleBankInputChange(idx, 'account_number', e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
                    <input type="text" placeholder="IFSC Code" value={acc.ifsc_code} onChange={(e) => handleBankInputChange(idx, 'ifsc_code', e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
                    <input type="text" placeholder="UPI ID (optional)" value={acc.upi_id} onChange={(e) => handleBankInputChange(idx, 'upi_id', e.target.value)} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900" />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <button type="button" onClick={addAnotherAccount} className="bg-gray-100 hover:bg-gray-200 text-gray-800 px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer">Add another account</button>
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
                {/* Existing images */}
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
                  <span>Creating Property...</span>
                </>
              ) : (
                <span>Create Property</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </LandlordDashboardLayout>
  );
};

export default AddProperty;
