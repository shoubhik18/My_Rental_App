'use client';

import React from 'react';
import { FileText, Calendar, Eye, Download } from 'lucide-react';

interface TenantDocument {
  id: string;
  name: string;
  type: 'id_proof' | 'payment_invoice' | 'lease_agreement';
  document_url: string;
  uploaded_at: string;
  created_at: string;
}

interface DocumentCardProps {
  document: TenantDocument;
  onView: (document: TenantDocument) => void;
  onDownload: (document: TenantDocument) => void;
}

const DocumentCard: React.FC<DocumentCardProps> = ({ document, onView, onDownload }) => {
  const getTypeDisplay = (type: string) => {
    switch (type) {
      case 'id_proof':
        return 'ID Proof';
      case 'payment_invoice':
        return 'Payment Invoice';
      case 'lease_agreement':
        return 'Lease Agreement';
      default:
        return type;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'id_proof':
        return 'bg-blue-100 text-blue-800';
      case 'payment_invoice':
        return 'bg-green-100 text-green-800';
      case 'lease_agreement':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getFileSize = (_documentUrl: string) => {
    // Since we don't have file size in the database, we'll show a placeholder
    // In a real implementation, you might want to store file size in the database
    return 'Unknown size';
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 shadow-sm hover:shadow-md transition-shadow">
      {/* Document Header */}
      <div className="flex items-start justify-between mb-3 sm:mb-4">
        <div className="p-1 sm:p-2">
          <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-purple-600" />
        </div>
        <span className={`px-2 py-1 text-xs font-medium rounded-lg ${getTypeColor(document.type)}`}>
          {getTypeDisplay(document.type)}
        </span>
      </div>

      {/* Document Title and Type */}
      <div className="mb-3 sm:mb-4">
        <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-1 line-clamp-2">
          {document.name}
        </h3>
        <p className="text-xs sm:text-sm text-gray-600">{getTypeDisplay(document.type)}</p>
      </div>

      {/* Bottom Row - Date/Size and Action Buttons */}
      <div className="flex items-center justify-between">
        {/* Date and Size Info - Left Side */}
        <div className="flex flex-col space-y-1 text-xs sm:text-sm text-gray-600">
          <div className="flex items-center space-x-1">
            <Calendar className="h-3 w-3 sm:h-4 sm:w-4" />
            <span>{formatDate(document.uploaded_at)}</span>
          </div>
          <span>{getFileSize(document.document_url)}</span>
        </div>

        {/* Action Buttons - Right Side */}
        <div className="flex items-center space-x-1 sm:space-x-2">
          <button 
            onClick={() => onView(document)}
            className="p-1 sm:p-2 text-gray-400 hover:text-blue-600 transition-colors" 
            title="View Document"
          >
            <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
          </button>
          <button 
            onClick={() => onDownload(document)}
            className="p-1 sm:p-2 text-gray-400 hover:text-green-600 transition-colors" 
            title="Download Document"
          >
            <Download className="h-3 w-3 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocumentCard;
