'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import LandlordSidebar from './LandlordSidebar';
import { Bell, X, Menu } from 'lucide-react';

interface FlatRequest {
  flat_id: string;
  flat_number: string;
  request_date: string;
  request_status: string;
  apartment: {
    id: string;
    name: string;
    full_address: string;
  };
  tenant: {
    id: string;
    full_name: string;
    email: string;
    phone_number: string;
  };
}

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data: {
    flat_id?: string;
    flat_number?: string;
    apartment_id?: string;
    apartment_name?: string;
    tenant_id?: string;
    tenant_name?: string;
  };
  is_read: boolean;
  created_at: string;
}

interface LandlordDashboardLayoutProps {
  children: React.ReactNode;
}

const LandlordDashboardLayout: React.FC<LandlordDashboardLayoutProps> = ({ children }) => {
  const router = useRouter();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [flatRequests, setFlatRequests] = useState<FlatRequest[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const toggleSidebar = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  const fetchFlatRequests = useCallback(async () => {
    if (!user || (user.user_type !== 'landlord' && user.user_type !== 'admin')) return;
    
    try {
      setLoadingRequests(true);
      const response = await fetch(`/api/flats/requests/landlord?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();
      
      if (response.ok) {
        setFlatRequests(data.requests || []);
      }
    } catch (error) {
      console.error('Error fetching flat requests:', error);
    } finally {
      setLoadingRequests(false);
    }
  }, [user]);

  const fetchNotifications = useCallback(async () => {
    if (!user || (user.user_type !== 'landlord' && user.user_type !== 'admin')) return;
    
    try {
      setLoadingNotifications(true);
      const response = await fetch(`/api/notifications?user_id=${user.id}&type=flat_request&is_read=false`);
      const data = await response.json();
      
      if (response.ok) {
        setNotifications(data.notifications || []);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoadingNotifications(false);
    }
  }, [user]);

  const fetchAll = useCallback(async () => {
    await Promise.all([fetchFlatRequests(), fetchNotifications()]);
  }, [fetchFlatRequests, fetchNotifications]);

  useEffect(() => {
    if (mounted && user) {
      fetchAll();
      // Refresh requests every 30 seconds
      const interval = setInterval(fetchAll, 30000);
      
      // Listen for flat request updates
      const handleRequestUpdate = () => {
        fetchAll();
      };
      window.addEventListener('flat-request-updated', handleRequestUpdate);
      
      return () => {
        clearInterval(interval);
        window.removeEventListener('flat-request-updated', handleRequestUpdate);
      };
    }
  }, [mounted, user, fetchAll]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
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

  const handleRequestClick = (apartmentId: string, flatId: string) => {
    setShowNotifications(false);
    router.push(`/landlord/properties/${apartmentId}/flats/${flatId}`);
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
        fetchAll();
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const formatNotificationDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInHours < 48) return 'Yesterday';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // Calculate total unread count (flat requests + notifications)
  const totalUnreadCount = flatRequests.length + notifications.filter(n => !n.is_read).length;

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <LandlordSidebar 
        isCollapsed={isSidebarCollapsed} 
        isMobileOpen={isMobileMenuOpen}
        onMobileClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden lg:ml-0">
        {/* Header - Fixed */}
        <header className="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-4 sm:px-6 flex-shrink-0 sticky top-0 z-30">
          <div className="flex items-center space-x-4">
            {/* Hamburger Menu Button (Mobile) */}
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <Menu className="w-6 h-6 text-gray-600" />
            </button>
            {/* Desktop Toggle Button */}
            <button
              onClick={toggleSidebar}
              className="hidden lg:block p-2 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>

          {/* Right side - Notifications and Profile */}
          <div className="flex items-center space-x-4">
            {/* Notifications */}
            <div className="relative" ref={notificationRef}>
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer relative"
              >
                <Bell className="w-5 h-5 text-gray-600" />
                {/* Notification badge */}
                {totalUnreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
                    {totalUnreadCount > 9 ? '9+' : totalUnreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-gray-900">Flat Requests</h3>
                    <button
                      onClick={() => setShowNotifications(false)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="overflow-y-auto flex-1">
                    {loadingRequests || loadingNotifications ? (
                      <div className="px-4 py-8 text-center text-gray-500 text-sm">Loading...</div>
                    ) : flatRequests.length === 0 && notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-gray-500 text-sm">No pending requests</div>
                    ) : (
                      <div className="divide-y divide-gray-200">
                        {/* Show notifications first (newest) */}
                        {notifications.map((notification) => (
                          <div
                            key={notification.id}
                            className="px-4 py-3 hover:bg-gray-50 transition-colors"
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex-1 min-w-0">
                                <h4 className="text-sm text-gray-900 font-medium mb-1">
                                  {notification.title}
                                </h4>
                                <p className="text-xs text-gray-600 mb-1">
                                  {notification.message}
                                </p>
                                {notification.data.flat_number && (
                                  <p className="text-xs text-gray-500 mb-1">
                                    Flat {notification.data.flat_number}
                                    {notification.data.apartment_name && ` • ${notification.data.apartment_name}`}
                                  </p>
                                )}
                                <p className="text-xs text-gray-400">
                                  {formatNotificationDate(notification.created_at)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2 mt-2">
                              {notification.data.apartment_id && notification.data.flat_id && (
                                <button
                                  onClick={() => {
                                    handleRequestClick(notification.data.apartment_id!, notification.data.flat_id!);
                                  }}
                                  className="text-xs bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded font-medium transition-colors"
                                >
                                  View
                                </button>
                              )}
                              <button
                                onClick={() => handleMarkNotificationAsRead(notification.id)}
                                className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                              >
                                Mark as read
                              </button>
                            </div>
                          </div>
                        ))}
                        {/* Show flat requests from API */}
                        {flatRequests.map((request) => (
                          <div
                            key={request.flat_id}
                            onClick={() => handleRequestClick(request.apartment.id, request.flat_id)}
                            className="px-4 py-3 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors"
                          >
                            <p className="text-sm text-gray-900 font-medium mb-1">
                              {request.tenant.full_name} requested
                            </p>
                            <p className="text-xs text-gray-600 mb-1">
                              Flat {request.flat_number} - {request.apartment.name}
                            </p>
                            <p className="text-xs text-gray-500">{formatDate(request.request_date)}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile */}
            <button className="p-2 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer">
              <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-medium">
                  {mounted && user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
                </span>
              </div>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </main>
        </div>
    </div>
  );
};

export default LandlordDashboardLayout;
