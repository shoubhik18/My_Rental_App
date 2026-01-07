'use client';

import { useState } from 'react';

export default function TestAPIs() {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string>('');

  const testTenantDetails = async () => {
    setLoading(true);
    setError('');
    setResponse(null);

    try {
      const response = await fetch('/api/tenants/your-tenant-id-here?user_id=your-user-id&user_type=landlord');
      const data = await response.json();
      setResponse(data);
    } catch (error: unknown) {
      setError((error as Error).message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const testTenantSignup = async () => {
    setLoading(true);
    setError('');
    setResponse(null);

    try {
      // Create a sample file for testing (in real app, this would be user-selected)
      const sampleFile = new File(['sample content'], 'test_id_proof.pdf', { type: 'application/pdf' });
      const secondaryFile = new File(['sample content'], 'test_secondary_id.pdf', { type: 'application/pdf' });

      const formData = new FormData();
      formData.append('email', 'test_tenant@example.com');
      formData.append('password', 'password123');
      formData.append('full_name', 'Test Tenant');
      formData.append('phone_number', '+91-9876543210');
      formData.append('whatsapp_number', '+91-9876543210');
      formData.append('user_type', 'tenant');
      formData.append('id_proof_name', 'Aadhar Card');
      formData.append('id_proof_file', sampleFile);
      formData.append('secondary_contact_name', 'Test Secondary');
      formData.append('secondary_contact_number', '+91-9876543211');
      formData.append('secondary_contact_email', 'secondary@example.com');
      formData.append('secondary_contact_id_proof_name', 'PAN Card');
      formData.append('secondary_contact_id_proof_file', secondaryFile);

      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      setResponse(data);

      if (!response.ok) {
        throw new Error(data.error || 'Signup failed');
      }

    } catch (error: unknown) {
      setError((error as Error).message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const testLandlordSignup = async () => {
    setLoading(true);
    setError('');
    setResponse(null);

    try {
      // Create a sample file for testing
      const sampleFile = new File(['sample content'], 'test_landlord_id.pdf', { type: 'application/pdf' });

      const formData = new FormData();
      formData.append('email', 'test_landlord@example.com');
      formData.append('password', 'password123');
      formData.append('full_name', 'Test Landlord');
      formData.append('phone_number', '+91-9876543220');
      formData.append('whatsapp_number', '+91-9876543220');
      formData.append('user_type', 'landlord');
      formData.append('id_proof_name', 'PAN Card');
      formData.append('id_proof_file', sampleFile);
      formData.append('bank_account_number', '1234567890');
      formData.append('bank_name', 'State Bank of India');
      formData.append('bank_ifsc', 'SBIN0001234');
      formData.append('account_holder_name', 'Test Landlord');

      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      setResponse(data);

      if (!response.ok) {
        throw new Error(data.error || 'Signup failed');
      }

    } catch (error: unknown) {
      setError((error as Error).message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const testLogin = async () => {
    setLoading(true);
    setError('');
    setResponse(null);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: 'test_tenant@example.com',
          password: 'password123'
        }),
      });

      const data = await response.json();
      setResponse(data);

      if (!response.ok) {
        throw new Error(data.error || 'Login failed');
      }

    } catch (error: unknown) {
      setError((error as Error).message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const testDocumentUpload = async () => {
    setLoading(true);
    setError('');
    setResponse(null);

    try {
      // Create a sample file for testing
      const sampleFile = new File(['sample content'], 'test_invoice.pdf', { type: 'application/pdf' });

      const formData = new FormData();
      formData.append('name', 'Test Payment Invoice');
      formData.append('type', 'payment_invoice');
      formData.append('document_file', sampleFile);
      formData.append('owner_id', 'test-user-id'); // This would be the actual user ID
      formData.append('entity_type', 'tenant');
      formData.append('entity_id', 'test-user-id');

      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      setResponse(data);

      if (!response.ok) {
        throw new Error(data.error || 'Document upload failed');
      }

    } catch (error: unknown) {
      setError((error as Error).message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            API Testing Dashboard
          </h1>
          <p className="text-gray-600">
            Test the Rental Management System APIs with file uploads
          </p>
        </div>

        <div className="bg-white shadow rounded-lg p-8 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Authentication APIs</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <button
              onClick={testTenantSignup}
              disabled={loading}
              className="bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Testing...' : 'Test Tenant Signup'}
            </button>

            <button
              onClick={testLandlordSignup}
              disabled={loading}
              className="bg-green-600 text-white py-3 px-6 rounded-lg hover:bg-green-700 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Testing...' : 'Test Landlord Signup'}
            </button>
          </div>

          <button
            onClick={testLogin}
            disabled={loading}
            className="w-full bg-purple-600 text-white py-3 px-6 rounded-lg hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Testing...' : 'Test Login'}
          </button>
        </div>

        <div className="bg-white shadow rounded-lg p-8 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Document Management APIs</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              onClick={testDocumentUpload}
              disabled={loading}
              className="bg-orange-600 text-white py-3 px-6 rounded-lg hover:bg-orange-700 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Testing...' : 'Test Document Upload'}
            </button>

            <button
              onClick={testTenantDetails}
              disabled={loading}
              className="bg-teal-600 text-white py-3 px-6 rounded-lg hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Testing...' : 'Test Tenant Details'}
            </button>
          </div>
        </div>

        {/* Response Display */}
        {response && (
          <div className="bg-white shadow rounded-lg p-8 mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">API Response</h2>
            <div className="bg-gray-100 p-4 rounded-lg">
              <pre className="text-sm text-gray-800 overflow-x-auto">
                {JSON.stringify(response, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="bg-white shadow rounded-lg p-8">
            <h2 className="text-xl font-semibold text-red-900 mb-4">Error</h2>
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          </div>
        )}

        {/* API Information */}
        <div className="bg-white shadow rounded-lg p-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">API Information</h2>
          
          <div className="space-y-4">
            <div>
              <h3 className="font-medium text-gray-900">Signup API</h3>
              <p className="text-sm text-gray-600">
                <strong>Endpoint:</strong> POST /api/auth/signup<br/>
                <strong>Content-Type:</strong> multipart/form-data<br/>
                <strong>File Uploads:</strong> ID proof documents (max 10MB, images/PDFs)<br/>
                <strong>Document Type:</strong> Automatically set to &apos;id_proof&apos; for signup
              </p>
            </div>

            <div>
              <h3 className="font-medium text-gray-900">Document Upload API</h3>
              <p className="text-sm text-gray-600">
                <strong>Endpoint:</strong> POST /api/documents/upload<br/>
                <strong>Content-Type:</strong> multipart/form-data<br/>
                <strong>Supported Types:</strong> id_proof, payment_invoice, lease_agreement<br/>
                <strong>File Size:</strong> Maximum 10MB<br/>
                <strong>File Formats:</strong> JPEG, PNG, WebP, PDF
              </p>
            </div>

            <div>
              <h3 className="font-medium text-gray-900">Storage</h3>
              <p className="text-sm text-gray-600">
                <strong>Platform:</strong> Supabase Storage<br/>
                <strong>Bucket:</strong> documents (private access)<br/>
                <strong>File Naming:</strong> {`{user_id}_{document_type}_{timestamp}.{extension}`}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
