'use client';

import React from 'react';
import { Calendar, Clock, User, AlertTriangle } from 'lucide-react';

interface MaintenanceRequest {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'accepted' | 'rejected' | 'in_progress' | 'completed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  posted_date: string;
  updated_at: string;
  media_urls?: string[];
  assigned_to?: {
    full_name: string;
  };
  notes?: string;
  estimated_cost?: number;
  actual_cost?: number;
}

interface MaintenanceRequestCardProps {
  request: MaintenanceRequest;
}

const MaintenanceRequestCard: React.FC<MaintenanceRequestCardProps> = ({ request }) => {
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-500 text-white';
      case 'high':
        return 'bg-orange-500 text-white';
      case 'medium':
        return 'bg-yellow-200 text-yellow-800';
      case 'low':
        return 'bg-green-200 text-green-800';
      default:
        return 'bg-gray-200 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-blue-100 text-blue-800';
      case 'accepted':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'in_progress':
        return 'bg-orange-100 text-orange-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'accepted': return 'Accepted';
      case 'rejected': return 'Rejected';
      case 'in_progress': return 'In Progress';
      case 'completed': return 'Completed';
      default: return status;
    }
  };

  const getPriorityDisplay = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'Urgent';
      case 'high': return 'High';
      case 'medium': return 'Medium';
      case 'low': return 'Low';
      default: return priority;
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

  const getTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;
    
    return formatDate(dateString);
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-1">{request.title}</h3>
          <p className="text-sm text-gray-600 line-clamp-2">{request.description}</p>
        </div>
        <div className="flex flex-col space-y-2 ml-4">
          <span className={`px-2 py-1 text-xs font-medium rounded-lg ${getPriorityColor(request.priority)}`}>
            {getPriorityDisplay(request.priority)}
          </span>
          <span className={`px-2 py-1 text-xs font-medium rounded-lg ${getStatusColor(request.status)}`}>
            {getStatusDisplay(request.status)}
          </span>
        </div>
      </div>

      {/* Details */}
      <div className="space-y-2 text-sm text-gray-600">
        <div className="flex items-center space-x-2">
          <Calendar className="h-4 w-4" />
          <span>Posted: {formatDate(request.posted_date)}</span>
        </div>
        
        <div className="flex items-center space-x-2">
          <Clock className="h-4 w-4" />
          <span>Updated: {getTimeAgo(request.updated_at)}</span>
        </div>

        {request.assigned_to && (
          <div className="flex items-center space-x-2">
            <User className="h-4 w-4" />
            <span>Assigned to: {request.assigned_to.full_name}</span>
          </div>
        )}

        {/* Images */}
        {request.media_urls && request.media_urls.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-medium text-gray-700 mb-2">Images:</p>
            <div className="flex flex-wrap gap-2">
              {request.media_urls.map((url, index) => (
                <img
                  key={index}
                  src={url}
                  alt={`Maintenance image ${index + 1}`}
                  className="w-16 h-16 object-cover rounded-lg border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                  onClick={() => window.open(url, '_blank')}
                />
              ))}
            </div>
          </div>
        )}

        {request.notes && (
          <div className="mt-3 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-start space-x-2">
              <AlertTriangle className="h-4 w-4 text-gray-500 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-gray-700 mb-1">Landlord Notes:</p>
                <p className="text-sm text-gray-600">{request.notes}</p>
              </div>
            </div>
          </div>
        )}

        {(request.estimated_cost || request.actual_cost) && (
          <div className="mt-3 p-3 bg-blue-50 rounded-lg">
            <p className="text-xs font-medium text-blue-700 mb-1">Cost Information:</p>
            <div className="space-y-1">
              {request.estimated_cost && (
                <p className="text-sm text-blue-600">Estimated: ₹{request.estimated_cost.toLocaleString()}</p>
              )}
              {request.actual_cost && (
                <p className="text-sm text-blue-600">Actual: ₹{request.actual_cost.toLocaleString()}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MaintenanceRequestCard;
