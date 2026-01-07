'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import TenantDashboardLayout from '@/components/dashboard/TenantDashboardLayout';
import toast from 'react-hot-toast';
import { Megaphone, Calendar, AlertCircle, CheckCircle2, Circle } from 'lucide-react';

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
  is_read: boolean;
  created_by_profile: {
    id: string;
    full_name: string;
    email: string;
  } | null;
}

const TenantAnnouncements = () => {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchAnnouncements = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const response = await fetch(`/api/announcements/tenant?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();

      if (response.ok) {
        setAnnouncements(data.announcements || []);
        setUnreadCount(data.unread_count || 0);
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

    if (!isLoading && user && user.user_type !== 'tenant') {
      toast.error('Only tenants can access this page');
      router.push('/dashboard');
      return;
    }

    if (isAuthenticated && user) {
      fetchAnnouncements();
      // Refresh every 30 seconds
      const interval = setInterval(fetchAnnouncements, 30000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, user, isLoading, router, fetchAnnouncements]);

  const handleMarkAsRead = async (announcementId: string) => {
    if (!user) return;

    try {
      const response = await fetch(`/api/announcements/${announcementId}/read`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: user.id,
          user_type: user.user_type
        }),
      });

      const data = await response.json();

      if (response.ok) {
        // Update local state
        setAnnouncements(prev => prev.map(a => 
          a.id === announcementId ? { ...a, is_read: true } : a
        ));
        setUnreadCount(prev => Math.max(0, prev - 1));
        toast.success('Marked as read');
      } else {
        toast.error(data.error || 'Failed to mark as read');
      }
    } catch (error) {
      console.error('Error marking announcement as read:', error);
      toast.error('An error occurred');
    }
  };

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
    : filter === 'unread'
    ? announcements.filter(a => !a.is_read)
    : announcements.filter(a => a.is_read);

  if (isLoading) {
    return (
      <TenantDashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading...</div>
        </div>
      </TenantDashboardLayout>
    );
  }

  return (
    <TenantDashboardLayout>
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Megaphone className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Announcements</h1>
              <p className="text-gray-600">View announcements from your landlord</p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-sm text-gray-600 mb-1">Total Announcements</div>
            <div className="text-2xl font-bold text-gray-900">{announcements.length}</div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-sm text-gray-600 mb-1">Unread</div>
            <div className="text-2xl font-bold text-red-600">{unreadCount}</div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-sm text-gray-600 mb-1">Read</div>
            <div className="text-2xl font-bold text-green-600">
              {announcements.filter(a => a.is_read).length}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
          <div className="flex items-center space-x-4">
            <span className="text-sm font-medium text-gray-700">Filter:</span>
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'all'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'unread'
                  ? 'bg-red-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Unread ({unreadCount})
            </button>
            <button
              onClick={() => setFilter('read')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === 'read'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Read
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
            <p className="text-gray-500">
              {filter === 'unread' 
                ? 'You have no unread announcements' 
                : filter === 'read'
                ? 'You have no read announcements'
                : 'You have no announcements yet'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAnnouncements.map((announcement) => (
              <div
                key={announcement.id}
                className={`bg-white rounded-lg shadow-sm border p-6 transition-shadow ${
                  announcement.is_read 
                    ? 'border-gray-200' 
                    : 'border-green-300 bg-green-50'
                } hover:shadow-md`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      {!announcement.is_read && (
                        <Circle className="w-5 h-5 text-green-600 fill-green-600" />
                      )}
                      {announcement.is_read && (
                        <CheckCircle2 className="w-5 h-5 text-gray-400" />
                      )}
                      <h3 className={`text-xl font-semibold ${announcement.is_read ? 'text-gray-700' : 'text-gray-900'}`}>
                        {announcement.title}
                      </h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getPriorityColor(announcement.priority)}`}>
                        {announcement.priority.toUpperCase()}
                      </span>
                    </div>
                    <div className="flex items-center space-x-4 text-sm text-gray-500 ml-8">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 mr-1" />
                        {formatDate(announcement.created_at)}
                      </div>
                      {announcement.created_by_profile && (
                        <div className="text-gray-600">
                          From: {announcement.created_by_profile.full_name}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className={`rounded-lg p-4 mb-4 ${announcement.is_read ? 'bg-gray-50' : 'bg-white'}`}>
                  <p className="text-gray-700 whitespace-pre-wrap">{announcement.message}</p>
                </div>
                {!announcement.is_read && (
                  <div className="flex justify-end">
                    <button
                      onClick={() => handleMarkAsRead(announcement.id)}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
                    >
                      Mark as Read
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </TenantDashboardLayout>
  );
};

export default TenantAnnouncements;


