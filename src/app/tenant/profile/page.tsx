'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import TenantDashboardLayout from '@/components/dashboard/TenantDashboardLayout';
import { 
  Phone, 
  Mail, 
  MapPin, 
  Eye,
  FileText,
  MessageCircle,
  Edit,
  Save,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';

interface TenantProfile {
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

interface EditFormData {
  full_name: string;
  phone_number: string;
  whatsapp_number: string;
  secondary_contact_name: string;
  secondary_contact_number: string;
  secondary_contact_email: string;
}

const TenantProfile = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editFormData, setEditFormData] = useState<EditFormData>({
    full_name: '',
    phone_number: '',
    whatsapp_number: '',
    secondary_contact_name: '',
    secondary_contact_number: '',
    secondary_contact_email: ''
  });
  const [saving, setSaving] = useState(false);

  const fetchProfile = useCallback(async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      const response = await fetch(`/api/tenant/profile?user_id=${user.id}`);
      const data = await response.json();
      
      if (response.ok && data.profile) {
        setProfile(data.profile);
        // Initialize edit form data with null safety
        setEditFormData({
          full_name: data.profile.full_name || '',
          phone_number: data.profile.phone_number || '',
          whatsapp_number: data.profile.whatsapp_number || '',
          secondary_contact_name: data.profile.secondary_contact?.name || '',
          secondary_contact_number: data.profile.secondary_contact?.phone || '',
          secondary_contact_email: data.profile.secondary_contact?.email || ''
        });
      } else {
        console.error('Profile fetch failed:', data);
        toast.error(data.error || 'Failed to fetch profile');
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      toast.error('An error occurred while fetching profile');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    // Check authentication
    if (!isLoading && (!isAuthenticated || !user)) {
      toast.error('Please login to access this page');
      router.push('/login');
      return;
    }

    if (!isLoading && user && user.user_type !== 'tenant') {
      toast.error('Only tenants can access this page');
      router.push('/login');
      return;
    }

    if (isAuthenticated && user) {
      fetchProfile();
    }
  }, [isAuthenticated, user, isLoading, router, fetchProfile]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    // Reset form data to original values
    if (profile) {
      setEditFormData({
        full_name: profile.full_name || '',
        phone_number: profile.phone_number || '',
        whatsapp_number: profile.whatsapp_number || '',
        secondary_contact_name: profile.secondary_contact?.name || '',
        secondary_contact_number: profile.secondary_contact?.phone || '',
        secondary_contact_email: profile.secondary_contact?.email || ''
      });
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setEditFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSave = async () => {
    if (!user) return;
    
    try {
      setSaving(true);
      const response = await fetch('/api/tenant/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: user.id,
          ...editFormData
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Profile updated successfully!');
        setIsEditing(false);
        // Refresh profile data
        fetchProfile();
      } else {
        toast.error(data.error || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error('An error occurred while updating profile');
    } finally {
      setSaving(false);
    }
  };

  const openDocument = (documentUrl: string) => {
    try {
      console.log('Opening document:', documentUrl);
      
      if (!documentUrl || typeof documentUrl !== 'string') {
        toast.error('Document URL is not available');
        return;
      }
      
      // Check if the URL is a valid Supabase Storage URL
      if (documentUrl.startsWith('http')) {
        window.open(documentUrl, '_blank', 'noopener,noreferrer');
      } else {
        // If it's a relative path, try to construct the full Supabase URL
        const fullUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${documentUrl}`;
        console.log('Constructed URL:', fullUrl);
        window.open(fullUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (error) {
      console.error('Error opening document:', error);
      toast.error('Failed to open document');
    }
  };

  if (isLoading || loading) {
    return (
      <TenantDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </TenantDashboardLayout>
    );
  }

  if (!isAuthenticated || !user || user.user_type !== 'tenant') {
    return (
      <TenantDashboardLayout>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-red-600 mb-2">Access Denied</h3>
          <p className="text-gray-600">Only tenants can access this page.</p>
        </div>
      </TenantDashboardLayout>
    );
  }

  if (!profile) {
    return (
      <TenantDashboardLayout>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Profile Not Found</h3>
          <p className="text-gray-600">Your profile could not be found.</p>
        </div>
      </TenantDashboardLayout>
    );
  }

  return (
    <TenantDashboardLayout>
      {/* Header Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">My Profile</h1>
            <p className="text-gray-600 text-lg">Manage your personal information and documents.</p>
          </div>
          
          <div className="flex items-center space-x-4">
            {!isEditing ? (
              <button 
                onClick={handleEdit}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
              >
                <Edit className="w-5 h-5" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <div className="flex items-center space-x-2">
                <button 
                  onClick={handleCancel}
                  className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </button>
                <button 
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer flex items-center space-x-2 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Profile Information Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 mb-8">
        <h2 className="text-xl font-bold text-gray-900 mb-6">Personal Information</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Row 1 */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Full Name</h3>
            {isEditing ? (
              <input
                type="text"
                name="full_name"
                value={editFormData.full_name}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
              />
            ) : (
              <p className="text-lg font-semibold text-gray-900">{profile.full_name}</p>
            )}
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Phone Number</h3>
            {isEditing ? (
              <input
                type="tel"
                name="phone_number"
                value={editFormData.phone_number}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
              />
            ) : (
              <div className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-gray-400" />
                <p className="text-lg text-gray-900">{profile.phone_number}</p>
              </div>
            )}
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">WhatsApp Number</h3>
            {isEditing ? (
              <input
                type="tel"
                name="whatsapp_number"
                value={editFormData.whatsapp_number}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
              />
            ) : (
              <div className="flex items-center space-x-2">
                <MessageCircle className="w-4 h-4 text-gray-400" />
                <p className="text-lg text-gray-900">{profile.whatsapp_number || profile.phone_number}</p>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
          {/* Row 2 */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Email</h3>
            <div className="flex items-center space-x-2">
              <Mail className="w-4 h-4 text-gray-400" />
              <p className="text-lg text-gray-900">{profile.email}</p>
            </div>
            <p className="text-xs text-gray-500">Email cannot be changed</p>
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Status</h3>
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${profile.status === 'active' ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <p className="text-lg text-gray-900 capitalize">{profile.status}</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Current Flat</h3>
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-gray-400" />
              <p className="text-lg text-gray-900">
                {profile.current_flat && profile.current_flat.apartment
                  ? `${profile.current_flat.apartment.name} - Unit ${profile.current_flat.number}`
                  : 'Not assigned'
                }
              </p>
            </div>
          </div>
        </div>

        {/* Tenant ID Proof Documents */}
        <div className="mt-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">My ID Proof Documents</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {profile.documents && Array.isArray(profile.documents) && profile.documents.length > 0 ? (
              profile.documents.map((doc) => (
                <div key={doc?.id || Math.random()} className="text-center">
                  <h4 className="text-sm font-medium text-blue-600 mb-4">{doc?.name || 'Unknown Document'}</h4>
                  <div 
                    className="w-full h-48 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center relative overflow-hidden bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() => doc?.document_url && openDocument(doc.document_url)}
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
        <h2 className="text-xl font-bold text-gray-900 mb-6">Secondary Contact Information</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-blue-600">Full Name</h3>
            {isEditing ? (
              <input
                type="text"
                name="secondary_contact_name"
                value={editFormData.secondary_contact_name}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
              />
            ) : (
              <p className="text-lg font-semibold text-gray-900">{profile.secondary_contact?.name || 'N/A'}</p>
            )}
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-blue-600">Phone Number</h3>
            {isEditing ? (
              <input
                type="tel"
                name="secondary_contact_number"
                value={editFormData.secondary_contact_number}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
              />
            ) : (
              <p className="text-lg text-gray-900">{profile.secondary_contact?.phone || 'N/A'}</p>
            )}
          </div>
          
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-blue-600">Email</h3>
            {isEditing ? (
              <input
                type="email"
                name="secondary_contact_email"
                value={editFormData.secondary_contact_email}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
              />
            ) : (
              <p className="text-lg text-gray-900">{profile.secondary_contact?.email || 'N/A'}</p>
            )}
          </div>
      </div>

        {/* Secondary Contact ID Proof Documents */}
        <div className="mt-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Secondary Contact ID Proof Documents</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {profile.secondary_contact_documents && Array.isArray(profile.secondary_contact_documents) && profile.secondary_contact_documents.length > 0 ? (
              profile.secondary_contact_documents.map((doc) => (
                <div key={doc?.id || Math.random()} className="text-center">
                  <h4 className="text-sm font-medium text-blue-600 mb-4">{doc?.name || 'Unknown Document'}</h4>
                  <div 
                    className="w-full h-48 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center relative overflow-hidden bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() => doc?.document_url && openDocument(doc.document_url)}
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
    </TenantDashboardLayout>
  );
};

export default TenantProfile;
