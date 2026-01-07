-- =====================================================
-- CONTRACT PDF DOCUMENT MANAGEMENT - MIGRATION SCRIPT
-- =====================================================
-- Run this script to add contract PDF support to your existing database
-- Date: 2025-01-17

-- 1. Add signed_contract_document_id to tenant_contracts table
ALTER TABLE tenant_contracts 
ADD COLUMN IF NOT EXISTS signed_contract_document_id UUID REFERENCES documents(id) ON DELETE SET NULL;

-- 2. Update documents table to support 'contract' entity_type
-- First, drop the existing constraint if it exists
ALTER TABLE documents 
DROP CONSTRAINT IF EXISTS documents_entity_type_check;

-- Add the updated constraint with 'contract' included
ALTER TABLE documents 
ADD CONSTRAINT documents_entity_type_check 
CHECK (entity_type IN ('tenant', 'landlord', 'employee', 'flat', 'contract'));

-- 3. Add verification fields to documents table
ALTER TABLE documents 
ADD COLUMN IF NOT EXISTS verification_status TEXT CHECK (verification_status IN ('pending', 'approved', 'rejected')) DEFAULT NULL;

ALTER TABLE documents 
ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES user_profiles(id) ON DELETE SET NULL;

ALTER TABLE documents 
ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP WITH TIME ZONE;

-- 4. Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_documents_verification_status ON documents(verification_status);
-- Note: idx_documents_entity_type_entity_id may already exist from initial schema, but safe to create with IF NOT EXISTS
CREATE INDEX IF NOT EXISTS idx_documents_entity_type_entity_id ON documents(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_tenant_contracts_signed_document ON tenant_contracts(signed_contract_document_id);

-- 5. Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Tenants can view own contract documents" ON documents;
DROP POLICY IF EXISTS "Tenants can upload contract documents" ON documents;
DROP POLICY IF EXISTS "Landlords can view contract documents" ON documents;
DROP POLICY IF EXISTS "Landlords can verify contract documents" ON documents;

-- 6. Create RLS policies for contract documents
-- Allow tenants to view their contract documents
CREATE POLICY "Tenants can view own contract documents" ON documents 
FOR SELECT USING (
    entity_type = 'contract' 
    AND EXISTS (
        SELECT 1 FROM tenant_contracts tc 
        WHERE tc.id = entity_id::uuid 
        AND tc.tenant_id = auth.uid()::text::uuid
    )
);

-- Allow tenants to upload contract documents
CREATE POLICY "Tenants can upload contract documents" ON documents 
FOR INSERT WITH CHECK (
    entity_type = 'contract' 
    AND owner_id = auth.uid()::text::uuid
    AND EXISTS (
        SELECT 1 FROM tenant_contracts tc 
        WHERE tc.id = entity_id::uuid 
        AND tc.tenant_id = auth.uid()::text::uuid
    )
);

-- Allow landlords to view contract documents for their contracts
CREATE POLICY "Landlords can view contract documents" ON documents 
FOR SELECT USING (
    entity_type = 'contract' 
    AND EXISTS (
        SELECT 1 FROM tenant_contracts tc 
        WHERE tc.id = entity_id::uuid 
        AND tc.landlord_id = auth.uid()::text::uuid
    )
);

-- Allow landlords to update verification status
CREATE POLICY "Landlords can verify contract documents" ON documents 
FOR UPDATE USING (
    entity_type = 'contract' 
    AND EXISTS (
        SELECT 1 FROM tenant_contracts tc 
        WHERE tc.id = entity_id::uuid 
        AND tc.landlord_id = auth.uid()::text::uuid
    )
);

-- =====================================================
-- MIGRATION COMPLETE
-- =====================================================
-- Verify the changes:
-- SELECT column_name, data_type FROM information_schema.columns 
-- WHERE table_name = 'tenant_contracts' AND column_name = 'signed_contract_document_id';
-- 
-- SELECT column_name, data_type FROM information_schema.columns 
-- WHERE table_name = 'documents' AND column_name IN ('verification_status', 'verified_by', 'verified_at');

