'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import { useAppDispatch, useAppSelector, RootState } from '@/lib/store';
import { signupUser, clearError } from '@/lib/slices/userSlice';

interface TenantFormData {
  full_name: string;
  email: string;
  phone_number: string;
  password: string;
  confirm_password: string;
  id_proof_name: string;
  id_proof_file: File | null;
  secondary_contact_name: string;
  secondary_contact_number: string;
  secondary_contact_email: string;
  secondary_contact_id_proof_name: string;
  secondary_contact_id_proof_file: File | null;
  accept_terms: boolean;
}

export default function TenantSignup() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isLoading, error } = useAppSelector((state: RootState) => state.user);
  
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<TenantFormData>({
    full_name: '',
    email: '',
    phone_number: '',
    password: '',
    confirm_password: '',
    id_proof_name: '',
    id_proof_file: null,
    secondary_contact_name: '',
    secondary_contact_number: '',
    secondary_contact_email: '',
    secondary_contact_id_proof_name: '',
    secondary_contact_id_proof_file: null,
    accept_terms: false
  });

  // Handle errors with toast
  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearError());
    }
  }, [error, dispatch]);

  const updateFormData = (field: keyof TenantFormData, value: string | File | boolean | null) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Handler for phone number fields - only allows digits and limits to 10 digits
  const handlePhoneNumberChange = (field: 'phone_number' | 'secondary_contact_number', value: string) => {
    // Remove all non-digit characters
    const digitsOnly = value.replace(/\D/g, '');
    // Limit to 10 digits
    const limitedDigits = digitsOnly.slice(0, 10);
    updateFormData(field, limitedDigits);
  };

  const handleFileChange = (field: 'id_proof_file' | 'secondary_contact_id_proof_file', file: File | null) => {
    updateFormData(field, file);
  };

  const validateStep = (step: number): { isValid: boolean; message?: string } => {
    switch (step) {
      case 1:
        if (!formData.full_name || !formData.email || !formData.phone_number || 
            !formData.password || !formData.confirm_password) {
          return { isValid: false, message: 'Please fill in all required fields' };
        }
        if (formData.phone_number.length !== 10) {
          return { isValid: false, message: 'Phone number must be exactly 10 digits' };
        }
        if (formData.password !== formData.confirm_password) {
          return { isValid: false, message: 'Passwords do not match' };
        }
        if (formData.password.length < 6) {
          return { isValid: false, message: 'Password must be at least 6 characters long' };
        }
        return { isValid: true };
      case 2:
        if (!formData.id_proof_name || !formData.id_proof_file) {
          return { isValid: false, message: 'Please provide ID proof name and upload document' };
        }
        return { isValid: true };
      case 3:
        if (!formData.secondary_contact_name || !formData.secondary_contact_number || 
            !formData.secondary_contact_email || !formData.secondary_contact_id_proof_name || 
            !formData.secondary_contact_id_proof_file) {
          return { isValid: false, message: 'Please fill in all secondary contact details' };
        }
        if (formData.secondary_contact_number.length !== 10) {
          return { isValid: false, message: 'Secondary contact phone number must be exactly 10 digits' };
        }
        return { isValid: true };
      case 4:
        if (!formData.accept_terms) {
          return { isValid: false, message: 'Please accept the terms and conditions' };
        }
        return { isValid: true };
      default:
        return { isValid: false, message: 'Invalid step' };
    }
  };

  const handleSubmit = async () => {
    const validation = validateStep(4);
    if (!validation.isValid) {
      toast.error(validation.message!);
      return;
    }

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('email', formData.email);
      formDataToSend.append('password', formData.password);
      formDataToSend.append('full_name', formData.full_name);
      formDataToSend.append('phone_number', formData.phone_number);
      formDataToSend.append('whatsapp_number', formData.phone_number);
      formDataToSend.append('user_type', 'tenant');
      formDataToSend.append('id_proof_name', formData.id_proof_name);
      formDataToSend.append('id_proof_file', formData.id_proof_file!);
      formDataToSend.append('secondary_contact_name', formData.secondary_contact_name);
      formDataToSend.append('secondary_contact_number', formData.secondary_contact_number);
      formDataToSend.append('secondary_contact_email', formData.secondary_contact_email);
      formDataToSend.append('secondary_contact_id_proof_name', formData.secondary_contact_id_proof_name);
      formDataToSend.append('secondary_contact_id_proof_file', formData.secondary_contact_id_proof_file!);

      const result = await dispatch(signupUser(formDataToSend)).unwrap();
      
      if (result) {
        toast.success('Account created successfully! Redirecting to login...');
        // Redirect to login page after successful signup
        router.push('/login');
      }
    } catch (error: unknown) {
      // Error is already handled by Redux and displayed via toast
      console.error('Signup error:', error);
    }
  };

  const nextStep = () => {
    const validation = validateStep(currentStep);
    if (validation.isValid) {
      setCurrentStep(prev => Math.min(prev + 1, 4));
      toast.success(`Moving to step ${currentStep + 1}`);
    } else {
      toast.error(validation.message!);
    }
  };

  const prevStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-white flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center text-green-600 hover:text-green-700 mb-4">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Home
          </Link>
          <h1 className="text-3xl font-bold text-green-600 mb-2">Tenant Registration</h1>
          <p className="text-gray-600">Step {currentStep} of 4</p>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
            <div 
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(currentStep / 4) * 100}%` }}
            ></div>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold mb-1 ${
                currentStep >= 1 ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-500'
              }`}>
                1
              </div>
              <span className={`text-sm font-medium ${
                currentStep >= 1 ? 'text-green-600' : 'text-gray-500'
              }`}>Basic</span>
            </div>
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold mb-1 ${
                currentStep >= 2 ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-500'
              }`}>
                2
              </div>
              <span className={`text-sm font-medium ${
                currentStep >= 2 ? 'text-green-600' : 'text-gray-500'
              }`}>Documents</span>
            </div>
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold mb-1 ${
                currentStep >= 3 ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-500'
              }`}>
                3
              </div>
              <span className={`text-sm font-medium ${
                currentStep >= 3 ? 'text-green-600' : 'text-gray-500'
              }`}>Personal</span>
            </div>
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold mb-1 ${
                currentStep >= 4 ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-500'
              }`}>
                4
              </div>
              <span className={`text-sm font-medium ${
                currentStep >= 4 ? 'text-green-600' : 'text-gray-500'
              }`}>Terms</span>
            </div>
          </div>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {/* Step Title */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-green-600 mb-2">
              {currentStep === 1 ? 'Basic Information' : 
               currentStep === 2 ? 'Document Upload' : 
               currentStep === 3 ? 'Secondary Contact' : 'Confirm & Terms'}
            </h2>
            <p className="text-gray-500">
              {currentStep === 1 && "Let's start with your basic details"}
              {currentStep === 2 && "Please upload your ID proof documents"}
              {currentStep === 3 && "Add your secondary contact information"}
              {currentStep === 4 && "Review your details and accept terms"}
            </p>
          </div>

          {/* Step Content */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Enter your full name"
                    value={formData.full_name}
                    onChange={(e) => updateFormData('full_name', e.target.value)}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <input
                    type="email"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={(e) => updateFormData('email', e.target.value)}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    placeholder="Enter 10-digit phone number"
                    value={formData.phone_number}
                    onChange={(e) => handlePhoneNumberChange('phone_number', e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    maxLength={10}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    type="password"
                    placeholder="Create a password"
                    value={formData.password}
                    onChange={(e) => updateFormData('password', e.target.value)}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Confirm Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    type="password"
                    placeholder="Confirm your password"
                    value={formData.confirm_password}
                    onChange={(e) => updateFormData('confirm_password', e.target.value)}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">ID Proof Name</label>
                <input
                  type="text"
                  placeholder="e.g., Aadhar Card, PAN Card, Passport"
                  value={formData.id_proof_name}
                  onChange={(e) => updateFormData('id_proof_name', e.target.value)}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ID Proof Document <span className="text-red-500">*</span>
                </label>
                <div className="border-2 border-dashed border-green-300 rounded-lg p-6 text-center hover:border-green-400 transition-colors">
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    onChange={(e) => handleFileChange('id_proof_file', e.target.files?.[0] || null)}
                    className="hidden"
                    id="id_proof_file"
                  />
                  <label htmlFor="id_proof_file" className="cursor-pointer">
                    <svg className="mx-auto h-12 w-12 text-green-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p className="text-sm text-gray-600">
                      {formData.id_proof_file ? formData.id_proof_file.name : "Drop your file here or click to browse"}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">PDF, JPG, PNG up to 10MB</p>
                  </label>
                </div>
              </div>
            </div>
          )}

          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Secondary Contact Name</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="Enter secondary contact name"
                    value={formData.secondary_contact_name}
                    onChange={(e) => updateFormData('secondary_contact_name', e.target.value)}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Secondary Contact Phone</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    placeholder="Enter 10-digit phone number"
                    value={formData.secondary_contact_number}
                    onChange={(e) => handlePhoneNumberChange('secondary_contact_number', e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    maxLength={10}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Secondary Contact Email</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <input
                    type="email"
                    placeholder="Enter secondary contact email"
                    value={formData.secondary_contact_email}
                    onChange={(e) => updateFormData('secondary_contact_email', e.target.value)}
                    className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Secondary Contact ID Proof Name</label>
                <input
                  type="text"
                  placeholder="e.g., Aadhar Card, PAN Card, Passport"
                  value={formData.secondary_contact_id_proof_name}
                  onChange={(e) => updateFormData('secondary_contact_id_proof_name', e.target.value)}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 text-gray-900 placeholder-gray-400"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Secondary Contact ID Proof Document <span className="text-red-500">*</span>
                </label>
                <div className="border-2 border-dashed border-green-300 rounded-lg p-6 text-center hover:border-green-400 transition-colors">
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    onChange={(e) => handleFileChange('secondary_contact_id_proof_file', e.target.files?.[0] || null)}
                    className="hidden"
                    id="secondary_contact_id_proof_file"
                  />
                  <label htmlFor="secondary_contact_id_proof_file" className="cursor-pointer">
                    <svg className="mx-auto h-12 w-12 text-green-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <p className="text-sm text-gray-600">
                      {formData.secondary_contact_id_proof_file ? formData.secondary_contact_id_proof_file.name : "Drop your file here or click to browse"}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">PDF, JPG, PNG up to 10MB</p>
                  </label>
                </div>
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div className="space-y-6">
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Registration Summary</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="font-medium text-gray-700">Full Name:</p>
                    <p className="text-gray-600">{formData.full_name}</p>
                  </div>
                  <div>
                    <p className="font-medium text-gray-700">Email:</p>
                    <p className="text-gray-600">{formData.email}</p>
                  </div>
                  <div>
                    <p className="font-medium text-gray-700">Phone:</p>
                    <p className="text-gray-600">{formData.phone_number}</p>
                  </div>
                  <div>
                    <p className="font-medium text-gray-700">ID Proof:</p>
                    <p className="text-gray-600">{formData.id_proof_name}</p>
                  </div>
                  <div>
                    <p className="font-medium text-gray-700">Secondary Contact:</p>
                    <p className="text-gray-600">{formData.secondary_contact_name}</p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-6 max-h-40 overflow-y-auto">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Terms & Conditions</h3>
                <div className="text-sm text-gray-600 space-y-2">
                  <p><strong>1. Acceptance of Terms:</strong> By creating an account on RentEase, you agree to be bound by these Terms of Service.</p>
                  <p><strong>2. User Responsibilities:</strong> As a tenant, you agree to provide accurate information and comply with all applicable housing laws.</p>
                  <p><strong>3. Verification Process:</strong> All users must complete identity verification. We reserve the right to request additional documentation.</p>
                  <p><strong>4. Privacy Policy:</strong> Your personal information will be handled according to our Privacy Policy.</p>
                </div>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="accept_terms"
                  checked={formData.accept_terms}
                  onChange={(e) => updateFormData('accept_terms', e.target.checked)}
                  className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                />
                <label htmlFor="accept_terms" className="ml-2 text-sm text-gray-700">
                  I have read and agree to the{' '}
                  <span className="text-green-600 hover:text-green-700 cursor-pointer">Terms & Conditions</span>
                  {' '}and{' '}
                  <span className="text-green-600 hover:text-green-700 cursor-pointer">Privacy Policy</span>
                </label>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-8">
            <button
              onClick={prevStep}
              disabled={currentStep === 1}
              className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Previous
            </button>

            {currentStep < 4 ? (
              <button
                onClick={nextStep}
                className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center"
              >
                Next
                <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={isLoading}
                className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Processing...
                  </>
                ) : (
                  <>
                    Complete Registration
                    <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Login Link */}
        <div className="text-center mt-6">
          <p className="text-gray-600">
            Already have an account?{' '}
            <Link href="/login" className="text-green-600 hover:text-green-700 font-medium">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
