'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import toast from 'react-hot-toast';
import { Megaphone, ArrowLeft, Building2, Layers, Home } from 'lucide-react';

interface Apartment {
  id: string;
  name: string;
  full_address: string;
}

interface Flat {
  id: string;
  number: string;
  floor: number | null;
  apartment_id: string;
}

interface FormData {
  title: string;
  message: string;
  target_type: 'all_apartments' | 'specific_apartments' | 'specific_floors' | 'specific_flats';
  target_data: {
    apartment_ids?: string[];
    apartment_id?: string;
    floor_numbers?: string[];
    flat_ids?: string[];
  };
  priority: 'normal' | 'high' | 'urgent';
}

const CreateAnnouncement = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [loading, setLoading] = useState(false);
  const [apartments, setApartments] = useState<Apartment[]>([]);
  const [flats, setFlats] = useState<Flat[]>([]);
  const [selectedApartmentId, setSelectedApartmentId] = useState<string>('');
  const [availableFloors, setAvailableFloors] = useState<number[]>([]);

  const [formData, setFormData] = useState<FormData>({
    title: '',
    message: '',
    target_type: 'all_apartments',
    target_data: {},
    priority: 'normal'
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fetch apartments
  const fetchApartments = useCallback(async () => {
    if (!user) return;
    
    try {
      const response = await fetch(`/api/apartments?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();
      
      if (response.ok) {
        setApartments(data.apartments || []);
      } else {
        toast.error(data.error || 'Failed to load apartments');
      }
    } catch (error) {
      console.error('Error fetching apartments:', error);
      toast.error('Failed to load apartments');
    }
  }, [user]);

  // Fetch flats for selected apartment
  const fetchFlats = useCallback(async (apartmentId: string) => {
    if (!apartmentId) {
      setFlats([]);
      setAvailableFloors([]);
      return;
    }

    try {
      const response = await fetch(`/api/apartments/${apartmentId}`);
      const data = await response.json();
      
      if (response.ok && data.apartment) {
        const apartmentFlats = data.apartment.flats || [];
        setFlats(apartmentFlats);
        
        // Extract unique floor numbers
        const floors = [...new Set(apartmentFlats.map((flat: Flat) => flat.floor).filter(Boolean))] as number[];
        setAvailableFloors(floors.sort((a, b) => a - b));
      }
    } catch (error) {
      console.error('Error fetching flats:', error);
      toast.error('Failed to load flats');
    }
  }, []);

  useEffect(() => {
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

    if (isAuthenticated && user) {
      fetchApartments();
    }
  }, [isAuthenticated, user, isLoading, router, fetchApartments]);

  // Fetch flats when apartment is selected for floors/flats targeting
  useEffect(() => {
    if (formData.target_type === 'specific_floors' || formData.target_type === 'specific_flats') {
      if (formData.target_data.apartment_id) {
        fetchFlats(formData.target_data.apartment_id);
        setSelectedApartmentId(formData.target_data.apartment_id);
      }
    }
  }, [formData.target_type, formData.target_data.apartment_id, fetchFlats]);

  const handleInputChange = (field: keyof FormData, value: string | FormData['target_type'] | FormData['target_data'] | FormData['priority']) => {
    // Clear errors for this field
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }

    // Reset target_data when target_type changes
    if (field === 'target_type') {
      setFormData(prev => ({
        ...prev,
        target_data: {},
        target_type: value as FormData['target_type']
      }));
      setSelectedApartmentId('');
      setFlats([]);
      setAvailableFloors([]);
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }));
    }
  };

  const handleTargetDataChange = (field: string, value: string[] | string) => {
    setFormData(prev => ({
      ...prev,
      target_data: {
        ...prev.target_data,
        [field]: value
      }
    }));
  };

  const handleApartmentSelect = (apartmentId: string) => {
    setSelectedApartmentId(apartmentId);
    handleTargetDataChange('apartment_id', apartmentId);
    fetchFlats(apartmentId);
  };

  const toggleArrayItem = (array: string[], item: string): string[] => {
    if (array.includes(item)) {
      return array.filter(i => i !== item);
    }
    return [...array, item];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validation
    if (!formData.title.trim()) {
      setErrors(prev => ({ ...prev, title: 'Title is required' }));
      return;
    }

    if (!formData.message.trim()) {
      setErrors(prev => ({ ...prev, message: 'Message is required' }));
      return;
    }

    // Validate target_data based on target_type
    if (formData.target_type === 'specific_apartments') {
      if (!formData.target_data.apartment_ids || formData.target_data.apartment_ids.length === 0) {
        setErrors(prev => ({ ...prev, target_data: 'Please select at least one apartment' }));
        return;
      }
    } else if (formData.target_type === 'specific_floors') {
      if (!formData.target_data.apartment_id) {
        setErrors(prev => ({ ...prev, target_data: 'Please select an apartment' }));
        return;
      }
      if (!formData.target_data.floor_numbers || formData.target_data.floor_numbers.length === 0) {
        setErrors(prev => ({ ...prev, target_data: 'Please select at least one floor' }));
        return;
      }
    } else if (formData.target_type === 'specific_flats') {
      if (!formData.target_data.apartment_id) {
        setErrors(prev => ({ ...prev, target_data: 'Please select an apartment' }));
        return;
      }
      if (!formData.target_data.flat_ids || formData.target_data.flat_ids.length === 0) {
        setErrors(prev => ({ ...prev, target_data: 'Please select at least one flat' }));
        return;
      }
    }

    try {
      setLoading(true);
      const response = await fetch('/api/announcements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          user_id: user?.id,
          user_type: user?.user_type
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Announcement created successfully!');
        router.push('/landlord/announcements');
      } else {
        toast.error(data.error || 'Failed to create announcement');
        setErrors(prev => ({ ...prev, submit: data.error || 'Failed to create announcement' }));
      }
    } catch (error) {
      console.error('Error creating announcement:', error);
      toast.error('An error occurred while creating announcement');
      setErrors(prev => ({ ...prev, submit: 'An error occurred' }));
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
    return (
      <LandlordDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading...</div>
        </div>
      </LandlordDashboardLayout>
    );
  }

  return (
    <LandlordDashboardLayout>
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.back()}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </button>
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Megaphone className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Create Announcement</h1>
              <p className="text-gray-600">Send announcements to your tenants</p>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-6">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                errors.title ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="Enter announcement title"
              required
            />
            {errors.title && (
              <p className="text-red-500 text-sm mt-1">{errors.title}</p>
            )}
          </div>

          {/* Message */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Message <span className="text-red-500">*</span>
            </label>
            <textarea
              value={formData.message}
              onChange={(e) => handleInputChange('message', e.target.value)}
              rows={6}
              className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 ${
                errors.message ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="Enter announcement message"
              required
            />
            {errors.message && (
              <p className="text-red-500 text-sm mt-1">{errors.message}</p>
            )}
          </div>

          {/* Priority */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Priority
            </label>
            <select
              value={formData.priority}
              onChange={(e) => handleInputChange('priority', e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
            >
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          {/* Target Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Target Audience <span className="text-red-500">*</span>
            </label>
            <div className="space-y-3">
              <label className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                <input
                  type="radio"
                  name="target_type"
                  value="all_apartments"
                  checked={formData.target_type === 'all_apartments'}
                  onChange={(e) => handleInputChange('target_type', e.target.value)}
                  className="mr-3"
                />
                <Building2 className="w-5 h-5 text-gray-400 mr-3" />
                <div>
                  <div className="font-medium text-gray-900">All Apartments</div>
                  <div className="text-sm text-gray-500">Send to all tenants in all your apartments</div>
                </div>
              </label>

              <label className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                <input
                  type="radio"
                  name="target_type"
                  value="specific_apartments"
                  checked={formData.target_type === 'specific_apartments'}
                  onChange={(e) => handleInputChange('target_type', e.target.value)}
                  className="mr-3"
                />
                <Building2 className="w-5 h-5 text-gray-400 mr-3" />
                <div>
                  <div className="font-medium text-gray-900">Specific Apartments</div>
                  <div className="text-sm text-gray-500">Select specific apartments</div>
                </div>
              </label>

              <label className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                <input
                  type="radio"
                  name="target_type"
                  value="specific_floors"
                  checked={formData.target_type === 'specific_floors'}
                  onChange={(e) => handleInputChange('target_type', e.target.value)}
                  className="mr-3"
                />
                <Layers className="w-5 h-5 text-gray-400 mr-3" />
                <div>
                  <div className="font-medium text-gray-900">Specific Floors</div>
                  <div className="text-sm text-gray-500">Select apartment and floor numbers</div>
                </div>
              </label>

              <label className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                <input
                  type="radio"
                  name="target_type"
                  value="specific_flats"
                  checked={formData.target_type === 'specific_flats'}
                  onChange={(e) => handleInputChange('target_type', e.target.value)}
                  className="mr-3"
                />
                <Home className="w-5 h-5 text-gray-400 mr-3" />
                <div>
                  <div className="font-medium text-gray-900">Specific Flats</div>
                  <div className="text-sm text-gray-500">Select individual flats</div>
                </div>
              </label>
            </div>
          </div>

          {/* Dynamic Target Selection */}
          {formData.target_type === 'specific_apartments' && (
            <div className="p-4 bg-gray-50 rounded-lg">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Apartments <span className="text-red-500">*</span>
              </label>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {apartments.map((apartment) => (
                  <label key={apartment.id} className="flex items-center p-3 bg-white rounded border cursor-pointer hover:bg-gray-50">
                    <input
                      type="checkbox"
                      checked={formData.target_data.apartment_ids?.includes(apartment.id) || false}
                      onChange={() => {
                        const currentIds = formData.target_data.apartment_ids || [];
                        handleTargetDataChange('apartment_ids', toggleArrayItem(currentIds, apartment.id));
                      }}
                      className="mr-3"
                    />
                    <div>
                      <div className="font-medium text-gray-900">{apartment.name}</div>
                      <div className="text-sm text-gray-500">{apartment.full_address}</div>
                    </div>
                  </label>
                ))}
              </div>
              {apartments.length === 0 && (
                <p className="text-sm text-gray-500">No apartments available</p>
              )}
            </div>
          )}

          {formData.target_type === 'specific_floors' && (
            <div className="p-4 bg-gray-50 rounded-lg space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Apartment <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.target_data.apartment_id || ''}
                  onChange={(e) => handleApartmentSelect(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="">Select an apartment</option>
                  {apartments.map((apartment) => (
                    <option key={apartment.id} value={apartment.id}>
                      {apartment.name} - {apartment.full_address}
                    </option>
                  ))}
                </select>
              </div>

              {selectedApartmentId && availableFloors.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Floors <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {availableFloors.map((floor) => (
                      <label key={floor} className="flex items-center p-3 bg-white rounded border cursor-pointer hover:bg-gray-50">
                        <input
                          type="checkbox"
                          checked={formData.target_data.floor_numbers?.includes(floor.toString()) || false}
                          onChange={() => {
                            const currentFloors = formData.target_data.floor_numbers || [];
                            handleTargetDataChange('floor_numbers', toggleArrayItem(currentFloors, floor.toString()));
                          }}
                          className="mr-2"
                        />
                        <span className="text-sm font-medium">Floor {floor}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {formData.target_type === 'specific_flats' && (
            <div className="p-4 bg-gray-50 rounded-lg space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Apartment <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.target_data.apartment_id || ''}
                  onChange={(e) => handleApartmentSelect(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                >
                  <option value="">Select an apartment</option>
                  {apartments.map((apartment) => (
                    <option key={apartment.id} value={apartment.id}>
                      {apartment.name} - {apartment.full_address}
                    </option>
                  ))}
                </select>
              </div>

              {selectedApartmentId && flats.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Flats <span className="text-red-500">*</span>
                  </label>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {flats.map((flat) => (
                      <label key={flat.id} className="flex items-center p-3 bg-white rounded border cursor-pointer hover:bg-gray-50">
                        <input
                          type="checkbox"
                          checked={formData.target_data.flat_ids?.includes(flat.id) || false}
                          onChange={() => {
                            const currentIds = formData.target_data.flat_ids || [];
                            handleTargetDataChange('flat_ids', toggleArrayItem(currentIds, flat.id));
                          }}
                          className="mr-3"
                        />
                        <div>
                          <div className="font-medium text-gray-900">Flat {flat.number}</div>
                          {flat.floor !== null && (
                            <div className="text-sm text-gray-500">Floor {flat.floor}</div>
                          )}
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {errors.target_data && (
            <p className="text-red-500 text-sm">{errors.target_data}</p>
          )}

          {errors.submit && (
            <p className="text-red-500 text-sm">{errors.submit}</p>
          )}

          {/* Submit Button */}
          <div className="flex justify-end space-x-4 pt-4 border-t">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating...' : 'Create Announcement'}
            </button>
          </div>
        </form>
      </div>
    </LandlordDashboardLayout>
  );
};

export default CreateAnnouncement;


