'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordDashboardLayout from '@/components/dashboard/LandlordDashboardLayout';
import toast from 'react-hot-toast';
import { Megaphone, Plus, Calendar, Users, AlertCircle, CheckCircle2, Clock } from 'lucide-react';

interface TargetData {
  apartment_ids?: string[];
  apartment_id?: string;
  floor_numbers?: string[];
  flat_ids?: string[];
}

interface Announcement {
  id: string;
  title: string;
  message: string;
  target_type: string;
  target_data: TargetData;
  priority: 'normal' | 'high' | 'urgent';
  created_at: string;
  read_count: number;
  read_tenants: Array<{ id: string; full_name: string }>;
  targeting_details: {
    type: string;
    description?: string;
    apartments?: Array<{ id: string; name: string }>;
    apartment?: { id: string; name: string } | null;
    floors?: string[];
    flatsByApartment?: Array<{
      apartment: { id: string; name: string } | null;
      flats: Array<{ id: string; number: string; floor: number | null }>;
    }>;
  };
  created_by_profile: {
    id: string;
    full_name: string;
    email: string;
  };
}

const LandlordAnnouncements = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'normal' | 'high' | 'urgent'>('all');

  const fetchAnnouncements = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const response = await fetch(`/api/announcements?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();

      if (response.ok) {
        setAnnouncements(data.announcements || []);
      } else {
        toast.error(data.error || 'Failed to fetch announcements');
      }
    } catch (error) {
      console.error('Error fetching announcements:', error);
      toast.error('An error occurred while fetching announcements');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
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

    if (isAuthenticated && user) {
      fetchAnnouncements();
    }
  }, [isAuthenticated, user, isLoading, router, fetchAnnouncements]);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'high':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      default:
        return 'bg-blue-100 text-blue-800 border-blue-200';
    }
  };

  const getTargetDescription = (announcement: Announcement) => {
    const details = announcement.targeting_details;
    
    if (details.type === 'all_apartments') {
      return 'All Apartments';
    } else if (details.type === 'specific_apartments') {
      const apartments = details.apartments || [];
      if (apartments.length === 0) return 'No apartments';
      if (apartments.length === 1) return apartments[0].name;
      if (apartments.length <= 3) {
        return apartments.map(apt => apt.name).join(', ');
      }
      return `${apartments[0].name} and ${apartments.length - 1} more`;
    } else if (details.type === 'specific_floors') {
      const apartment = details.apartment;
      const floors = details.floors || [];
      if (!apartment) return 'Unknown apartment';
      if (floors.length === 1) {
        return `${apartment.name} - Floor ${floors[0]}`;
      }
      return `${apartment.name} - Floors ${floors.join(', ')}`;
    } else if (details.type === 'specific_flats') {
      const flatsByApartment = details.flatsByApartment || [];
      if (flatsByApartment.length === 0) return 'No flats';
      
      const totalFlats = flatsByApartment.reduce((sum, item) => sum + item.flats.length, 0);
      if (flatsByApartment.length === 1 && flatsByApartment[0].apartment) {
        const apt = flatsByApartment[0].apartment;
        const flatNumbers = flatsByApartment[0].flats.map(f => `Flat ${f.number}`).join(', ');
        return `${apt.name}: ${flatNumbers}`;
      }
      return `${totalFlats} Flat${totalFlats !== 1 ? 's' : ''} across ${flatsByApartment.length} Apartment${flatsByApartment.length !== 1 ? 's' : ''}`;
    }
    return 'Unknown';
  };

  const getDetailedTargetInfo = (announcement: Announcement) => {
    const details = announcement.targeting_details;
    
    if (details.type === 'all_apartments') {
      return 'Sent to all apartments';
    } else if (details.type === 'specific_apartments') {
      const apartments = details.apartments || [];
      if (apartments.length === 0) return 'No apartments selected';
      return `Sent to: ${apartments.map(apt => apt.name).join(', ')}`;
    } else if (details.type === 'specific_floors') {
      const apartment = details.apartment;
      const floors = details.floors || [];
      if (!apartment) return 'Unknown apartment';
      return `Sent to: ${apartment.name}, Floors ${floors.join(', ')}`;
    } else if (details.type === 'specific_flats') {
      const flatsByApartment = details.flatsByApartment || [];
      if (flatsByApartment.length === 0) return 'No flats selected';
      
      const parts: string[] = [];
      flatsByApartment.forEach(item => {
        if (item.apartment) {
          const flatNumbers = item.flats.map(f => `Flat ${f.number}`).join(', ');
          parts.push(`${item.apartment.name}: ${flatNumbers}`);
        }
      });
      return `Sent to: ${parts.join('; ')}`;
    }
    return 'Unknown target';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const filteredAnnouncements = filter === 'all' 
    ? announcements 
    : announcements.filter(a => a.priority === filter);

  if (isLoading) {
    return (
      <LandlordDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading...</div>
        </div>
      </LandlordDashboardLayout>
    );
  }

  return (
    <LandlordDashboardLayout>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Megaphone className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Announcements</h1>
              <p className="text-gray-600">Manage and view your announcements</p>
            </div>
          </div>
          <button
            onClick={() => router.push('/landlord/announcements/create')}
            className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            <span>Create Announcement</span>
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-sm text-gray-600 mb-1">Total Announcements</div>
            <div className="text-2xl font-bold text-gray-900">{announcements.length}</div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-sm text-gray-600 mb-1">Normal Priority</div>
            <div className="text-2xl font-bold text-blue-600">
              {announcements.filter(a => a.priority === 'normal').length}
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-sm text-gray-600 mb-1">High Priority</div>
            <div className="text-2xl font-bold text-orange-600">
              {announcements.filter(a => a.priority === 'high').length}
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-sm text-gray-600 mb-1">Urgent</div>
            <div className="text-2xl font-bold text-red-600">
              {announcements.filter(a => a.priority === 'urgent').length}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
          <div className="flex items-center space-x-4">
            <span className="text-sm font-medium text-gray-700">Filter by Priority:</span>
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'all'
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('normal')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'normal'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Normal
            </button>
            <button
              onClick={() => setFilter('high')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'high'
                  ? 'bg-orange-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              High
            </button>
            <button
              onClick={() => setFilter('urgent')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'urgent'
                  ? 'bg-red-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Urgent
            </button>
          </div>
        </div>

        {/* Announcements List */}
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-gray-500">Loading announcements...</div>
          </div>
        ) : filteredAnnouncements.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
            <Megaphone className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No announcements found</h3>
            <p className="text-gray-500 mb-6">Create your first announcement to get started</p>
            <button
              onClick={() => router.push('/landlord/announcements/create')}
              className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              Create Announcement
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAnnouncements.map((announcement) => (
              <div
                key={announcement.id}
                className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-xl font-semibold text-gray-900">{announcement.title}</h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getPriorityColor(announcement.priority)}`}>
                        {announcement.priority.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-center space-x-4 text-sm text-gray-500 flex-wrap gap-2">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-1" />
                        {formatDate(announcement.created_at)}
                      </div>
                      <div className="flex items-center" title={getDetailedTargetInfo(announcement)}>
                        <Users className="w-4 h-4 mr-1" />
                        <span className="cursor-help">{getTargetDescription(announcement)}</span>
                      </div>
                      <div className="relative group flex items-center">
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        <span className="cursor-help">{announcement.read_count} read</span>
                        {announcement.read_count > 0 && (
                          <div className="absolute left-0 top-full mt-2 w-64 bg-gray-900 text-white text-xs rounded-lg shadow-lg p-3 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10">
                            <div className="font-semibold mb-2">Read by:</div>
                            <div className="space-y-1 max-h-48 overflow-y-auto">
                              {announcement.read_tenants.length > 0 ? (
                                announcement.read_tenants.map((tenant) => (
                                  <div key={tenant.id} className="flex items-center">
                                    <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                                    <span>{tenant.full_name}</span>
                                  </div>
                                ))
                              ) : (
                                <div className="text-gray-400">No one has read this yet</div>
                              )}
                            </div>
                            <div className="absolute -top-1 left-4 w-2 h-2 bg-gray-900 transform rotate-45"></div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                  <p className="text-gray-700 whitespace-pre-wrap">{announcement.message}</p>
                </div>
                {/* Detailed Targeting Information */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
                  <div className="font-medium text-blue-900 mb-1">Targeting Details:</div>
                  <div className="text-blue-700">{getDetailedTargetInfo(announcement)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </LandlordDashboardLayout>
  );
};

export default LandlordAnnouncements;


