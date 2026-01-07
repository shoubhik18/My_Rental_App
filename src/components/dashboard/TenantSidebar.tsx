'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  LayoutDashboard, 
  CreditCard, 
  Wrench, 
  Users, 
  User, 
  Settings, 
  LogOut,
  Home,
  Megaphone,
  X
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAppDispatch } from '@/lib/store';
import { logoutUser } from '@/lib/slices/userSlice';
import { toast } from 'react-hot-toast';
import { useAuth } from '@/hooks/useAuth';

interface TenantSidebarProps {
  isCollapsed?: boolean;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

const TenantSidebar: React.FC<TenantSidebarProps> = ({ 
  isCollapsed = false,
  isMobileOpen = false,
  onMobileClose
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const prevPathnameRef = useRef<string>(pathname);

  // Fetch unread announcements count
  const fetchUnreadCount = useCallback(async () => {
    if (!user || user.user_type !== 'tenant') return;

    try {
      const response = await fetch(`/api/announcements/tenant?user_id=${user.id}&user_type=${user.user_type}`);
      const data = await response.json();

      if (response.ok) {
        setUnreadCount(data.unread_count || 0);
      }
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  }, [user]);

  useEffect(() => {
    if (user && user.user_type === 'tenant') {
      fetchUnreadCount();
      // Refresh every 30 seconds
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => clearInterval(interval);
    }
  }, [user, fetchUnreadCount]);

  const handleSignOut = async () => {
    try {
      // Show loading toast
      const loadingToast = toast.loading('Signing out...');
      
      // Clear Redux state
      await dispatch(logoutUser());
      
      // Clear localStorage
      localStorage.removeItem('user');
      localStorage.removeItem('profile');
      
      // Dismiss loading toast and show success
      toast.dismiss(loadingToast);
      toast.success('Successfully signed out!');
      
      // Redirect to landing page
      router.push('/');
    } catch (error) {
      console.error('Error during signout:', error);
      toast.error('Error during signout. Please try again.');
      // Force redirect even if there's an error
      router.push('/');
    }
  };
  
  const menuItems = [
    {
      title: 'Dashboard',
      icon: LayoutDashboard,
      href: '/tenant/dashboard',
      active: pathname === '/tenant/dashboard'
    },
    {
      title: 'My Flat',
      icon: Home,
      href: '/tenant/flat',
      active: pathname === '/tenant/flat'
    },
    {
      title: 'Payments',
      icon: CreditCard,
      href: '/tenant/payments',
      active: pathname === '/tenant/payments'
    },
    {
      title: 'Maintenance',
      icon: Wrench,
      href: '/tenant/maintenance',
      active: pathname === '/tenant/maintenance'
    },
    {
      title: 'Announcements',
      icon: Megaphone,
      href: '/tenant/announcements',
      active: pathname.startsWith('/tenant/announcements'),
      badge: unreadCount
    },
    {
      title: 'Documents',
      icon: Users,
      href: '/tenant/documents',
      active: pathname === '/tenant/documents'
    },
    {
      title: 'Profile',
      icon: User,
      href: '/tenant/profile',
      active: pathname === '/tenant/profile'
    },
    {
      title: 'Settings',
      icon: Settings,
      href: '/tenant/settings',
      active: pathname === '/tenant/settings'
    }
  ];

  // Close sidebar on navigation (mobile only) - only when pathname actually changes
  useEffect(() => {
    // Only close if pathname actually changed (not on initial mount or when opening/closing)
    const pathnameChanged = pathname !== prevPathnameRef.current;
    
    if (pathnameChanged && isMobileOpen && onMobileClose) {
      // Pathname changed and sidebar is open - close it
      prevPathnameRef.current = pathname;
      onMobileClose();
    } else if (pathnameChanged) {
      // Pathname changed but sidebar is closed - just update ref
      prevPathnameRef.current = pathname;
    }
    // If pathname didn't change, don't do anything (prevents closing when opening)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]); // Only depend on pathname - we intentionally don't want to react to isMobileOpen changes

  // Prevent body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMobileOpen]);

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/70 z-40 lg:hidden"
          onClick={onMobileClose}
        />
      )}
      
      {/* Sidebar */}
      <div className={`bg-white text-gray-900 h-[100dvh] lg:h-screen transition-all duration-300 ease-in-out fixed lg:static z-50 flex flex-col ${
        isCollapsed ? 'w-20' : 'w-64'
      } ${
        isMobileOpen 
          ? 'translate-x-0' 
          : '-translate-x-full lg:translate-x-0'
      }`}>
        {/* Mobile Close Button */}
        <div className="lg:hidden flex items-center justify-between px-4 py-4 border-b border-gray-200 flex-shrink-0">
          <h2 className="text-lg font-semibold text-gray-900">Menu</h2>
          <button
            onClick={onMobileClose}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Navigation Menu - Scrollable */}
        <nav className="mt-10 px-4 flex-1 overflow-y-auto pb-24">
        <ul className="space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2.5 rounded transition-all duration-200 cursor-pointer ${
                    item.active
                      ? 'bg-gradient-to-r from-blue-500 to-blue-700 text-white shadow-lg'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                  onClick={() => {
                    // Close mobile menu on navigation
                    if (isMobileOpen && onMobileClose) {
                      onMobileClose();
                    }
                  }}
                >
                  <div className="flex items-center">
                    <Icon className={`w-5 h-5 ${
                      item.active ? 'text-white' : 'text-gray-400'
                    }`} />
                    {!isCollapsed && (
                      <span className={`ml-3 font-medium ${
                        item.active ? 'text-white' : 'text-gray-600'
                      }`}>
                        {item.title}
                      </span>
                    )}
                  </div>
                  {!isCollapsed && item.badge && item.badge > 0 && (
                    <span className={`ml-2 px-2 py-0.5 rounded-full text-xs font-semibold ${
                      item.active 
                        ? 'bg-white text-blue-600' 
                        : 'bg-red-500 text-white'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Sign Out Section - Fixed at bottom with safe area */}
      <div className="absolute bottom-0 left-0 right-0 px-4 pb-6 pb-safe bg-white border-t border-gray-100 lg:border-t-0">
        <div className="pt-4">
          <button 
            onClick={handleSignOut}
            className={`flex items-center px-3 py-2.5 text-blue-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-all duration-200 cursor-pointer w-full ${
              isCollapsed ? 'w-12 mx-auto' : ''
            }`}
          >
            <LogOut className="w-5 h-5" />
            {!isCollapsed && (
              <span className="ml-3">Sign out</span>
            )}
          </button>
        </div>
      </div>
    </div>
    </>
  );
};

export default TenantSidebar;
