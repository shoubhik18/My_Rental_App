'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import TenantLoginModal from '@/components/auth/TenantLoginModal';
import LandlordLoginModal from '@/components/auth/LandlordLoginModal';

export default function LandingPage() {
  const router = useRouter();
  const [showTenantLogin, setShowTenantLogin] = useState(false);
  const [showLandlordLogin, setShowLandlordLogin] = useState(false);

  // If Supabase sends us back to the site root with #access_token in the URL,
  // immediately route to the reset password page to complete the flow.
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash || '';
      if (hash.includes('access_token') && hash.includes('refresh_token')) {
        router.replace(`/reset-password${hash}`);
      }
    }
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Hero Section - Responsive height */}
      <section className="relative min-h-[30vh] flex items-center justify-center overflow-hidden">
        {/* Background Image with Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-green-600">
          <div className="absolute inset-0 bg-black/20"></div>
          {/* Blurred apartment buildings background */}
          <div 
            className="absolute inset-0 bg-cover bg-center opacity-30 blur-sm"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 800'%3E%3Crect width='1200' height='800' fill='%23f8fafc'/%3E%3Cpath d='M0 600 L200 400 L400 500 L600 300 L800 450 L1000 350 L1200 500 L1200 800 L0 800 Z' fill='%23e2e8f0'/%3E%3Cpath d='M100 650 L300 450 L500 550 L700 350 L900 500 L1100 400 L1100 800 L100 800 Z' fill='%23cbd5e1'/%3E%3C/svg%3E")`
            }}
          ></div>
        </div>

        {/* Hero Content */}
        <div className="relative z-10 text-center text-white px-4">
          <h1 className="text-5xl md:text-6xl font-bold mb-3 tracking-tight">
            RentEasy
          </h1>
          <p className="text-lg md:text-xl font-medium opacity-90 max-w-2xl mx-auto">
            Modern rental management for the digital age
          </p>
        </div>
      </section>

      {/* Bottom Cards Section - Flexible height */}
      <section className="flex-1 bg-white px-4 py-8">
        <div className="max-w-6xl mx-auto flex flex-col">
          {/* Section Header */}
          <div className="text-center mb-8">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
              Choose Your Experience
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Select your role to access the right tools for you
            </p>
          </div>

          {/* Role Selection Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto mb-8">
            {/* Tenant Card */}
            <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
              <div className="p-6 flex flex-col">
                {/* Icon */}
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>

                {/* Content */}
                <div className="text-center mb-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">
                    I&apos;m a Tenant
                  </h3>
                  <p className="text-gray-600 text-sm leading-relaxed mb-4">
                    Pay rent, request maintenance, manage documents, and communicate with your landlord seamlessly.
                  </p>

                  {/* Features */}
                  <ul className="space-y-2 text-left text-sm">
                    <li className="flex items-center text-gray-700">
                      <div className="w-2 h-2 bg-blue-500 rounded-full mr-2"></div>
                      Easy rent payments
                    </li>
                    <li className="flex items-center text-gray-700">
                      <div className="w-2 h-2 bg-blue-500 rounded-full mr-2"></div>
                      Maintenance requests
                    </li>
                    <li className="flex items-center text-gray-700">
                      <div className="w-2 h-2 bg-blue-500 rounded-full mr-2"></div>
                      Document management
                    </li>
                  </ul>
                </div>

                {/* CTA Button */}
                <button
                  onClick={() => setShowTenantLogin(true)}
                  className="w-full bg-blue-600 text-white py-3 px-4 rounded-xl hover:bg-blue-700 transition-colors duration-200 font-semibold text-base flex items-center justify-center group cursor-pointer"
                >
                  Continue as Tenant
                  <svg className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </button>
                

              </div>
            </div>

            {/* Landlord Card */}
            <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
              <div className="p-6 flex flex-col">
                {/* Icon */}
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>

                {/* Content */}
                <div className="text-center mb-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">
                    I&apos;m a Landlord
                  </h3>
                  <p className="text-gray-600 text-sm leading-relaxed mb-4">
                    Manage properties, track rent payments, handle maintenance requests, and oversee tenant relationships.
                  </p>

                  {/* Features */}
                  <ul className="space-y-2 text-left text-sm">
                    <li className="flex items-center text-gray-700">
                      <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                      Property management
                    </li>
                    <li className="flex items-center text-gray-700">
                      <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                      Rent tracking
          </li>
                    <li className="flex items-center text-gray-700">
                      <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                      Tenant oversight
          </li>
                  </ul>
                </div>

                {/* CTA Button */}
                <button
                  onClick={() => setShowLandlordLogin(true)}
                  className="w-full bg-green-600 text-white py-3 px-4 rounded-xl hover:bg-green-700 transition-colors duration-200 font-semibold text-base flex items-center justify-center group cursor-pointer"
                >
                  Continue as Landlord
                  <svg className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Sign Up Section */}
          <div className="text-center mt-8 mb-8">
            <p className="text-gray-600 mb-4 text-sm md:text-base">
              Don&apos;t have an account yet?
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/signup/tenant"
                className="inline-flex items-center justify-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200 font-semibold text-sm md:text-base cursor-pointer"
              >
                Sign Up as Tenant
              </Link>
              <Link
                href="/signup/landlord"
                className="inline-flex items-center justify-center px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors duration-200 font-semibold text-sm md:text-base cursor-pointer"
              >
                Sign Up as Landlord
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Login Modals */}
      <TenantLoginModal 
        isOpen={showTenantLogin} 
        onClose={() => setShowTenantLogin(false)} 
      />
      <LandlordLoginModal 
        isOpen={showLandlordLogin} 
        onClose={() => setShowLandlordLogin(false)} 
      />
    </div>
  );
}
