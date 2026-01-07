'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAppDispatch } from '@/lib/store';
import { useAuth } from '@/hooks/useAuth';
import { logoutUser } from '@/lib/slices/userSlice';
import { toast } from 'react-hot-toast';
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  UserCheck,
  Wrench,
  Bell,
  Settings,
  LogOut,
  Megaphone,
  X,
} from 'lucide-react';

interface LandlordSidebarProps {
  isCollapsed?: boolean;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

const LandlordSidebar: React.FC<LandlordSidebarProps> = ({ 
  isCollapsed = false,
  isMobileOpen = false,
  onMobileClose
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const prevPathnameRef = useRef<string>(pathname);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const navigationItems = [
    {
      name: 'Dashboard',
      href: '/landlord/dashboard',
      icon: LayoutDashboard,
      active: pathname === '/landlord/dashboard'
    },
    {
      name: 'Properties',
      href: '/landlord/properties',
      icon: Building2,
      active: pathname.startsWith('/landlord/properties')
    },
    {
      name: 'Tenants',
      href: '/landlord/tenants',
      icon: Users,
      active: pathname.startsWith('/landlord/tenants')
    },
    {
      name: 'Payments',
      href: '/landlord/payments',
      icon: CreditCard,
      active: pathname.startsWith('/landlord/payments')
    },
    {
      name: 'Employees',
      href: '/landlord/employees',
      icon: UserCheck,
      active: pathname.startsWith('/landlord/employees')
    },
    {
      name: 'Maintenance',
      href: '/landlord/maintenance',
      icon: Wrench,
      active: pathname.startsWith('/landlord/maintenance')
    },
    {
      name: 'Utilities',
      href: '/landlord/utilities',
      icon: Bell,
      active: pathname.startsWith('/landlord/utilities')
    },
    {
      name: 'Announcements',
      href: '/landlord/announcements',
      icon: Megaphone,
      active: pathname.startsWith('/landlord/announcements')
    },
    {
      name: 'Settings',
      href: '/landlord/settings',
      icon: Settings,
      active: pathname.startsWith('/landlord/settings')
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
      <aside className={`bg-white border-r border-gray-200 h-[100dvh] lg:h-screen fixed lg:static left-0 top-0 z-50 transition-all duration-300 flex flex-col ${
        isCollapsed ? 'w-20' : 'w-64'
      } ${
        isMobileOpen 
          ? 'translate-x-0' 
          : '-translate-x-full lg:translate-x-0'
      }`}>
        {/* Header */}
        <div className="h-16 border-b border-gray-200 flex items-center justify-between px-4 flex-shrink-0">
          {!isCollapsed && (
            <h2 className="text-lg font-semibold text-gray-900">Landlord Dashboard</h2>
          )}
          {/* Mobile Close Button */}
          {isMobileOpen && (
            <button
              onClick={onMobileClose}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5 text-gray-600" />
            </button>
          )}
        </div>

      {/* Navigation - Scrollable */}
      <nav className="flex-1 px-4 py-6 overflow-y-auto pb-24">
        <ul className="space-y-2">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.name}>
                <Link
                  href={item.href}
                  className={`flex items-center px-3 py-2.5 rounded-lg transition-all duration-200 cursor-pointer ${
                    item.active
                      ? 'bg-gradient-to-r from-purple-600 to-purple-700 text-white shadow-lg'
                      : 'text-gray-600 hover:text-purple-600 hover:bg-purple-50'
                  }`}
                  onClick={() => {
                    // Close mobile menu on navigation
                    if (isMobileOpen && onMobileClose) {
                      onMobileClose();
                    }
                  }}
                >
                  <Icon className="w-5 h-5" />
                  {!isCollapsed && (
                    <span className="ml-3 font-medium">{item.name}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Profile and Sign Out Section - Fixed at bottom with safe area */}
      <div className="absolute bottom-0 left-0 right-0 px-4 pb-6 pb-safe bg-white border-t border-gray-100 lg:border-t-0">
        <div className="pt-4">
          {/* Profile Section */}
          <div className={`flex items-center px-3 py-2.5 mb-3 ${
            isCollapsed ? 'justify-center' : 'space-x-3'
          }`}>
            <div className="w-8 h-8 bg-gray-800 rounded-full flex items-center justify-center">
              <span className="text-white text-sm font-medium">
                {mounted && user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
              </span>
            </div>
            {!isCollapsed && (
              <span className="text-sm font-medium text-gray-700 truncate">
                {mounted && user?.full_name ? user.full_name : 'User'}
              </span>
            )}
          </div>
          
          {/* Sign Out Button */}
          <button
            onClick={handleSignOut}
            className={`flex items-center px-3 py-2.5 text-purple-600 hover:text-purple-700 hover:bg-purple-50 rounded transition-all duration-200 cursor-pointer w-full ${
              isCollapsed ? 'w-12 mx-auto' : ''
            }`}
          >
            <LogOut className="w-5 h-5" />
            {!isCollapsed && (
              <span className="ml-3 font-medium">Sign out</span>
            )}
          </button>
        </div>
      </div>
    </aside>
    </>
  );
};

export default LandlordSidebar;
