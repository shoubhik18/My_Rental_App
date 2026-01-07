'use client';

import React, { useState, useEffect } from 'react';
import { X, Calendar, DollarSign, Percent, Save, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface ContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenant: {
    id: string;
    full_name: string;
    current_flat?: {
      id: string;
      number: string;
      rent_amount: number;
    };
  };
  contract?: {
    id: string;
    contract_start_date: string;
    contract_end_date: string;
    rent_amount: number;
    advance_received: number;
    security_deposit: number;
    rent_increment_percentage: number;
    last_rent_increment_date?: string;
  };
  user: {
    id: string;
    user_type: string;
  };
  onSuccess: () => void;
}

interface FormData {
  contract_start_date: string;
  contract_end_date: string;
  rent_amount: number;
  advance_received: number;
  security_deposit: number;
  rent_increment_percentage: number;
  last_rent_increment_date: string;
}

interface FormErrors {
  contract_start_date?: string;
  contract_end_date?: string;
  rent_amount?: string;
  advance_received?: string;
  security_deposit?: string;
  rent_increment_percentage?: string;
}

const ContractModal: React.FC<ContractModalProps> = ({
  isOpen,
  onClose,
  tenant,
  contract,
  user,
  onSuccess
}) => {
  const [formData, setFormData] = useState<FormData>({
    contract_start_date: '',
    contract_end_date: '',
    rent_amount: 0,
    advance_received: 0,
    security_deposit: 0,
    rent_increment_percentage: 0,
    last_rent_increment_date: ''
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isLoading, setIsLoading] = useState(false);

  // Initialize form data when modal opens
  useEffect(() => {
    if (isOpen) {
      console.log('ContractModal opened with data:', { contract, tenant });
      
      if (contract) {
        // Update existing contract
        console.log('Setting form data for update:', {
          contract_start_date: contract.contract_start_date,
          contract_end_date: contract.contract_end_date,
          rent_amount: contract.rent_amount,
          advance_received: contract.advance_received,
          security_deposit: contract.security_deposit,
          rent_increment_percentage: contract.rent_increment_percentage,
          last_rent_increment_date: contract.last_rent_increment_date || ''
        });
        
        setFormData({
          contract_start_date: contract.contract_start_date,
          contract_end_date: contract.contract_end_date,
          rent_amount: contract.rent_amount,
          advance_received: contract.advance_received,
          security_deposit: contract.security_deposit,
          rent_increment_percentage: contract.rent_increment_percentage,
          last_rent_increment_date: contract.last_rent_increment_date || ''
        });
      } else {
        // Create new contract
        const today = new Date().toISOString().split('T')[0];
        const oneYearFromNow = new Date();
        oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
        const futureDate = oneYearFromNow.toISOString().split('T')[0];
        
        console.log('Setting form data for create:', {
          contract_start_date: today,
          contract_end_date: futureDate,
          rent_amount: tenant.current_flat?.rent_amount || 0,
          advance_received: 0,
          security_deposit: 0,
          rent_increment_percentage: 0,
          last_rent_increment_date: today
        });
        
        setFormData({
          contract_start_date: today,
          contract_end_date: futureDate,
          rent_amount: tenant.current_flat?.rent_amount || 0,
          advance_received: 0,
          security_deposit: 0,
          rent_increment_percentage: 0,
          last_rent_increment_date: today
        });
      }
      setErrors({});
    }
  }, [isOpen, contract, tenant.current_flat?.rent_amount, tenant]);

  // Auto-calculate last increment date when rent increment percentage changes
  useEffect(() => {
    if (formData.rent_increment_percentage > 0 && !contract) {
      setFormData(prev => ({
        ...prev,
        last_rent_increment_date: new Date().toISOString().split('T')[0]
      }));
    }
  }, [formData.rent_increment_percentage, contract]);

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.contract_start_date) {
      newErrors.contract_start_date = 'Start date is required';
    }

    if (!formData.contract_end_date) {
      newErrors.contract_end_date = 'End date is required';
    }

    if (formData.contract_start_date && formData.contract_end_date) {
      const startDate = new Date(formData.contract_start_date);
      const endDate = new Date(formData.contract_end_date);
      
      if (startDate >= endDate) {
        newErrors.contract_end_date = 'End date must be after start date';
      }
    }

    if (formData.rent_amount <= 0) {
      newErrors.rent_amount = 'Rent amount must be greater than 0';
    }

    if (formData.advance_received < 0) {
      newErrors.advance_received = 'Advance received cannot be negative';
    }

    if (formData.security_deposit < 0) {
      newErrors.security_deposit = 'Security deposit cannot be negative';
    }

    if (formData.rent_increment_percentage < 0) {
      newErrors.rent_increment_percentage = 'Rent increment percentage cannot be negative';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field: keyof FormData, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    // Clear error when user starts typing
    if (errors[field as keyof FormErrors]) {
      setErrors(prev => ({
        ...prev,
        [field]: undefined
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      toast.error('Please fix the errors before submitting');
      return;
    }

    setIsLoading(true);

    try {
      const url = contract 
        ? `/api/contracts/${contract.id}` 
        : `/api/tenants/${tenant.id}/contract`;

      const method = contract ? 'PUT' : 'POST';

      const requestBody = contract ? {
        contract_start_date: formData.contract_start_date,
        contract_end_date: formData.contract_end_date,
        rent_amount: formData.rent_amount,
        advance_received: formData.advance_received,
        security_deposit: formData.security_deposit,
        rent_increment_percentage: formData.rent_increment_percentage,
        last_rent_increment_date: formData.last_rent_increment_date,
        user_id: user.id,
        user_type: user.user_type
      } : {
        flat_id: tenant.current_flat?.id,
        contract_start_date: formData.contract_start_date,
        contract_end_date: formData.contract_end_date,
        rent_amount: formData.rent_amount,
        advance_received: formData.advance_received,
        security_deposit: formData.security_deposit,
        rent_increment_percentage: formData.rent_increment_percentage,
        last_rent_increment_date: formData.last_rent_increment_date,
        user_id: user.id,
        user_type: user.user_type
      };

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      const data = await response.json();

      if (response.ok) {
        toast.success(contract ? 'Contract updated successfully!' : 'Contract created successfully!');
        onSuccess();
        onClose();
      } else {
        toast.error(data.error || `Failed to ${contract ? 'update' : 'create'} contract`);
      }
    } catch (error) {
      console.error('Error saving contract:', error);
      toast.error('An error occurred while saving contract');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {contract ? 'Update Contract' : 'Create Contract'}
            </h2>
            <p className="text-gray-600 mt-1">
              {contract ? 'Update contract details for' : 'Create new contract for'} {tenant.full_name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-6 h-6 text-gray-500" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Contract Dates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
               <label className="block text-sm font-semibold text-gray-800 mb-2">
                 <Calendar className="w-4 h-4 inline mr-2 text-gray-600" />
                 Contract Start Date
               </label>
               <input
                 type="date"
                 value={formData.contract_start_date}
                 onChange={(e) => handleInputChange('contract_start_date', e.target.value)}
                 className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white ${
                   errors.contract_start_date ? 'border-red-500' : 'border-gray-300'
                 }`}
               />
              {errors.contract_start_date && (
                <p className="text-red-500 text-sm mt-1 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {errors.contract_start_date}
                </p>
              )}
            </div>

            <div>
               <label className="block text-sm font-semibold text-gray-800 mb-2">
                 <Calendar className="w-4 h-4 inline mr-2 text-gray-600" />
                 Contract End Date
               </label>
               <input
                 type="date"
                 value={formData.contract_end_date}
                 onChange={(e) => handleInputChange('contract_end_date', e.target.value)}
                 className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white ${
                   errors.contract_end_date ? 'border-red-500' : 'border-gray-300'
                 }`}
               />
              {errors.contract_end_date && (
                <p className="text-red-500 text-sm mt-1 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {errors.contract_end_date}
                </p>
              )}
            </div>
          </div>

          {/* Financial Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
               <label className="block text-sm font-semibold text-gray-800 mb-2">
                 <DollarSign className="w-4 h-4 inline mr-2 text-gray-600" />
                 Rent Amount (₹)
               </label>
               <input
                 type="number"
                 min="0"
                 step="100"
                 value={formData.rent_amount}
                 onChange={(e) => handleInputChange('rent_amount', parseFloat(e.target.value) || 0)}
                 className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white ${
                   errors.rent_amount ? 'border-red-500' : 'border-gray-300'
                 }`}
                 placeholder="Enter rent amount"
               />
              {errors.rent_amount && (
                <p className="text-red-500 text-sm mt-1 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {errors.rent_amount}
                </p>
              )}
            </div>

            <div>
               <label className="block text-sm font-semibold text-gray-800 mb-2">
                 <DollarSign className="w-4 h-4 inline mr-2 text-gray-600" />
                 Advance Received (₹)
               </label>
               <input
                 type="number"
                 min="0"
                 step="100"
                 value={formData.advance_received}
                 onChange={(e) => handleInputChange('advance_received', parseFloat(e.target.value) || 0)}
                 className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white ${
                   errors.advance_received ? 'border-red-500' : 'border-gray-300'
                 }`}
                 placeholder="Enter advance amount"
               />
              {errors.advance_received && (
                <p className="text-red-500 text-sm mt-1 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {errors.advance_received}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
               <label className="block text-sm font-semibold text-gray-800 mb-2">
                 <DollarSign className="w-4 h-4 inline mr-2 text-gray-600" />
                 Security Deposit (₹)
               </label>
               <input
                 type="number"
                 min="0"
                 step="100"
                 value={formData.security_deposit}
                 onChange={(e) => handleInputChange('security_deposit', parseFloat(e.target.value) || 0)}
                 className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white ${
                   errors.security_deposit ? 'border-red-500' : 'border-gray-300'
                 }`}
                 placeholder="Enter security deposit"
               />
              {errors.security_deposit && (
                <p className="text-red-500 text-sm mt-1 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {errors.security_deposit}
                </p>
              )}
            </div>

            <div>
               <label className="block text-sm font-semibold text-gray-800 mb-2">
                 <Percent className="w-4 h-4 inline mr-2 text-gray-600" />
                 Rent Increment Percentage (%)
               </label>
               <input
                 type="number"
                 min="0"
                 max="100"
                 step="0.1"
                 value={formData.rent_increment_percentage}
                 onChange={(e) => handleInputChange('rent_increment_percentage', parseFloat(e.target.value) || 0)}
                 className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white ${
                   errors.rent_increment_percentage ? 'border-red-500' : 'border-gray-300'
                 }`}
                 placeholder="Enter increment percentage"
               />
              {errors.rent_increment_percentage && (
                <p className="text-red-500 text-sm mt-1 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {errors.rent_increment_percentage}
                </p>
              )}
            </div>
          </div>

          {/* Last Increment Date */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-2">
              <Calendar className="w-4 h-4 inline mr-2 text-gray-600" />
              Last Rent Increment Date
            </label>
             <input
               type="date"
               value={formData.last_rent_increment_date}
               onChange={(e) => handleInputChange('last_rent_increment_date', e.target.value)}
               className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
             />
            <p className="text-gray-500 text-sm mt-1">
              This date is automatically set when rent increment percentage is updated
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-4 pt-6 border-t border-gray-200">
             <button
               type="button"
               onClick={onClose}
               className="px-6 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer font-medium"
               disabled={isLoading}
             >
               Cancel
             </button>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{contract ? 'Update Contract' : 'Create Contract'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ContractModal;
