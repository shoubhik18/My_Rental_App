'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import ContractModal from '@/components/modals/ContractModal';
import PDFPreviewModal from '@/components/modals/PDFPreviewModal';
import { 
  ArrowLeft, 
  Phone, 
  Mail, 
  Calendar,
  DollarSign,
  Eye,
  FileText,
  MessageCircle,
  Download,
  CheckCircle2,
  XCircle,
  Clock
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Tenant {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  whatsapp_number?: string;
  status: 'active' | 'inactive';
  profile_picture_url?: string;
  current_flat?: {
    id: string;
    number: string;
    rent_amount: number;
    apartment: {
      id: string;
      name: string;
      full_address: string;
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
    status: 'active' | 'expired' | 'terminated';
    signed_contract_document_id?: string | null;
    signed_document?: {
      id: string;
      name: string;
      document_url: string;
      verification_status: 'pending' | 'approved' | 'rejected' | null;
      verified_by: string | null;
      verified_at: string | null;
      uploaded_at: string;
    } | null;
  };
  documents?: {
    id: string;
    name: string;
    type: string;
    document_url: string;
  }[];
  secondary_contact?: {
    name: string;
    phone: string;
    email: string;
  };
  secondary_contact_documents?: {
    id: string;
    name: string;
    type: string;
    document_url: string;
  }[];
}

const TenantDetail = () => {
  const router = useRouter();
  const params = useParams();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [verifyingDocument, setVerifyingDocument] = useState(false);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [previewDocumentUrl, setPreviewDocumentUrl] = useState<string>('');

  const fetchTenantDetails = useCallback(async () => {
    if (!user || !params.tenantId) return;
    
    try {
      setLoading(true);
      const response = await fetch(`/api/tenants/${params.tenantId}?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();
      
      if (response.ok) {
        setTenant(data.tenant);
      } else {
        toast.error(data.error || 'Failed to fetch tenant details');
        router.push('/landlord/tenants');
      }
    } catch (error) {
      console.error('Error fetching tenant details:', error);
      toast.error('An error occurred while fetching tenant details');
      router.push('/landlord/tenants');
    } finally {
      setLoading(false);
    }
  }, [user, params.tenantId, router]);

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

    if (isAuthenticated && user && params.tenantId) {
      fetchTenantDetails();
    }
  }, [isAuthenticated, user, isLoading, router, params.tenantId, fetchTenantDetails]);

  // Debug: Log tenant data when it changes
  useEffect(() => {
    if (tenant) {
      console.log('Tenant data:', tenant);
      console.log('Tenant documents:', tenant.documents);
      console.log('Secondary contact documents:', tenant.secondary_contact_documents);
    }
  }, [tenant]);

  const handleOpenContractModal = () => {
    setIsContractModalOpen(true);
  };

  const handleCloseContractModal = () => {
    setIsContractModalOpen(false);
  };

  const handleContractSuccess = () => {
    // Refresh tenant data after successful contract operation
    fetchTenantDetails();
  };


  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const openDocument = (documentUrl: string) => {
    console.log('Opening document:', documentUrl);
    
    // Check if the URL is a valid Supabase Storage URL
    if (documentUrl && documentUrl.startsWith('http')) {
      window.open(documentUrl, '_blank', 'noopener,noreferrer');
    } else if (documentUrl) {
      // If it's a relative path, try to construct the full Supabase URL
      const fullUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${documentUrl}`;
      console.log('Constructed URL:', fullUrl);
      window.open(fullUrl, '_blank', 'noopener,noreferrer');
    } else {
      toast.error('Document URL is not available');
    }
  };

  // Download contract PDF
  const handleDownloadContractPDF = async () => {
    if (!tenant?.contract?.id || !user) return;
    
    try {
      const response = await fetch(
        `/api/contracts/${tenant.contract.id}/generate-pdf?user_id=${user.id}&user_type=${user.user_type}`
      );
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Contract_${tenant.contract.id.substring(0, 8)}_${tenant.current_flat?.number || 'contract'}.pdf`;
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

  // Preview signed document
  const handlePreviewDocument = (documentUrl: string) => {
    setPreviewDocumentUrl(documentUrl);
    setPdfPreviewOpen(true);
  };

  // Verify document (approve/reject)
  const handleVerifyDocument = async (status: 'approved' | 'rejected') => {
    if (!tenant?.contract?.id || !user) return;
    
    try {
      setVerifyingDocument(true);
      const response = await fetch(
        `/api/contracts/${tenant.contract.id}/verify-document`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            verification_status: status,
            user_id: user.id,
            user_type: user.user_type
          })
        }
      );

      const data = await response.json();

      if (response.ok) {
        toast.success(`Document ${status} successfully!`);
        fetchTenantDetails(); // Refresh tenant data
      } else {
        toast.error(data.error || `Failed to ${status} document`);
      }
    } catch (error) {
      console.error('Error verifying document:', error);
      toast.error('An error occurred while verifying the document');
    } finally {
      setVerifyingDocument(false);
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

  if (!tenant) {
    return (
      <LandlordDashboardLayout>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Tenant Not Found</h3>
          <p className="text-gray-600">The requested tenant could not be found.</p>
        </div>
      </LandlordDashboardLayout>
    );
  }

  return (
    <LandlordDashboardLayout>
      {/* Header Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <button 
            onClick={() => router.push('/landlord/tenants')}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Back</span>
          </button>
          
          <div className="flex items-center space-x-4">
            <button 
              onClick={handleOpenContractModal}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer"
            >
              {tenant?.contract ? 'Update Contract' : 'Create Contract'}
            </button>
          </div>
        </div>
      </div>

      {/* Page Title */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Tenant Info</h1>
        <p className="text-gray-600 text-lg">Tenant personal and performance details here.</p>
      </div>

      {/* Main Tenant Information Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 mb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Row 1 */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Full Name</h3>
            <p className="text-lg font-semibold text-gray-900">{tenant.full_name}</p>
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Phone Number</h3>
            <div className="flex items-center space-x-2">
              <Phone className="w-4 h-4 text-gray-400" />
              <p className="text-lg text-gray-900">{tenant.phone_number}</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">WhatsApp Number</h3>
            <div className="flex items-center space-x-2">
              <MessageCircle className="w-4 h-4 text-gray-400" />
              <p className="text-lg text-gray-900">{tenant.whatsapp_number || tenant.phone_number}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
          {/* Row 2 */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Email</h3>
            <div className="flex items-center space-x-2">
              <Mail className="w-4 h-4 text-gray-400" />
              <p className="text-lg text-gray-900">{tenant.email}</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Contract Start Date</h3>
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-gray-400" />
              <p className="text-lg text-gray-900">
                {tenant.contract ? formatDate(tenant.contract.contract_start_date) : 'N/A'}
              </p>
            </div>
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Contract End Date</h3>
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-gray-400" />
              <p className="text-lg text-gray-900">
                {tenant.contract ? formatDate(tenant.contract.contract_end_date) : 'N/A'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
          {/* Row 3 */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Rent</h3>
            <div className="flex items-center space-x-2">
              <DollarSign className="w-4 h-4 text-gray-400" />
              <p className="text-lg text-gray-900">
                {tenant.contract 
                  ? formatCurrency(tenant.contract.rent_amount)
                  : tenant.current_flat 
                    ? formatCurrency(tenant.current_flat.rent_amount)
                    : 'N/A'
                }
              </p>
            </div>
          </div>
        </div>

        {/* Signed Contract Document Section */}
        {tenant.contract && (
          <div className="mt-8 p-6 bg-gray-50 rounded-lg border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Signed Contract Document</h3>
              <button
                onClick={handleDownloadContractPDF}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </button>
            </div>
            
            {tenant.contract.signed_document ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200">
                  <div className="flex items-center space-x-4">
                    <FileText className="w-8 h-8 text-blue-600" />
                    <div>
                      <p className="text-sm font-medium text-gray-900">{tenant.contract.signed_document.name}</p>
                      <div className="flex items-center space-x-2 mt-1">
                        {tenant.contract.signed_document.verification_status === 'approved' && (
                          <span className="flex items-center space-x-1 text-xs text-green-600">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approved</span>
                          </span>
                        )}
                        {tenant.contract.signed_document.verification_status === 'rejected' && (
                          <span className="flex items-center space-x-1 text-xs text-red-600">
                            <XCircle className="w-3 h-3" />
                            <span>Rejected</span>
                          </span>
                        )}
                        {tenant.contract.signed_document.verification_status === 'pending' && (
                          <span className="flex items-center space-x-1 text-xs text-yellow-600">
                            <Clock className="w-3 h-3" />
                            <span>Pending Verification</span>
                          </span>
                        )}
                        {tenant.contract.signed_document.verified_at && (
                          <span className="text-xs text-gray-500">
                            • Verified on {formatDate(tenant.contract.signed_document.verified_at)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handlePreviewDocument(tenant.contract!.signed_document!.document_url)}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                    >
                      View Document
                    </button>
                    {tenant.contract.signed_document.verification_status === 'pending' && (
                      <>
                        <button
                          onClick={() => handleVerifyDocument('approved')}
                          disabled={verifyingDocument}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Approve</span>
                        </button>
                        <button
                          onClick={() => handleVerifyDocument('rejected')}
                          disabled={verifyingDocument}
                          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 bg-white rounded-lg border border-gray-200">
                <FileText className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-600">No signed contract document uploaded yet</p>
                <p className="text-sm text-gray-500 mt-1">The tenant will upload the signed contract here</p>
              </div>
            )}
          </div>
        )}

        {/* Tenant ID Proof Documents */}
        <div className="mt-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Tenant ID Proof Documents</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {tenant.documents && tenant.documents.length > 0 ? (
              tenant.documents.map((doc) => (
                <div key={doc.id} className="text-center">
                  <h4 className="text-sm font-medium text-teal-600 mb-4">{doc.name}</h4>
                  <div 
                    className="w-full h-48 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center relative overflow-hidden bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() => openDocument(doc.document_url)}
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-gray-200 to-gray-300 opacity-50"></div>
                    <Eye className="w-8 h-8 text-gray-600 relative z-10" />
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-3 text-center py-8">
                <FileText className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-600">No ID proof documents uploaded</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Secondary Contact Info Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 mb-8">
        <h2 className="text-xl font-bold text-gray-900 mb-6">Secondary Contact Info</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-teal-600">Full Name</h3>
            <p className="text-lg font-semibold text-gray-900">{tenant.secondary_contact?.name || 'N/A'}</p>
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-teal-600">Phone Number</h3>
            <p className="text-lg text-gray-900">{tenant.secondary_contact?.phone || 'N/A'}</p>
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-teal-600">WhatsApp Number</h3>
            <div className="flex items-center space-x-2">
              <MessageCircle className="w-4 h-4 text-green-500" />
              <p className="text-lg text-gray-900">{tenant.secondary_contact?.phone || 'N/A'}</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-teal-600">Email</h3>
            <p className="text-lg text-gray-900">{tenant.secondary_contact?.email || 'N/A'}</p>
          </div>
        </div>

        {/* Secondary Contact ID Proof Documents */}
        <div className="mt-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Secondary Contact ID Proof Documents</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {tenant.secondary_contact_documents && tenant.secondary_contact_documents.length > 0 ? (
              tenant.secondary_contact_documents.map((doc) => (
                <div key={doc.id} className="text-center">
                  <h4 className="text-sm font-medium text-teal-600 mb-4">{doc.name}</h4>
                  <div 
                    className="w-full h-48 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center relative overflow-hidden bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() => openDocument(doc.document_url)}
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-gray-200 to-gray-300 opacity-50"></div>
                    <Eye className="w-8 h-8 text-gray-600 relative z-10" />
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-3 text-center py-8">
                <FileText className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-600">No ID proof documents uploaded for secondary contact</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contract Modal */}
      <ContractModal
        isOpen={isContractModalOpen}
        onClose={handleCloseContractModal}
        tenant={tenant}
        contract={tenant?.contract}
        user={user}
        onSuccess={handleContractSuccess}
      />
      <PDFPreviewModal
        isOpen={pdfPreviewOpen}
        onClose={() => setPdfPreviewOpen(false)}
        documentUrl={previewDocumentUrl}
        title="Signed Contract Document"
      />
    </LandlordDashboardLayout>
  );
};

export default TenantDetail;
