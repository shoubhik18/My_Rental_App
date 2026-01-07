'use client';

import React, { useState, useEffect } from 'react';
import { X, ChevronUp, Image as ImageIcon, Upload } from 'lucide-react';

interface MaintenanceRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (formData: FormData) => Promise<void>;
  isLoading: boolean;
  tenantFlatInfo?: {
    flat_id: string;
    apartment_name: string;
    flat_number: string;
  };
}

const MaintenanceRequestModal: React.FC<MaintenanceRequestModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isLoading,
  tenantFlatInfo
}) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: '',
    images: [] as File[]
  });
  const [isPriorityOpen, setIsPriorityOpen] = useState(false);

  const priorityOptions = ['low', 'medium', 'high', 'urgent'];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handlePrioritySelect = (priority: string) => {
    setFormData(prev => ({
      ...prev,
      priority
    }));
    setIsPriorityOpen(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setFormData(prev => ({
      ...prev,
      images: [...prev.images, ...files].slice(0, 3) // Limit to 3 images
    }));
  };

  const removeImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.description || !formData.priority) {
      alert('Please fill in all required fields');
      return;
    }

    if (!tenantFlatInfo?.flat_id) {
      alert('Flat information not available');
      return;
    }

    // Create FormData for submission
    const submitFormData = new FormData();
    submitFormData.append('request_title', formData.title); // API expects 'request_title'
    submitFormData.append('description', formData.description);
    submitFormData.append('priority', formData.priority);
    submitFormData.append('flat_id', tenantFlatInfo.flat_id);
    // tenant_id will be added by the parent component (maintenance page)
    
    // Add images as 'media_files' (API expects this field name)
    formData.images.forEach((image) => {
      submitFormData.append('media_files', image);
    });

    await onSubmit(submitFormData);
    closeModal();
  };

  const closeModal = () => {
    setFormData({
      title: '',
      description: '',
      priority: '',
      images: []
    });
    setIsPriorityOpen(false);
    onClose();
  };

  // Cleanup object URLs to prevent memory leaks
  useEffect(() => {
    return () => {
      formData.images.forEach((image) => {
        URL.revokeObjectURL(URL.createObjectURL(image));
      });
    };
  }, [formData.images]);

  const getPriorityDisplay = (priority: string) => {
    switch (priority) {
      case 'low': return 'Low';
      case 'medium': return 'Medium';
      case 'high': return 'High';
      case 'urgent': return 'Urgent';
      default: return priority;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md max-h-[80vh] shadow-xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="flex items-start justify-between p-5 pb-3 flex-shrink-0">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Submit Maintenance Request</h2>
            <p className="text-sm text-gray-500">Describe the issue and we&apos;ll get it fixed as soon as possible</p>
            {tenantFlatInfo && (
              <p className="text-xs text-blue-600 mt-1">
                Property: {tenantFlatInfo.apartment_name} - Flat {tenantFlatInfo.flat_number}
              </p>
            )}
          </div>
          <button
            onClick={closeModal}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
            disabled={isLoading}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body - Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5">
          <form id="maintenance-form" onSubmit={handleSubmit} className="space-y-4 pb-4">
            {/* Request Title */}
            <div>
              <label htmlFor="title" className="block text-sm font-semibold text-gray-800 mb-2">
                Request Title *
              </label>
              <input
                type="text"
                id="title"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                placeholder="Brief description of the issue"
                className="w-full px-3 py-2 rounded-lg text-gray-900 placeholder-gray-400 outline-none transition-all"
                style={{ backgroundColor: '#ECEBEB', border: 'none' }}
                required
                disabled={isLoading}
              />
            </div>

            {/* Priority */}
            <div className="relative">
              <label htmlFor="priority" className="block text-sm font-semibold text-gray-800 mb-2">
                Priority *
              </label>
              <div
                onClick={() => !isLoading && setIsPriorityOpen(!isPriorityOpen)}
                className="w-full px-3 py-2 rounded-lg text-gray-900 outline-none transition-all cursor-pointer flex items-center justify-between"
                style={{ backgroundColor: '#ECEBEB', border: 'none' }}
              >
                <span className={formData.priority ? 'text-gray-900' : 'text-gray-400'}>
                  {formData.priority ? getPriorityDisplay(formData.priority) : 'Select Priority'}
                </span>
                <ChevronUp className={`h-4 w-4 text-gray-400 transition-transform ${isPriorityOpen ? 'rotate-180' : ''}`} />
              </div>
              
              {isPriorityOpen && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg">
                  {priorityOptions.map((option) => (
                    <div
                      key={option}
                      onClick={() => handlePrioritySelect(option)}
                      className="px-3 py-2 hover:bg-gray-50 cursor-pointer text-gray-900 first:rounded-t-lg last:rounded-b-lg"
                    >
                      {getPriorityDisplay(option)}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Description */}
            <div>
              <label htmlFor="description" className="block text-sm font-semibold text-gray-800 mb-2">
                Description *
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                rows={3}
                placeholder="Please provide detailed information about the issue..."
                className="w-full px-3 py-2 rounded-lg text-gray-900 placeholder-gray-400 outline-none transition-all resize-none"
                style={{ backgroundColor: '#ECEBEB', border: 'none' }}
                required
                disabled={isLoading}
              />
            </div>

            {/* Upload Images */}
            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-2">
                Upload Images (Optional)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="relative">
                    {formData.images[index] ? (
                      <div className="w-full h-16 border-2 border-dashed border-gray-300 rounded-lg relative overflow-hidden" style={{ backgroundColor: '#ECEBEB' }}>
                        <img
                          src={URL.createObjectURL(formData.images[index])}
                          alt={`Preview ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center text-xs hover:bg-red-600"
                          disabled={isLoading}
                        >
                          ×
                        </button>
                      </div>
                    ) : (
                      <label className="w-full h-16 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center cursor-pointer hover:border-gray-400 transition-all" style={{ backgroundColor: '#ECEBEB' }}>
                        <div className="text-center">
                          <ImageIcon className="h-4 w-4 text-gray-400 mx-auto mb-1" />
                          <p className="text-xs text-gray-500">Upload</p>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="hidden"
                          disabled={isLoading}
                        />
                      </label>
                    )}
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-1">Upload up to 3 images (JPG, PNG, Max 5MB each)</p>
            </div>
          </form>
        </div>

        {/* Submit Button - Fixed Footer */}
        <div className="p-5 pt-3 flex-shrink-0 border-t border-gray-100">
          <button
            type="submit"
            form="maintenance-form"
            className="w-full py-3 text-white font-semibold rounded-lg transition-all flex items-center justify-center space-x-2"
            style={{ backgroundColor: '#1F5DE3' }}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Submitting...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                <span>Submit Request</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MaintenanceRequestModal;
