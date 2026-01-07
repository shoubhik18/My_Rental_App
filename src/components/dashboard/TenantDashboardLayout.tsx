'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import TenantSidebar from './TenantSidebar';
import { Bell, User, Megaphone, X, DollarSign, CheckCircle2, XCircle, Menu } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';

interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: 'normal' | 'high' | 'urgent';
  created_at: string;
  is_read: boolean;
}

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data: {
    rent_amount?: number;
    remaining_amount?: number;
    total_paid?: number;
    flat_number?: string;
    apartment_name?: string;
    apartment_id?: string;
    due_date?: string;
    contract_id?: string;
    flat_id?: string;
  };
  is_read: boolean;
  created_at: string;
}

type NotificationItem = (Announcement & { itemType: 'announcement' }) | (Notification & { itemType: 'notification' });

interface TenantDashboardLayoutProps {
  children: React.ReactNode;
}

const TenantDashboardLayout: React.FC<TenantDashboardLayoutProps> = ({ children }) => {
  const [isSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const router = useRouter();
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch unread announcements
  const fetchAnnouncements = useCallback(async () => {
    if (!user || user.user_type !== 'tenant') return;

    try {
      const response = await fetch(`/api/announcements/tenant?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();

      if (response.ok) {
        const allAnnouncements = data.announcements || [];
        const unread = allAnnouncements.filter((a: Announcement) => !a.is_read);
        setAnnouncements(unread);
      }
    } catch (error) {
      console.error('Error fetching announcements:', error);
    }
  }, [user]);

  // Fetch notifications (rent reminders, etc.)
  const fetchNotifications = useCallback(async () => {
    if (!user || user.user_type !== 'tenant') return;

    try {
      const response = await fetch(`/api/notifications?user_id=${user.id}&is_read=false`);
      const data = await response.json();

      if (response.ok) {
        setNotifications(data.notifications || []);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  }, [user]);

  // Trigger rent reminder check and then fetch notifications
  const triggerRentReminderCheck = useCallback(async () => {
    if (!user || user.user_type !== 'tenant') return;

    try {
      setLoading(true);
      // First, trigger rent reminder check (creates notifications if needed, only on 5th and 10th)
      await fetch(`/api/notifications/rent-reminder?user_id=${user.id}`);
      // Then immediately fetch all notifications (including newly created ones)
      await Promise.all([fetchAnnouncements(), fetchNotifications()]);
    } catch (error) {
      console.error('Error in rent reminder check:', error);
    } finally {
      setLoading(false);
    }
  }, [user, fetchAnnouncements, fetchNotifications]);

  // Fetch all notifications and announcements
  const fetchAllNotifications = useCallback(async () => {
    if (!user || user.user_type !== 'tenant') return;

    try {
      setLoading(true);
      await Promise.all([fetchAnnouncements(), fetchNotifications()]);
    } catch (error) {
      console.error('Error fetching all notifications:', error);
    } finally {
      setLoading(false);
    }
  }, [user, fetchAnnouncements, fetchNotifications]);

  useEffect(() => {
    if (user && user.user_type === 'tenant') {
      // First load: trigger rent reminder check and fetch notifications immediately
      triggerRentReminderCheck();
      // Then refresh every 30 seconds (without triggering reminder check again)
      const interval = setInterval(fetchAllNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [user, triggerRentReminderCheck, fetchAllNotifications]);

  // Calculate total unread count
  useEffect(() => {
    const announcementUnread = announcements.filter(a => !a.is_read).length;
    const notificationUnread = notifications.filter(n => !n.is_read).length;
    setUnreadCount(announcementUnread + notificationUnread);
  }, [announcements, notifications]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  const handleMarkAnnouncementAsRead = async (announcementId: string) => {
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

      if (response.ok) {
        // Update local state
        setAnnouncements(prev => prev.filter(a => a.id !== announcementId));
        fetchAllNotifications();
      }
    } catch (error) {
      console.error('Error marking announcement as read:', error);
    }
  };

  const handleMarkNotificationAsRead = async (notificationId: string) => {
    if (!user) return;

    try {
      const response = await fetch(`/api/notifications/${notificationId}/read`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: user.id
        }),
      });

      if (response.ok) {
        // Update local state
        setNotifications(prev => prev.filter(n => n.id !== notificationId));
        fetchAllNotifications();
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInHours < 48) return 'Yesterday';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      default:
        return 'bg-blue-100 text-blue-800';
    }
  };

  // Combine and sort notifications and announcements
  const getAllNotifications = (): NotificationItem[] => {
    const announcementItems: NotificationItem[] = announcements.map(a => ({
      ...a,
      itemType: 'announcement' as const
    }));
    const notificationItems: NotificationItem[] = notifications.map(n => ({
      ...n,
      itemType: 'notification' as const
    }));
    
    const combined = [...announcementItems, ...notificationItems];
    // Sort by created_at, newest first
    return combined.sort((a, b) => {
      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();
      return dateB - dateA;
    }).slice(0, 5); // Show only latest 5
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <TenantSidebar 
        isCollapsed={isSidebarCollapsed} 
        isMobileOpen={isMobileMenuOpen}
        onMobileClose={() => setIsMobileMenuOpen(false)}
      />
      
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden lg:ml-0">
        {/* Top Header - Fixed */}
        <header className="bg-white shadow-sm border-b border-gray-200 px-4 sm:px-6 py-4 flex-shrink-0 sticky top-0 z-30">
          <div className="flex items-center justify-between">
            {/* Hamburger Menu Button (Mobile) */}
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <Menu className="w-6 h-6 text-gray-600" />
            </button>
            
            <div className="flex items-center space-x-4 ml-auto">
            {/* Notifications */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-0 right-0 w-5 h-5 bg-red-500 text-white text-xs font-semibold rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                    <h3 className="font-semibold text-gray-900">Notifications</h3>
                    <button
                      onClick={() => setShowNotifications(false)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="overflow-y-auto flex-1">
                    {loading ? (
                      <div className="px-4 py-8 text-center text-gray-500">Loading...</div>
                    ) : getAllNotifications().length === 0 ? (
                      <div className="px-4 py-8 text-center text-gray-500">
                        <Bell className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                        <p>No unread notifications</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-200">
                        {getAllNotifications().map((item) => {
                          if (item.itemType === 'announcement') {
                            return (
                              <div
                                key={item.id}
                                className="px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors"
                                onClick={() => {
                                  router.push('/tenant/announcements');
                                  setShowNotifications(false);
                                }}
                              >
                                <div className="flex items-start space-x-3 mb-2">
                                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                                    <Megaphone className="w-4 h-4 text-blue-600" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center space-x-2 mb-1">
                                      <h4 className="font-medium text-gray-900 text-sm line-clamp-1">
                                        {item.title}
                                      </h4>
                                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${getPriorityColor(item.priority)}`}>
                                        {item.priority}
                                      </span>
                                    </div>
                                    <p className="text-xs text-gray-600 line-clamp-2 mb-1">
                                      {item.message}
                                    </p>
                                    <p className="text-xs text-gray-400">
                                      {formatDate(item.created_at)}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMarkAnnouncementAsRead(item.id);
                                  }}
                                  className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                                >
                                  Mark as read
                                </button>
                              </div>
                            );
                          } else if (item.type === 'rent_reminder') {
                            // Rent reminder notification
                            return (
                              <div
                                key={item.id}
                                className="px-4 py-3 hover:bg-gray-50 transition-colors"
                              >
                                <div className="flex items-start space-x-3 mb-2">
                                  <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0">
                                    <DollarSign className="w-4 h-4 text-orange-600" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-medium text-gray-900 text-sm mb-1">
                                      {item.title}
                                    </h4>
                                    <p className="text-xs text-gray-600 mb-2">
                                      {item.message}
                                    </p>
                                    {item.data.flat_number && (
                                      <p className="text-xs text-gray-500 mb-1">
                                        Flat: {item.data.flat_number}
                                        {item.data.apartment_name && ` • ${item.data.apartment_name}`}
                                      </p>
                                    )}
                                    {item.data.remaining_amount !== undefined && item.data.remaining_amount > 0 && item.data.total_paid !== undefined && item.data.total_paid > 0 && (
                                      <p className="text-xs text-orange-600 mb-1 font-medium">
                                        Remaining: ₹{item.data.remaining_amount.toLocaleString()} (₹{item.data.total_paid.toLocaleString()} paid)
                                      </p>
                                    )}
                                    {item.data.due_date && (
                                      <p className="text-xs text-gray-500 mb-2">
                                        Due: {new Date(item.data.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                      </p>
                                    )}
                                    <div className="flex items-center space-x-2 mt-2">
                                      <button
                                        onClick={() => {
                                          router.push('/tenant/payments');
                                          setShowNotifications(false);
                                        }}
                                        className="text-xs bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded font-medium transition-colors"
                                      >
                                        Pay Now
                                      </button>
                                      <button
                                        onClick={() => handleMarkNotificationAsRead(item.id)}
                                        className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                                      >
                                        Mark as read
                                      </button>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1">
                                      {formatDate(item.created_at)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            );
                          } else if (item.type === 'flat_request_approved' || item.type === 'flat_request_rejected') {
                            // Flat request approval/rejection notification
                            const isApproved = item.type === 'flat_request_approved';
                            return (
                              <div
                                key={item.id}
                                className="px-4 py-3 hover:bg-gray-50 transition-colors"
                              >
                                <div className="flex items-start space-x-3 mb-2">
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                                    isApproved ? 'bg-green-100' : 'bg-red-100'
                                  }`}>
                                    {isApproved ? (
                                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                                    ) : (
                                      <XCircle className="w-4 h-4 text-red-600" />
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-medium text-gray-900 text-sm mb-1">
                                      {item.title}
                                    </h4>
                                    <p className="text-xs text-gray-600 mb-2">
                                      {item.message}
                                    </p>
                                    {item.data.flat_number && (
                                      <p className="text-xs text-gray-500 mb-1">
                                        Flat: {item.data.flat_number}
                                        {item.data.apartment_name && ` • ${item.data.apartment_name}`}
                                      </p>
                                    )}
                                    <div className="flex items-center space-x-2 mt-2">
                                      {isApproved && item.data.apartment_id && item.data.flat_id && (
                                        <button
                                          onClick={() => {
                                            router.push('/tenant/flat');
                                            setShowNotifications(false);
                                          }}
                                          className="text-xs bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded font-medium transition-colors"
                                        >
                                          View Flat
                                        </button>
                                      )}
                                      <button
                                        onClick={() => handleMarkNotificationAsRead(item.id)}
                                        className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                                      >
                                        Mark as read
                                      </button>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1">
                                      {formatDate(item.created_at)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            );
                          } else {
                            // Other notification types
                            return (
                              <div
                                key={item.id}
                                className="px-4 py-3 hover:bg-gray-50 transition-colors"
                              >
                                <div className="flex items-start space-x-3 mb-2">
                                  <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                                    <Bell className="w-4 h-4 text-gray-600" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-medium text-gray-900 text-sm mb-1">
                                      {item.title}
                                    </h4>
                                    <p className="text-xs text-gray-600 mb-2">
                                      {item.message}
                                    </p>
                                    <button
                                      onClick={() => handleMarkNotificationAsRead(item.id)}
                                      className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                                    >
                                      Mark as read
                                    </button>
                                    <p className="text-xs text-gray-400 mt-1">
                                      {formatDate(item.created_at)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            );
                          }
                        })}
                      </div>
                    )}
                  </div>

                  {getAllNotifications().length > 0 && (
                    <div className="px-4 py-3 border-t border-gray-200">
                      <button
                        onClick={() => {
                          router.push('/tenant/announcements');
                          setShowNotifications(false);
                        }}
                        className="w-full text-sm text-blue-600 hover:text-blue-700 font-medium text-center"
                      >
                        View all notifications
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            {/* User Profile */}
            <div className="flex items-center space-x-3 cursor-pointer">
              <div className="w-10 h-10 bg-purple-500 rounded-full flex items-center justify-center">
                <User className="w-6 h-6 text-white" />
              </div>
              </div>
            </div>
          </div>
        </header>

        {/* Dynamic Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default TenantDashboardLayout;
