'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import { 
  ArrowLeft, 
  Upload, 
  X,
  Home,
  User,
  DollarSign,
  Sofa,
  Image as ImageIcon,
  Calendar,
  Percent,
  FileText
} from 'lucide-react';
import toast from 'react-hot-toast';

interface FormData {
  number: string;
  bhk: number;
  floor: string;
  rent_amount: number;
  advance_amount: number;
  flat_type: 'furnished' | 'semi-furnished' | 'unfurnished';
  furniture_list: boolean;
  furniture: string[];
  utilities: string[];
  number_of_tenants: number;
  current_tenant_id?: string;
  // Contract fields
  contract_start_date: string;
  contract_end_date: string;
  security_deposit: number;
  rent_increment_percentage: number;
  create_contract: boolean;
}

interface FormErrors {
  number?: string;
  bhk?: string;
  floor?: string;
  rent_amount?: string;
  advance_amount?: string;
  number_of_tenants?: string;
  furniture?: string;
  tenant_assignment?: string;
  // Contract errors
  contract_start_date?: string;
  contract_end_date?: string;
  security_deposit?: string;
  rent_increment_percentage?: string;
}

interface Tenant {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
}

const AddFlat = () => {
  const router = useRouter();
  const params = useParams();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [loading, setLoading] = useState(false);
  const [apartmentId, setApartmentId] = useState<string>('');
  const [availableTenants, setAvailableTenants] = useState<Tenant[]>([]);
  const [bankAccounts, setBankAccounts] = useState<Array<{ id: string; display_name: string }>>([]);
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>('');
  const [flatImages, setFlatImages] = useState<File[]>([]);
  const [flatImagePreviews, setFlatImagePreviews] = useState<string[]>([]);
  const [utilitiesText, setUtilitiesText] = useState<string>('');
  const [furnitureText, setFurnitureText] = useState<string>('');
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);

  // Use refs for file inputs
  const flatImagesInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState<FormData>({
    number: '',
    bhk: 1,
    floor: '',
    rent_amount: 0,
    advance_amount: 0,
    flat_type: 'unfurnished',
    furniture_list: false,
    furniture: [],
    utilities: [],
    number_of_tenants: 1,
    current_tenant_id: '',
    // Contract fields
    contract_start_date: '',
    contract_end_date: '',
    security_deposit: 0,
    rent_increment_percentage: 0,
    create_contract: false
  });

  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (params?.apartmentId) {
      setApartmentId(params.apartmentId as string);
    }
  }, [params]);

  // Auto-populate contract dates when tenant is selected
  useEffect(() => {
    if (formData.create_contract && formData.current_tenant_id) {
      const today = new Date().toISOString().split('T')[0];
      const oneYearFromNow = new Date();
      oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
      const futureDate = oneYearFromNow.toISOString().split('T')[0];
      
      setFormData(prev => ({
        ...prev,
        contract_start_date: prev.contract_start_date || today,
        contract_end_date: prev.contract_end_date || futureDate,
        security_deposit: prev.security_deposit || prev.rent_amount, // Default to rent amount
        rent_increment_percentage: prev.rent_increment_percentage || 5 // Default 5%
      }));
    }
  }, [formData.create_contract, formData.current_tenant_id]);

  const fetchAvailableTenants = useCallback(async () => {
    if (!user || !apartmentId) return;
    
    try {
      const response = await fetch(`/api/tenants/available?user_id=${user.id}&user_type=${user.user_type}&apartment_id=${apartmentId}`);
      const data = await response.json();
      
      if (response.ok) {
        setAvailableTenants(data.tenants || []);
      } else {
        console.error('Error fetching available tenants:', data.error);
        toast.error('Failed to fetch available tenants');
      }
    } catch (error) {
      console.error('Error fetching available tenants:', error);
      toast.error('Failed to fetch available tenants');
    }
  }, [user, apartmentId]);

  const fetchBankAccounts = useCallback(async () => {
    if (!user || !apartmentId) return;
    try {
      const res = await fetch(`/api/apartments/${apartmentId}/bank-accounts?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await res.json();
      if (res.ok) {
        setBankAccounts((data.accounts || []).map((a: { id: string; display_name: string }) => ({ id: a.id, display_name: a.display_name })));
      } else {
        console.error('Error fetching bank accounts:', data.error);
      }
    } catch (e) {
      console.error('Error fetching bank accounts:', e);
    }
  }, [user, apartmentId]);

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

    if (isAuthenticated && user && apartmentId) {
      fetchAvailableTenants();
      fetchBankAccounts();
    }
  }, [isAuthenticated, user, isLoading, apartmentId, router, fetchAvailableTenants, fetchBankAccounts]);

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData(prev => ({
        ...prev,
        [name]: checked
      }));
    } else if (type === 'number') {
      setFormData(prev => ({
        ...prev,
        [name]: parseFloat(value) || 0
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

  // Handle flat type change
  const handleFlatTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const flatType = e.target.value as 'furnished' | 'semi-furnished' | 'unfurnished';
    setFormData(prev => ({
      ...prev,
      flat_type: flatType,
      furniture_list: flatType !== 'unfurnished',
      furniture: flatType === 'unfurnished' ? [] : prev.furniture
    }));

    // Clear furniture-related errors
    if (errors.furniture) {
      setErrors(prev => ({
        ...prev,
        furniture: undefined
      }));
    }
  };

  // Handle tenant selection
  const handleTenantChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const tenantId = e.target.value;
    const tenant = availableTenants.find(t => t.id === tenantId);
    
    setSelectedTenant(tenant || null);
    setFormData(prev => ({
      ...prev,
      current_tenant_id: tenantId || ''
    }));

    // Clear tenant assignment error
    if (errors.tenant_assignment) {
      setErrors(prev => ({
        ...prev,
        tenant_assignment: undefined
      }));
    }
  };

  // Handle utilities text change
  const handleUtilitiesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setUtilitiesText(value);
    
    // Convert comma-separated text to array
    const utilities = value.split(',').map(item => item.trim()).filter(item => item !== '');
    setFormData(prev => ({
      ...prev,
      utilities: utilities
    }));
  };

  // Handle furniture text change
  const handleFurnitureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setFurnitureText(value);
    
    // Convert comma-separated text to array
    const furniture = value.split(',').map(item => item.trim()).filter(item => item !== '');
    setFormData(prev => ({
      ...prev,
      furniture: furniture
    }));
  };

  // Handle flat images upload button click
  const handleFlatImagesClick = () => {
    flatImagesInputRef.current?.click();
  };

  // Handle flat images upload
  const handleFlatImagesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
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

    if (validFiles.length + flatImages.length > 6) {
      toast.error('Maximum 6 images allowed');
      return;
    }

    setFlatImages(prev => [...prev, ...validFiles]);

    // Create previews
    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        setFlatImagePreviews(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  // Remove flat image
  const removeFlatImage = (index: number) => {
    setFlatImages(prev => prev.filter((_, i) => i !== index));
    setFlatImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  // Form validation
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.number.trim()) {
      newErrors.number = 'Flat number is required';
    }

    if (formData.bhk < 1 || formData.bhk > 4) {
      newErrors.bhk = 'BHK must be between 1 and 4';
    }

    if (!formData.floor.trim()) {
      newErrors.floor = 'Floor is required';
    }

    if (formData.rent_amount <= 0) {
      newErrors.rent_amount = 'Rent amount must be greater than 0';
    }

    if (formData.advance_amount < 0) {
      newErrors.advance_amount = 'Advance amount cannot be negative';
    }

    // Advance can be greater than rent; only validate against negative numbers

    if (formData.number_of_tenants < 1) {
      newErrors.number_of_tenants = 'Number of tenants must be at least 1';
    }

    // Furniture validation for furnished/semi-furnished
    if (formData.flat_type !== 'unfurnished' && (!furnitureText.trim() || formData.furniture.length === 0)) {
      newErrors.furniture = 'Please add at least one furniture item for furnished/semi-furnished flats';
    }

    // Tenant assignment validation
    if (formData.current_tenant_id && !selectedTenant) {
      newErrors.tenant_assignment = 'Please select a valid tenant';
    }

    // Contract validation (only if create_contract is enabled)
    if (formData.create_contract) {
      if (!formData.contract_start_date) {
        newErrors.contract_start_date = 'Contract start date is required';
      }

      if (!formData.contract_end_date) {
        newErrors.contract_end_date = 'Contract end date is required';
      }

      if (formData.contract_start_date && formData.contract_end_date) {
        const startDate = new Date(formData.contract_start_date);
        const endDate = new Date(formData.contract_end_date);
        
        if (startDate >= endDate) {
          newErrors.contract_end_date = 'Contract end date must be after start date';
        }
      }

      if (formData.security_deposit < 0) {
        newErrors.security_deposit = 'Security deposit cannot be negative';
      }

      if (formData.rent_increment_percentage < 0) {
        newErrors.rent_increment_percentage = 'Rent increment percentage cannot be negative';
      }

      if (formData.rent_increment_percentage > 100) {
        newErrors.rent_increment_percentage = 'Rent increment percentage cannot exceed 100%';
      }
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
      formDataToSend.append('number', formData.number.trim());
      formDataToSend.append('bhk', formData.bhk.toString());
      formDataToSend.append('floor', formData.floor.trim());
      formDataToSend.append('rent_amount', formData.rent_amount.toString());
      formDataToSend.append('advance_amount', formData.advance_amount.toString());
      formDataToSend.append('flat_type', formData.flat_type);
      formDataToSend.append('furniture_list', formData.furniture_list.toString());
      formDataToSend.append('number_of_tenants', formData.number_of_tenants.toString());
      
      // Add utilities
      formData.utilities.forEach(utility => {
        formDataToSend.append('utilities', utility);
      });

      // Add furniture (comma-separated)
      if (furnitureText.trim()) {
        formDataToSend.append('furniture', furnitureText.trim());
      }

      // Add optional tenant assignment
      if (formData.current_tenant_id) {
        formDataToSend.append('current_tenant_id', formData.current_tenant_id);
      }

      // Add authentication fields
      formDataToSend.append('user_id', user.id);
      formDataToSend.append('user_type', user.user_type);

      // Add flat images
      flatImages.forEach((image) => {
        formDataToSend.append('flat_images', image);
      });

      const response = await fetch(`/api/flats?apartment_id=${apartmentId}`, {
        method: 'POST',
        body: formDataToSend
      });

      const data = await response.json();

      if (response.ok) {
        // Map bank account if selected
        if (data.flat?.id && selectedBankAccountId) {
          try {
            const mapForm = new FormData();
            mapForm.append('user_id', user.id);
            mapForm.append('user_type', user.user_type);
            mapForm.append('bank_account_id', selectedBankAccountId);
            await fetch(`/api/flats/${data.flat.id}/bank-account`, { method: 'PUT', body: mapForm });
          } catch (mapErr) {
            console.error('Failed to map bank account:', mapErr);
          }
        }

        // If contract creation is enabled and tenant is selected, create the contract
        if (formData.create_contract && formData.current_tenant_id && data.flat?.id) {
          try {
            const contractResponse = await fetch(`/api/tenants/${formData.current_tenant_id}/contract`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                flat_id: data.flat.id,
                contract_start_date: formData.contract_start_date,
                contract_end_date: formData.contract_end_date,
                rent_amount: formData.rent_amount,
                advance_received: formData.advance_amount,
                security_deposit: formData.security_deposit,
                rent_increment_percentage: formData.rent_increment_percentage,
                last_rent_increment_date: formData.contract_start_date,
                user_id: user.id,
                user_type: user.user_type
              })
            });

            const contractData = await contractResponse.json();

            if (contractResponse.ok) {
              toast.success('Flat and contract created successfully!');
            } else {
              toast.success('Flat created successfully, but contract creation failed');
              console.error('Contract creation error:', contractData.error);
            }
          } catch (contractError) {
            console.error('Error creating contract:', contractError);
            toast.success('Flat created successfully, but contract creation failed');
          }
        } else {
          toast.success('Flat created successfully!');
        }
        
        router.push(`/landlord/properties/${apartmentId}`);
      } else {
        toast.error(data.error || 'Failed to create flat');
      }
    } catch (error) {
      console.error('Error creating flat:', error);
      toast.error('An error occurred while creating the flat');
    } finally {
      setLoading(false);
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
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Add Flat Details</h1>
          <p className="text-gray-600 text-lg">Add a new flat to your apartment</p>
          <div className="w-full h-px bg-purple-200 mt-4"></div>
        </div>
        
        {/* Back Button */}
        <button
          onClick={() => router.push(`/landlord/properties/${apartmentId}`)}
          className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back</span>
        </button>
      </div>

      {/* Form Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Flat Details Section */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
              <Home className="w-6 h-6 mr-3 text-purple-600" />
              Flat Details
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Flat No *
                </label>
                <input
                  type="text"
                  name="number"
                  value={formData.number}
                  onChange={handleInputChange}
                  placeholder="e.g., A-101, B-202"
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                    errors.number ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.number && (
                  <p className="text-red-500 text-sm mt-1">{errors.number}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  No: of BHK&apos;s *
                </label>
                <select
                  name="bhk"
                  value={formData.bhk}
                  onChange={handleInputChange}
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                    errors.bhk ? 'border-red-500' : 'border-gray-300'
                  }`}
                >
                  <option value={1}>1 BHK</option>
                  <option value={2}>2 BHK</option>
                  <option value={3}>3 BHK</option>
                  <option value={4}>4 BHK</option>
                </select>
                {errors.bhk && (
                  <p className="text-red-500 text-sm mt-1">{errors.bhk}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Floor Number *
                </label>
                <input
                  type="text"
                  name="floor"
                  value={formData.floor}
                  onChange={handleInputChange}
                  placeholder="e.g., 1st, 2nd, Ground"
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                    errors.floor ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.floor && (
                  <p className="text-red-500 text-sm mt-1">{errors.floor}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Status
                </label>
                <select
                  name="status"
                  value={formData.current_tenant_id ? 'occupied' : 'vacant'}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                  disabled
                >
                  <option value="vacant">Vacant</option>
                  <option value="occupied">Occupied</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">Status is automatically set based on tenant assignment</p>
              </div>
            </div>
          </div>

          {/* Payment Section */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
              <DollarSign className="w-6 h-6 mr-3 text-purple-600" />
              Payment
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Rent Amount (₹) *
                </label>
                <input
                  type="number"
                  name="rent_amount"
                  value={formData.rent_amount}
                  onChange={handleInputChange}
                  min="0"
                  step="0.01"
                  placeholder="e.g., 25000"
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                    errors.rent_amount ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.rent_amount && (
                  <p className="text-red-500 text-sm mt-1">{errors.rent_amount}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Advance Amount (₹) *
                </label>
                <input
                  type="number"
                  name="advance_amount"
                  value={formData.advance_amount}
                  onChange={handleInputChange}
                  min="0"
                  step="0.01"
                  placeholder="e.g., 50000"
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                    errors.advance_amount ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.advance_amount && (
                  <p className="text-red-500 text-sm mt-1">{errors.advance_amount}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Payment Bank Account (optional)
                </label>
                <select
                  value={selectedBankAccountId}
                  onChange={(e) => setSelectedBankAccountId(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="">Use apartment default</option>
                  {bankAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>{acc.display_name}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">You can override the apartment default account for this flat.</p>
              </div>
            </div>
          </div>

          {/* Furniture Section */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
              <Sofa className="w-6 h-6 mr-3 text-purple-600" />
              Furniture
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Flat Type *
                </label>
                <select
                  name="flat_type"
                  value={formData.flat_type}
                  onChange={handleFlatTypeChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="unfurnished">Unfurnished</option>
                  <option value="semi-furnished">Semi-furnished</option>
                  <option value="furnished">Furnished</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Furniture List
                </label>
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    name="furniture_list"
                    checked={formData.furniture_list}
                    onChange={handleInputChange}
                    disabled={formData.flat_type === 'unfurnished'}
                    className="w-4 h-4 text-purple-600 bg-gray-100 border-gray-300 rounded focus:ring-purple-500 focus:ring-2 cursor-pointer disabled:opacity-50"
                  />
                  <label className="text-sm font-medium text-gray-700 cursor-pointer">
                    Furniture List Available
                  </label>
                </div>
                {formData.flat_type === 'unfurnished' && (
                  <p className="text-xs text-gray-500 mt-1">Disabled for unfurnished flats</p>
                )}
              </div>
            </div>

            {/* Furniture Items */}
            {formData.flat_type !== 'unfurnished' && (
              <div className="mt-6">
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Furniture Items (Comma-separated) *
                </label>
                <input
                  type="text"
                  value={furnitureText}
                  onChange={handleFurnitureChange}
                  placeholder="e.g., Sofa, Bed, Wardrobe"
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                    errors.furniture ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.furniture && (
                  <p className="text-red-500 text-sm mt-1">{errors.furniture}</p>
                )}
              </div>
            )}

            {/* Utilities */}
            <div className="mt-6">
              <label className="block text-sm font-medium text-teal-600 mb-2">
                Utilities (Comma-separated)
              </label>
              <input
                type="text"
                value={utilitiesText}
                onChange={handleUtilitiesChange}
                placeholder="e.g., Water, Electricity, Gas"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
              />
            </div>
          </div>

          {/* Tenant Details Section */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
              <User className="w-6 h-6 mr-3 text-purple-600" />
              Tenant Details
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Tenant Name
                </label>
                <select
                  name="current_tenant_id"
                  value={formData.current_tenant_id}
                  onChange={handleTenantChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="">Select a tenant (optional)</option>
                  {availableTenants.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.full_name}
                    </option>
                  ))}
                </select>
                {errors.tenant_assignment && (
                  <p className="text-red-500 text-sm mt-1">{errors.tenant_assignment}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={selectedTenant?.email || ''}
                  disabled
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                  placeholder="Auto-populated when tenant is selected"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Contact Number
                </label>
                <input
                  type="tel"
                  value={selectedTenant?.phone_number || ''}
                  disabled
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                  placeholder="Auto-populated when tenant is selected"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-teal-600 mb-2">
                  Total Tenants in Flat *
                </label>
                <input
                  type="number"
                  name="number_of_tenants"
                  value={formData.number_of_tenants}
                  onChange={handleInputChange}
                  min="1"
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                    errors.number_of_tenants ? 'border-red-500' : 'border-gray-300'
                  }`}
                />
                {errors.number_of_tenants && (
                  <p className="text-red-500 text-sm mt-1">{errors.number_of_tenants}</p>
                )}
              </div>
            </div>
          </div>

          {/* Tenant Contract Section */}
          {formData.current_tenant_id && (
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
                <FileText className="w-6 h-6 mr-3 text-purple-600" />
                Tenant Contract Details
              </h2>
              
              {/* Contract Creation Toggle */}
              <div className="mb-6">
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    name="create_contract"
                    checked={formData.create_contract}
                    onChange={handleInputChange}
                    className="w-4 h-4 text-purple-600 bg-gray-100 border-gray-300 rounded focus:ring-purple-500 focus:ring-2 cursor-pointer"
                  />
                  <label className="text-sm font-medium text-gray-700 cursor-pointer">
                    Create contract for this tenant
                  </label>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Enable this to create a rental contract along with the flat
                </p>
              </div>

              {/* Contract Fields */}
              {formData.create_contract && (
                <div className="space-y-6">
                  {/* Contract Dates */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-teal-600 mb-2">
                        <Calendar className="w-4 h-4 inline mr-2" />
                        Contract Start Date *
                      </label>
                      <input
                        type="date"
                        name="contract_start_date"
                        value={formData.contract_start_date}
                        onChange={handleInputChange}
                        className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                          errors.contract_start_date ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {errors.contract_start_date && (
                        <p className="text-red-500 text-sm mt-1">{errors.contract_start_date}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-teal-600 mb-2">
                        <Calendar className="w-4 h-4 inline mr-2" />
                        Contract End Date *
                      </label>
                      <input
                        type="date"
                        name="contract_end_date"
                        value={formData.contract_end_date}
                        onChange={handleInputChange}
                        className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                          errors.contract_end_date ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {errors.contract_end_date && (
                        <p className="text-red-500 text-sm mt-1">{errors.contract_end_date}</p>
                      )}
                    </div>
                  </div>

                  {/* Contract Financial Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-teal-600 mb-2">
                        <DollarSign className="w-4 h-4 inline mr-2" />
                        Security Deposit (₹) *
                      </label>
                      <input
                        type="number"
                        name="security_deposit"
                        value={formData.security_deposit}
                        onChange={handleInputChange}
                        min="0"
                        step="100"
                        placeholder="e.g., 25000"
                        className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                          errors.security_deposit ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {errors.security_deposit && (
                        <p className="text-red-500 text-sm mt-1">{errors.security_deposit}</p>
                      )}
                      <p className="text-xs text-gray-500 mt-1">
                        Auto-populated with rent amount, can be modified
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-teal-600 mb-2">
                        <Percent className="w-4 h-4 inline mr-2" />
                        Rent Increment Percentage (%) *
                      </label>
                      <input
                        type="number"
                        name="rent_increment_percentage"
                        value={formData.rent_increment_percentage}
                        onChange={handleInputChange}
                        min="0"
                        max="100"
                        step="0.1"
                        placeholder="e.g., 5.0"
                        className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                          errors.rent_increment_percentage ? 'border-red-500' : 'border-gray-300'
                        }`}
                      />
                      {errors.rent_increment_percentage && (
                        <p className="text-red-500 text-sm mt-1">{errors.rent_increment_percentage}</p>
                      )}
                      <p className="text-xs text-gray-500 mt-1">
                        Annual rent increment percentage (default: 5%)
                      </p>
                    </div>
                  </div>

                  {/* Contract Summary */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h4 className="text-sm font-semibold text-blue-800 mb-2">Contract Summary</h4>
                    <div className="text-sm text-blue-700 space-y-1">
                      <p><strong>Tenant:</strong> {selectedTenant?.full_name}</p>
                      <p><strong>Rent Amount:</strong> ₹{formData.rent_amount.toLocaleString()}</p>
                      <p><strong>Advance Received:</strong> ₹{formData.advance_amount.toLocaleString()}</p>
                      <p><strong>Security Deposit:</strong> ₹{formData.security_deposit.toLocaleString()}</p>
                      <p><strong>Contract Period:</strong> {formData.contract_start_date} to {formData.contract_end_date}</p>
                      <p><strong>Rent Increment:</strong> {formData.rent_increment_percentage}% annually</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Media Uploads Section */}
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
              <ImageIcon className="w-6 h-6 mr-3 text-purple-600" />
              Media Uploads
            </h2>
            
            <div>
              <h3 className="text-lg font-semibold text-green-600 mb-4">Property Photos</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {/* Existing images */}
                {flatImagePreviews.map((preview, index) => (
                  <div key={index} className="relative">
                    <img
                      src={preview}
                      alt={`Flat image ${index + 1}`}
                      className="w-24 h-24 object-cover rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => removeFlatImage(index)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {/* Upload button */}
                {flatImagePreviews.length < 6 && (
                  <div 
                    className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-purple-400 transition-colors cursor-pointer"
                    onClick={handleFlatImagesClick}
                  >
                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-xs text-gray-500">Add images</p>
                  </div>
                )}
              </div>
              {/* Hidden file input */}
              <input
                ref={flatImagesInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFlatImagesUpload}
                className="hidden"
              />
              <p className="text-xs text-gray-500 mt-2">Maximum 6 images, 10MB each</p>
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
                  <span>Creating Flat...</span>
                </>
              ) : (
                <span>Create Flat</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </LandlordDashboardLayout>
  );
};

export default AddFlat;