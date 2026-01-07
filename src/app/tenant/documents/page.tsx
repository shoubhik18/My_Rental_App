'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import TenantDashboardLayout from '@/components/dashboard/TenantDashboardLayout';
import DocumentCard from '@/components/documents/DocumentCard';
import DocumentUploadModal from '@/components/documents/DocumentUploadModal';
import { Upload, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

interface TenantDocument {
  id: string;
  name: string;
  type: 'id_proof' | 'payment_invoice' | 'lease_agreement';
  document_url: string;
  uploaded_at: string;
  created_at: string;
}

const TenantDocuments = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [documents, setDocuments] = useState<TenantDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Fetch documents
  const fetchDocuments = React.useCallback(async () => {
    console.log('fetchDocuments called with:', { user: user?.id, isAuthenticated });
    if (!user || !isAuthenticated) {
      console.log('Early return from fetchDocuments - no user or not authenticated');
      return;
    }
    
    try {
      console.log('Setting loading to true and making API call');
      setLoading(true);
      const apiUrl = `/api/documents?user_id=${user.id}&user_type=tenant`;
      console.log('API URL:', apiUrl);
      
      const response = await fetch(apiUrl);
      console.log('API response status:', response.status);
      
      const data = await response.json();
      console.log('API response data:', data);
      
      if (response.ok) {
        setDocuments(data.documents || []);
        console.log('Documents set successfully:', data.documents?.length || 0);
      } else {
        console.error('API error:', data.error);
        toast.error(data.error || 'Failed to fetch documents');
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
      toast.error('An error occurred while fetching documents');
    } finally {
      console.log('Setting loading to false');
      setLoading(false);
    }
  }, [user, isAuthenticated]);

  // Upload document
  const handleUpload = async (formData: FormData) => {
    if (!user) return;
    
    try {
      setUploading(true);
      
      // Add user information to form data
      formData.append('owner_id', user.id);
      formData.append('entity_type', 'tenant');
      formData.append('entity_id', user.id);

      const response = await fetch('/api/documents', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Document uploaded successfully!');
        fetchDocuments(); // Refresh the list
      } else {
        toast.error(data.error || 'Failed to upload document');
      }
    } catch (error) {
      console.error('Error uploading document:', error);
      toast.error('An error occurred while uploading document');
    } finally {
      setUploading(false);
    }
  };

  // View document (open in new tab)
  const handleViewDocument = (doc: TenantDocument) => {
    window.open(doc.document_url, '_blank');
  };

  // Download document
  const handleDownloadDocument = (doc: TenantDocument) => {
    const link = document.createElement('a');
    link.href = doc.document_url;
    link.download = doc.name;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Calculate statistics
  const totalDocuments = documents.length;
  const legalDocuments = documents.filter(doc => doc.type === 'lease_agreement').length;
  const financialDocuments = documents.filter(doc => doc.type === 'payment_invoice').length;
  const idProofDocuments = documents.filter(doc => doc.type === 'id_proof').length;

  useEffect(() => {
    console.log('Documents page useEffect triggered:', { isAuthenticated, user: user?.id, isLoading });
    
    // Debug localStorage
    if (typeof window !== 'undefined') {
      const storedUser = localStorage.getItem('user');
      const storedTenantProfile = localStorage.getItem('tenantProfile');
      console.log('LocalStorage data:', { 
        storedUser: storedUser ? JSON.parse(storedUser) : null,
        storedTenantProfile: storedTenantProfile ? JSON.parse(storedTenantProfile) : null
      });
    }
    
    if (isAuthenticated && user) {
      console.log('Fetching documents for user:', user.id);
      fetchDocuments();
    } else {
      console.log('Not authenticated or no user - redirecting to login');
      // Redirect to login if not authenticated
      router.push('/login');
    }
  }, [isAuthenticated, user, fetchDocuments, router, isLoading]);

  if (isLoading || loading) {
    return (
      <TenantDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </TenantDashboardLayout>
    );
  }

  return (
    <TenantDashboardLayout>
      <div className="p-3 sm:p-4 md:p-6">
        {/* Upload Document Button */}
        <div className="flex justify-end mb-4 sm:mb-6">
          <button 
            onClick={() => setIsModalOpen(true)}
            className="px-3 py-2 sm:px-4 sm:py-2 bg-blue-700 text-white text-sm sm:text-base rounded-lg hover:bg-blue-800 cursor-pointer transition-colors flex items-center space-x-1 sm:space-x-2"
          >
            <Upload className="h-4 w-4" />
            <span>Upload Document</span>
          </button>
        </div>

        {/* Page Title and Description */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Documents</h1>
          <p className="text-sm sm:text-base text-gray-600">Access and download your rental documents</p>
        </div>

        {/* Summary Statistics Card */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 shadow-sm mb-6 sm:mb-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
            <div className="text-center">
              <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900">{totalDocuments}</p>
              <p className="text-xs sm:text-sm font-medium text-gray-600">Total Documents</p>
            </div>
            <div className="text-center">
              <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900">{legalDocuments}</p>
              <p className="text-xs sm:text-sm font-medium text-gray-600">Legal Documents</p>
            </div>
            <div className="text-center">
              <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900">{financialDocuments}</p>
              <p className="text-xs sm:text-sm font-medium text-gray-600">Financial Documents</p>
            </div>
            <div className="text-center">
              <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900">{idProofDocuments}</p>
              <p className="text-xs sm:text-sm font-medium text-gray-600">ID Proof Documents</p>
            </div>
          </div>
        </div>

        {/* Document Cards Grid */}
        {documents.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Documents Found</h3>
            <p className="text-gray-600 mb-4">You haven&apos;t uploaded any documents yet.</p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2 mx-auto"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Your First Document</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {documents.map((document) => (
              <DocumentCard
                key={document.id}
                document={document}
                onView={handleViewDocument}
                onDownload={handleDownloadDocument}
              />
            ))}
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      <DocumentUploadModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUpload={handleUpload}
        isLoading={uploading}
      />
    </TenantDashboardLayout>
  );
};

export default TenantDocuments;
