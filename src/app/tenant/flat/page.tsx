/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useImageModal } from '@/hooks/useImageModal';
import { MapPin, Home, FileText, Clock, CreditCard, Building2, Download, Upload, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import TenantDashboardLayout from '@/components/dashboard/TenantDashboardLayout';
import ImageModal from '@/components/modals/ImageModal';

interface Flat {
  id: string;
  number: string;
  bhk: number;
  status: string;
  floor: number;
  rent_amount: number;
  furniture: string[];
  flat_type: string;
  media_urls: string[];
  apartment: {
    id: string;
    name: string;
    full_address: string;
    amenities: Record<string, boolean>;
    main_image_url: string;
    additional_images: string[];
  } | null;
}

interface SignedDocument {
  id: string;
  name: string;
  document_url: string;
  verification_status: 'pending' | 'approved' | 'rejected' | null;
  verified_by: string | null;
  verified_at: string | null;
  uploaded_at: string;
}

interface Contract {
  id: string;
  contract_start_date: string;
  contract_end_date: string;
  rent_amount: number;
  advance_received: number;
  security_deposit: number;
  rent_increment_percentage: number;
  last_rent_increment_date: string;
  status: string;
  created_at: string;
  signed_contract_document_id?: string | null;
  signed_document?: SignedDocument | null;
}

interface FlatRequest {
  flat_id: string;
  flat_number: string;
  request_status: string;
  request_date: string;
  apartment: {
    id: string;
    name: string;
    full_address: string;
  } | null;
}

export default function MyFlatPage() {
  const { user } = useAuth();
  const imageModal = useImageModal();
  const [loading, setLoading] = useState(true);
  const [flat, setFlat] = useState<Flat | null>(null);
  const [contract, setContract] = useState<Contract | null>(null);
  const [flatRequest, setFlatRequest] = useState<FlatRequest | null>(null);
  const [availableFlats, setAvailableFlats] = useState<Flat[]>([]);
  const [showAvailableFlats, setShowAvailableFlats] = useState(false);
  const [requestingFlat, setRequestingFlat] = useState<string | null>(null);
  const [bankAccount, setBankAccount] = useState<{
    display_name: string;
    bank_name: string;
    account_holder_name: string;
    account_number: string;
    ifsc_code: string;
    upi_id: string | null;
  } | null>(null);
  const [loadingBankAccount, setLoadingBankAccount] = useState(false);
  const [uploadingContract, setUploadingContract] = useState(false);
  const [signedDocument, setSignedDocument] = useState<SignedDocument | null>(null);

  const fetchBankAccountDetails = React.useCallback(async () => {
    if (!user?.id) return;
    try {
      setLoadingBankAccount(true);
      const response = await fetch(`/api/tenant/flat/bank-account?user_id=${user.id}`);
      const data = await response.json();

      if (response.ok && data.bank_account) {
        setBankAccount(data.bank_account);
      } else {
        // Bank account not found is not an error, just no account configured
        console.log('Bank account not found for this flat');
      }
    } catch (error) {
      console.error('Error fetching bank account details:', error);
    } finally {
      setLoadingBankAccount(false);
    }
  }, [user?.id]);

  const fetchFlatData = React.useCallback(async () => {
    try {
      setLoading(true);
      
      // Fetch tenant's current flat
      const flatResponse = await fetch(`/api/tenant/flat?user_id=${user?.id}`);
      const flatData = await flatResponse.json();
      
      console.log('Flat API Response:', flatData);
      
      if (flatData.flat) {
        console.log('Flat data:', flatData.flat);
        console.log('Media URLs:', flatData.flat.media_urls);
        console.log('Apartment data:', flatData.flat.apartment);
        setFlat(flatData.flat);
        setContract(flatData.contract);
        // Set signed document if exists
        if (flatData.contract?.signed_document) {
          setSignedDocument(flatData.contract.signed_document);
        } else {
          setSignedDocument(null);
        }
        // Fetch bank account details
        fetchBankAccountDetails();
      } else {
        // If no flat assigned, check for pending requests
        const requestResponse = await fetch(`/api/flats/request?tenant_id=${user?.id}`);
        const requestData = await requestResponse.json();
        setFlatRequest(requestData.request);
      }
    } catch (error) {
      console.error('Error fetching flat data:', error);
      toast.error('Failed to fetch flat data');
    } finally {
      setLoading(false);
    }
  }, [user?.id, fetchBankAccountDetails]);

  useEffect(() => {
    if (user?.id) {
      fetchFlatData();
    }
  }, [user?.id, fetchFlatData]);

  const fetchAvailableFlats = async () => {
    try {
      const response = await fetch('/api/flats/available?page=1&limit=20');
      const data = await response.json();
      setAvailableFlats(data.flats || []);
    } catch (error) {
      console.error('Error fetching available flats:', error);
      toast.error('Failed to fetch available flats');
    }
  };

  const handleRequestFlat = async (flatId: string) => {
    try {
      setRequestingFlat(flatId);
      const response = await fetch('/api/flats/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tenant_id: user?.id,
          flat_id: flatId
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Flat request submitted successfully!');
        setShowAvailableFlats(false);
        fetchFlatData(); // Refresh to show the request status
      } else {
        toast.error(data.error || 'Failed to submit flat request');
      }
    } catch (error) {
      console.error('Error requesting flat:', error);
      toast.error('Failed to submit flat request');
    } finally {
      setRequestingFlat(null);
    }
  };

  const openImage = (images: string[], startIndex: number = 0, title: string = 'Flat Images') => {
    imageModal.openModal(images, startIndex, title);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Fetch signed document
  const fetchSignedDocument = React.useCallback(async () => {
    if (!contract?.id || !user?.id) return;
    
    try {
      const response = await fetch(
        `/api/contracts/${contract.id}?user_id=${user.id}&user_type=${user.user_type}`
      );
      const data = await response.json();
      
      if (response.ok && data.contract?.signed_document) {
        setSignedDocument(data.contract.signed_document);
      } else {
        setSignedDocument(null);
      }
    } catch (error) {
      console.error('Error fetching signed document:', error);
    }
  }, [contract?.id, user?.id, user?.user_type]);

  // Download PDF function
  const handleDownloadContractPDF = async () => {
    if (!contract?.id || !user) return;
    
    try {
      const response = await fetch(
        `/api/contracts/${contract.id}/generate-pdf?user_id=${user.id}&user_type=${user.user_type}`
      );
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Contract_${contract.id.substring(0, 8)}_${flat?.number || 'contract'}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        toast.success('Contract PDF downloaded successfully!');
      } else {
        const data = await response.json();
        toast.error(data.error || 'Failed to download contract PDF');
      }
    } catch (error) {
      console.error('Error downloading contract PDF:', error);
      toast.error('An error occurred while downloading the contract');
    }
  };

  // Upload signed contract function
  const handleUploadSignedContract = async (file: File) => {
    if (!user || !contract?.id) return;
    
    try {
      setUploadingContract(true);
      const formData = new FormData();
      formData.append('file', file);
      formData.append('user_id', user.id);
      formData.append('user_type', user.user_type);

      const response = await fetch(
        `/api/contracts/${contract.id}/upload-signed`,
        {
          method: 'POST',
          body: formData
        }
      );

      const data = await response.json();

      if (response.ok) {
        toast.success('Signed contract uploaded successfully!');
        fetchSignedDocument(); // Refresh
      } else {
        toast.error(data.error || 'Failed to upload signed contract');
      }
    } catch (error) {
      console.error('Error uploading signed contract:', error);
      toast.error('An error occurred while uploading the contract');
    } finally {
      setUploadingContract(false);
    }
  };

  return (
    <TenantDashboardLayout>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">My Flat</h1>
        <p className="mt-2 text-gray-600">Manage your flat details and contract information</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading flat details...</p>
          </div>
        </div>
      ) : (
        <>
          {flat ? (
          /* Current Flat Details */
          <div className="space-y-8">
            {/* Flat Overview */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900">Flat Details</h2>
                <div className="flex items-center space-x-2">
                  <Home className="w-5 h-5 text-blue-600" />
                  <span className="text-sm font-medium text-blue-600">Flat {flat.number}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Flat Information */}
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">BHK</h3>
                      <p className="text-lg font-semibold text-gray-900">{flat.bhk} BHK</p>
                    </div>
                    <div>
                      <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Floor</h3>
                      <p className="text-lg font-semibold text-gray-900">{flat.floor || 'N/A'}</p>
                    </div>
                    <div>
                      <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Type</h3>
                      <p className="text-lg font-semibold text-gray-900 capitalize">{flat.flat_type}</p>
                    </div>
                    <div>
                      <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Rent</h3>
                      <p className="text-lg font-semibold text-gray-900">{formatCurrency(flat.rent_amount)}</p>
                    </div>
                  </div>

                  {/* Apartment Details */}
                  <div className="border-t pt-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Apartment Details</h3>
                    <div className="space-y-3">
                      {flat.apartment ? (
                        <div className="flex items-start space-x-3">
                          <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                          <div>
                            <p className="font-medium text-gray-900">{flat.apartment.name}</p>
                            <p className="text-gray-600">{flat.apartment.full_address}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start space-x-3">
                          <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                          <div>
                            <p className="font-medium text-gray-900">Apartment details not available</p>
                            <p className="text-gray-600">Please contact your landlord for more information</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                 {/* Flat Images */}
                 <div className="space-y-4">
                   <h3 className="text-lg font-semibold text-gray-900">Flat Images</h3>
                   
                   {flat.media_urls && flat.media_urls.length > 0 ? (
                     <div className="grid grid-cols-2 gap-4">
                       {flat.media_urls.map((url, index) => (
                         <div key={index} className="border border-gray-300 rounded-lg p-2">
                           <img
                             src={url}
                             alt={`Flat ${flat.number} - Image ${index + 1}`}
                             style={{ width: '100%', height: '120px', objectFit: 'cover' }}
                             onClick={() => openImage(flat.media_urls, index, `Flat ${flat.number} Images`)}
                           />
                         </div>
                       ))}
                     </div>
                   ) : (
                     <div className="h-32 bg-gray-100 rounded-lg flex items-center justify-center">
                       <p className="text-gray-500">No images available</p>
                     </div>
                   )}
                 </div>
              </div>
            </div>

            {/* Contract Details */}
            {contract && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold text-gray-900">Contract Details</h2>
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-5 h-5 text-green-600" />
                      <span className="text-sm font-medium text-green-600 capitalize">{contract.status}</span>
                    </div>
                    {/* Download PDF Button */}
                    <button
                      onClick={handleDownloadContractPDF}
                      className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>

                {/* Signed Contract Upload Section */}
                <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Signed Contract Document</h3>
                  {signedDocument ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <FileText className="w-5 h-5 text-blue-600" />
                          <div>
                            <p className="text-sm font-medium text-gray-900">Contract Document Uploaded</p>
                            <div className="flex items-center space-x-2 mt-1">
                              {signedDocument.verification_status === 'approved' && (
                                <span className="flex items-center space-x-1 text-xs text-green-600">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Approved</span>
                                </span>
                              )}
                              {signedDocument.verification_status === 'rejected' && (
                                <span className="flex items-center space-x-1 text-xs text-red-600">
                                  <XCircle className="w-3 h-3" />
                                  <span>Rejected</span>
                                </span>
                              )}
                              {signedDocument.verification_status === 'pending' && (
                                <span className="flex items-center space-x-1 text-xs text-yellow-600">
                                  <Clock className="w-3 h-3" />
                                  <span>Pending Verification</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <a
                            href={signedDocument.document_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                          >
                            View
                          </a>
                          <label className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors cursor-pointer">
                            <Upload className="w-4 h-4 inline mr-1" />
                            Re-upload
                            <input
                              type="file"
                              accept=".pdf"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  handleUploadSignedContract(file);
                                }
                              }}
                              disabled={uploadingContract}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer w-fit">
                        <Upload className="w-4 h-4" />
                        <span>{uploadingContract ? 'Uploading...' : 'Upload Signed Contract'}</span>
                        <input
                          type="file"
                          accept=".pdf"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              handleUploadSignedContract(file);
                            }
                          }}
                          disabled={uploadingContract}
                        />
                      </label>
                      <p className="text-xs text-gray-500 mt-2">
                        Download the contract PDF, sign it, and upload the signed version here.
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Start Date</h3>
                    <p className="text-lg font-semibold text-gray-900">{formatDate(contract.contract_start_date)}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">End Date</h3>
                    <p className="text-lg font-semibold text-gray-900">{formatDate(contract.contract_end_date)}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Rent Amount</h3>
                    <p className="text-lg font-semibold text-gray-900">{formatCurrency(contract.rent_amount)}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Advance Received</h3>
                    <p className="text-lg font-semibold text-gray-900">{formatCurrency(contract.advance_received)}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Security Deposit</h3>
                    <p className="text-lg font-semibold text-gray-900">{formatCurrency(contract.security_deposit)}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Rent Increment</h3>
                    <p className="text-lg font-semibold text-gray-900">{contract.rent_increment_percentage}%</p>
                  </div>
                </div>
              </div>
            )}

            {/* Payment Bank Account Details */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900">Payment Bank Account</h2>
                <div className="flex items-center space-x-2">
                  <CreditCard className="w-5 h-5 text-blue-600" />
                  <span className="text-sm font-medium text-blue-600">Payment Details</span>
                </div>
              </div>

              {loadingBankAccount ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
              ) : bankAccount ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Display Name</h3>
                    <p className="text-lg font-semibold text-gray-900">{bankAccount.display_name}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Bank Name</h3>
                    <p className="text-lg font-semibold text-gray-900">{bankAccount.bank_name}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Account Holder Name</h3>
                    <p className="text-lg font-semibold text-gray-900">{bankAccount.account_holder_name}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">Account Number</h3>
                    <p className="text-lg font-semibold text-gray-900">{bankAccount.account_number}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">IFSC Code</h3>
                    <p className="text-lg font-semibold text-gray-900">{bankAccount.ifsc_code}</p>
                  </div>
                  {bankAccount.upi_id && (
                    <div>
                      <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-2">UPI ID</h3>
                      <p className="text-lg font-semibold text-gray-900">{bankAccount.upi_id}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Building2 className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600">Bank account details not configured for this flat</p>
                  <p className="text-sm text-gray-500 mt-2">Please contact your landlord</p>
                </div>
              )}
            </div>
          </div>
        ) : flatRequest ? (
          /* Pending Request Status */
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="text-center">
              <Clock className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">Flat Request Pending</h2>
              <p className="text-gray-600 mb-6">
                Your request for <strong>Flat {flatRequest.flat_number}</strong> in{' '}
                <strong>{flatRequest.apartment?.name || 'Unknown Apartment'}</strong> is currently under review.
              </p>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 max-w-md mx-auto">
                <div className="flex items-center justify-center space-x-2 mb-2">
                  <Clock className="w-5 h-5 text-yellow-600" />
                  <span className="font-medium text-yellow-800">Status: {flatRequest.request_status}</span>
                </div>
                <p className="text-sm text-yellow-700">
                  Requested on {formatDate(flatRequest.request_date)}
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* No Flat Assigned - Show Available Flats */
          <div className="space-y-8">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 text-center">
              <Home className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">No Flat Assigned</h2>
              <p className="text-gray-600 mb-6">
                 You don&apos;t have a flat assigned yet. Browse available flats and request one that suits your needs.
              </p>
              <button
                onClick={() => {
                  setShowAvailableFlats(!showAvailableFlats);
                  if (!showAvailableFlats) {
                    fetchAvailableFlats();
                  }
                }}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors duration-200"
              >
                {showAvailableFlats ? 'Hide Available Flats' : 'Browse Available Flats'}
              </button>
            </div>

            {/* Available Flats */}
            {showAvailableFlats && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-6">Available Flats</h2>
                
                {availableFlats.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {availableFlats.map((availableFlat) => (
                      <div key={availableFlat.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow duration-200">
                         {/* Flat Image */}
                         <div className="mb-4 h-48 relative overflow-hidden rounded-lg">
                           {availableFlat.media_urls && availableFlat.media_urls.length > 0 ? (
                             <>
                               <img
                                 src={availableFlat.media_urls[0]}
                                 alt={`Flat ${availableFlat.number}`}
                                 className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-200"
                                 onClick={() => openImage(availableFlat.media_urls, 0, `Flat ${availableFlat.number} Images`)}
                                 onError={(e) => {
                                   const target = e.target as HTMLImageElement;
                                   target.style.display = 'none';
                                   target.nextElementSibling?.classList.remove('hidden');
                                 }}
                               />
                               <div className="absolute inset-0 bg-gradient-to-br from-purple-100 to-blue-100 items-center justify-center">
                                 <Home className="w-16 h-16 text-purple-600" />
                               </div>
                             </>
                           ) : (
                             <div className="absolute inset-0 bg-gradient-to-br from-purple-100 to-blue-100 flex items-center justify-center">
                               <Home className="w-16 h-16 text-purple-600" />
                             </div>
                           )}
                         </div>

                        {/* Flat Details */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-gray-900">Flat {availableFlat.number}</h3>
                            <span className="text-sm font-medium text-green-600 bg-green-100 px-2 py-1 rounded-full">
                              {availableFlat.bhk} BHK
                            </span>
                          </div>
                          
                          <div className="flex items-center space-x-2 text-gray-600">
                            <MapPin className="w-4 h-4" />
                            <span className="text-sm">{availableFlat.apartment?.name || 'Unknown Apartment'}</span>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-gray-500">Floor {availableFlat.floor || 'N/A'}</span>
                            <span className="text-sm text-gray-500 capitalize">{availableFlat.flat_type}</span>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <span className="text-lg font-semibold text-gray-900">
                              {formatCurrency(availableFlat.rent_amount)}
                            </span>
                            <span className="text-sm text-gray-500">/month</span>
                          </div>
                          
                          <button
                            onClick={() => handleRequestFlat(availableFlat.id)}
                            disabled={requestingFlat === availableFlat.id}
                            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                          >
                            {requestingFlat === availableFlat.id ? 'Requesting...' : 'Request This Flat'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Home className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    <p>No available flats found</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
         </>
       )}

       {/* Image Modal */}
       <ImageModal
         isOpen={imageModal.isOpen}
         onClose={imageModal.closeModal}
         images={imageModal.images}
         currentIndex={imageModal.currentIndex}
         onPrevious={imageModal.goToPrevious}
         onNext={imageModal.goToNext}
         title={imageModal.title}
       />
     </TenantDashboardLayout>
   );
 }
