'use client';

import React, { useState } from 'react';
import { X, Cloud, FileIcon, Trash2, Upload } from 'lucide-react';

interface DocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (formData: FormData) => Promise<void>;
  isLoading: boolean;
}

const DocumentUploadModal: React.FC<DocumentUploadModalProps> = ({
  isOpen,
  onClose,
  onUpload,
  isLoading
}) => {
  const [formData, setFormData] = useState({
    documentName: '',
    documentType: '',
    files: [] as File[]
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setFormData(prev => ({
      ...prev,
      files: [...prev.files, ...files]
    }));
  };

  const removeFile = (index: number) => {
    setFormData(prev => ({
      ...prev,
      files: prev.files.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.files.length === 0) {
      alert('Please select at least one file to upload');
      return;
    }

    // Create FormData for each file
    for (const file of formData.files) {
      const uploadFormData = new FormData();
      uploadFormData.append('name', formData.documentName || file.name);
      uploadFormData.append('type', formData.documentType);
      uploadFormData.append('file', file);
      
      await onUpload(uploadFormData);
    }

    closeModal();
  };

  const closeModal = () => {
    setFormData({
      documentName: '',
      documentType: '',
      files: []
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50"></div>
      <div className="absolute inset-0 flex items-center justify-center p-3 sm:p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-hidden flex flex-col">
          {/* Modal Header */}
          <div className="p-4 sm:p-5 pb-3 flex-shrink-0">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-1">Upload New Document</h2>
                <p className="text-xs sm:text-sm text-gray-500">Upload your rental documents securely</p>
              </div>
              <button 
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1"
                disabled={isLoading}
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>

          {/* Modal Form - Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-5">
            <form id="upload-form" onSubmit={handleSubmit} className="space-y-3 sm:space-y-4 pb-4">
              {/* Document Name Field */}
              <div>
                <label className="block text-xs font-semibold text-gray-800 mb-2">Document Name</label>
                <input
                  type="text"
                  name="documentName"
                  value={formData.documentName}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white outline-none transition-all"
                  style={{ backgroundColor: '#ECEBEB', border: 'none' }}
                  placeholder="Document Name"
                  disabled={isLoading}
                />
              </div>

              {/* Document Type Field */}
              <div>
                <label className="block text-xs font-semibold text-gray-800 mb-2">Document Type</label>
                <select
                  name="documentType"
                  value={formData.documentType}
                  onChange={(e) => setFormData(prev => ({ ...prev, documentType: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white outline-none transition-all"
                  style={{ backgroundColor: '#ECEBEB', border: 'none' }}
                  disabled={isLoading}
                >
                  <option value="">Select Document Type</option>
                  <option value="id_proof">ID Proof</option>
                  <option value="payment_invoice">Payment Invoice</option>
                  <option value="lease_agreement">Lease Agreement</option>
                </select>
              </div>

              {/* File Upload Area */}
              <div>
                <div 
                  className="border-2 border-dashed border-gray-300 rounded-lg p-6 sm:p-8 text-center hover:border-gray-400 transition-colors cursor-pointer"
                  onClick={() => document.getElementById('file-input')?.click()}
                  style={{ backgroundColor: '#ECEBEB' }}
                >
                  <Cloud className="h-10 w-10 sm:h-12 sm:w-12 text-gray-400 mx-auto mb-3 sm:mb-4" />
                  <p className="text-sm sm:text-base text-gray-600 mb-2">Drag & drop files here or</p>
                  <button
                    type="button"
                    className="px-3 py-2 sm:px-4 sm:py-2 bg-blue-600 text-white text-sm sm:text-base rounded-lg hover:bg-blue-700 transition-colors"
                    disabled={isLoading}
                  >
                    Browse Files
                  </button>
                  <p className="text-xs text-gray-500 mt-2">Supported format PDF, JPG, PNG (Max 10MB)</p>
                </div>
                <input
                  id="file-input"
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={isLoading}
                />
              </div>

              {/* Uploaded Files List */}
              {formData.files.length > 0 && (
                <div className="space-y-2">
                  {formData.files.map((file, index) => (
                    <div key={index} className="flex items-center justify-between p-2 sm:p-3 rounded-lg bg-white">
                      <div className="flex items-center space-x-2 sm:space-x-3">
                        <FileIcon className="h-4 w-4 sm:h-5 sm:w-5 text-gray-500" />
                        <div>
                          <p className="text-xs sm:text-sm font-medium text-gray-900 truncate">{file.name}</p>
                          <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-1 sm:space-x-2">
                        <button
                          type="button"
                          onClick={() => removeFile(index)}
                          className="p-1 hover:bg-gray-100 rounded transition-colors"
                          disabled={isLoading}
                        >
                          <Trash2 className="h-3 w-3 sm:h-4 sm:w-4 text-red-500" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>

          {/* Upload Button - Fixed Footer */}
          <div className="p-4 sm:p-5 pt-3 flex-shrink-0 border-t border-gray-100">
            <div className="flex items-center justify-center space-x-2 sm:space-x-3">
              <button
                type="submit"
                form="upload-form"
                className="px-3 py-2 sm:px-4 sm:py-2 text-white rounded-lg font-medium text-sm sm:text-base transition-colors flex items-center space-x-2"
                style={{ backgroundColor: '#1F5DE3' }}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    <span>Upload</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={closeModal}
                className="px-3 py-2 sm:px-4 sm:py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm sm:text-base"
                disabled={isLoading}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DocumentUploadModal;
