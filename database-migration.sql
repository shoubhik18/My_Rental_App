-- =====================================================
-- Migration: Implement Bidirectional Tenant-Flat Relationship
-- =====================================================

-- =====================================================
-- 1. Add missing columns to apartments table
-- =====================================================

-- Add missing columns to apartments table
ALTER TABLE apartments 
ADD COLUMN IF NOT EXISTS city TEXT,
ADD COLUMN IF NOT EXISTS state TEXT,
ADD COLUMN IF NOT EXISTS zip_code TEXT,
ADD COLUMN IF NOT EXISTS phone TEXT,
ADD COLUMN IF NOT EXISTS email TEXT,
ADD COLUMN IF NOT EXISTS description TEXT;

-- Update existing sample data with the new fields
UPDATE apartments 
SET 
    city = 'Los Angeles',
    state = 'CA', 
    zip_code = '90210',
    phone = '+1-555-0101',
    email = 'info@sunsetapts.com',
    description = 'Luxury apartments with city views'
WHERE name = 'Sunset Apartments';

UPDATE apartments 
SET 
    city = 'Miami',
    state = 'FL', 
    zip_code = '33139',
    phone = '+1-555-0102',
    email = 'info@oceanview.com',
    description = 'Beachfront apartments with ocean views'
WHERE name = 'Ocean View Complex';

UPDATE apartments 
SET 
    city = 'New York',
    state = 'NY', 
    zip_code = '10001',
    phone = '+1-555-0103',
    email = 'info@downtownheights.com',
    description = 'Modern apartments in the heart of downtown'
WHERE name = 'Downtown Heights';

-- =====================================================
-- 2. Fix circular dependency by removing flat_id from tenants
-- =====================================================

-- Remove flat_id column from tenants table if it exists
ALTER TABLE tenants DROP COLUMN IF EXISTS flat_id;

-- =====================================================
-- 3. Add missing foreign key constraint for flats.tenant_id
-- =====================================================

-- Add foreign key constraint for tenant_id in flats table
ALTER TABLE flats 
ADD CONSTRAINT IF NOT EXISTS flats_tenant_id_fkey 
FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL;

-- =====================================================
-- 4. Update existing tenant data to remove flat_id references
-- =====================================================

-- Clear any existing flat_id references in tenants table
UPDATE tenants SET flat_id = NULL WHERE flat_id IS NOT NULL;

-- =====================================================
-- 5. Create Functions for Automatic Status Management
-- =====================================================

-- Function to update flat status based on tenant assignment
CREATE OR REPLACE FUNCTION update_flat_status_on_tenant_change()
RETURNS TRIGGER AS $$
BEGIN
    -- If tenant_id is being set (not null)
    IF NEW.tenant_id IS NOT NULL THEN
        -- Update flat status to occupied
        UPDATE flats 
        SET status = 'occupied', updated_at = NOW()
        WHERE id = NEW.id;
    -- If tenant_id is being removed (set to null)
    ELSIF OLD.tenant_id IS NOT NULL AND NEW.tenant_id IS NULL THEN
        -- Update flat status to vacant
        UPDATE flats 
        SET status = 'vacant', updated_at = NOW()
        WHERE id = NEW.id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to update tenant status based on flat assignment
CREATE OR REPLACE FUNCTION update_tenant_status_on_flat_change()
RETURNS TRIGGER AS $$
BEGIN
    -- If flat is being assigned to a tenant
    IF NEW.tenant_id IS NOT NULL THEN
        -- Update tenant status to active
        UPDATE tenants 
        SET status = 'active', updated_at = NOW()
        WHERE id = NEW.tenant_id;
    -- If tenant is being removed from flat
    ELSIF OLD.tenant_id IS NOT NULL AND NEW.tenant_id IS NULL THEN
        -- Update tenant status to inactive
        UPDATE tenants 
        SET status = 'inactive', updated_at = NOW()
        WHERE id = OLD.tenant_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to handle tenant assignment from tenant side
CREATE OR REPLACE FUNCTION assign_tenant_to_flat(tenant_uuid UUID, flat_uuid UUID)
RETURNS VOID AS $$
BEGIN
    -- First, remove tenant from any existing flat
    UPDATE flats 
    SET tenant_id = NULL, status = 'vacant', updated_at = NOW()
    WHERE tenant_id = tenant_uuid;
    
    -- Then assign tenant to the new flat
    UPDATE flats 
    SET tenant_id = tenant_uuid, status = 'occupied', updated_at = NOW()
    WHERE id = flat_uuid;
    
    -- Update tenant status to active
    UPDATE tenants 
    SET status = 'active', updated_at = NOW()
    WHERE id = tenant_uuid;
END;
$$ LANGUAGE plpgsql;

-- Function to remove tenant from flat
CREATE OR REPLACE FUNCTION remove_tenant_from_flat(tenant_uuid UUID)
RETURNS VOID AS $$
BEGIN
    -- Update flat to vacant
    UPDATE flats 
    SET tenant_id = NULL, status = 'vacant', updated_at = NOW()
    WHERE tenant_id = tenant_uuid;
    
    -- Update tenant to inactive
    UPDATE tenants 
    SET status = 'inactive', updated_at = NOW()
    WHERE id = tenant_uuid;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 6. Create Triggers for Automatic Status Updates
-- =====================================================

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS trigger_update_flat_status ON flats;
DROP TRIGGER IF EXISTS trigger_update_tenant_status ON flats;

-- Create trigger for flat status updates
CREATE TRIGGER trigger_update_flat_status
    AFTER UPDATE OF tenant_id ON flats
    FOR EACH ROW
    EXECUTE FUNCTION update_flat_status_on_tenant_change();

-- Create trigger for tenant status updates
CREATE TRIGGER trigger_update_tenant_status
    AFTER UPDATE OF tenant_id ON flats
    FOR EACH ROW
    EXECUTE FUNCTION update_tenant_status_on_flat_change();

-- =====================================================
-- 7. Update Sample Data to Ensure Consistency
-- =====================================================

-- Ensure all occupied flats have tenant assignments
UPDATE flats 
SET status = 'occupied' 
WHERE tenant_id IS NOT NULL;

-- Ensure all vacant flats have no tenant assignments
UPDATE flats 
SET status = 'vacant', tenant_id = NULL 
WHERE tenant_id IS NULL;

-- Ensure all active tenants have flat assignments
UPDATE tenants 
SET status = 'active' 
WHERE id IN (SELECT tenant_id FROM flats WHERE tenant_id IS NOT NULL);

-- Ensure all inactive tenants have no flat assignments
UPDATE tenants 
SET status = 'inactive' 
WHERE id NOT IN (SELECT tenant_id FROM flats WHERE tenant_id IS NOT NULL);

-- Update the default status for new tenants to be inactive
ALTER TABLE tenants ALTER COLUMN status SET DEFAULT 'inactive';

-- =====================================================
-- 8. Create Views for Easy Data Access
-- =====================================================

-- View for flat details with tenant info
CREATE OR REPLACE VIEW flat_details_with_tenant AS
SELECT 
    f.id,
    f.flat_number,
    f.floor,
    f.bhk,
    f.bedrooms,
    f.bathrooms,
    f.square_feet,
    f.monthly_rent,
    f.status as flat_status,
    f.description,
    f.tenant_id,
    a.name as apartment_name,
    a.address as apartment_address,
    t.name as tenant_name,
    t.email as tenant_email,
    t.phone as tenant_phone,
    t.status as tenant_status
FROM flats f
JOIN apartments a ON f.apartment_id = a.id
LEFT JOIN tenants t ON f.tenant_id = t.id;

-- View for tenant details with flat info
CREATE OR REPLACE VIEW tenant_details_with_flat AS
SELECT 
    t.id,
    t.name,
    t.email,
    t.phone,
    t.lease_start_date,
    t.lease_end_date,
    t.rent_amount,
    t.status as tenant_status,
    f.id as flat_id,
    f.flat_number,
    f.monthly_rent,
    f.status as flat_status,
    a.name as apartment_name
FROM tenants t
LEFT JOIN flats f ON t.id = f.tenant_id
LEFT JOIN apartments a ON f.apartment_id = a.id;

-- =====================================================
-- Migration Complete!
-- =====================================================
-- 
-- ✅ Bidirectional tenant-flat relationship implemented
-- ✅ Automatic status synchronization
-- ✅ Triggers for real-time updates
-- ✅ Helper functions for manual operations
-- ✅ Views for easy data access
-- ✅ Sample data consistency ensured
--
-- Features:
-- - When tenant assigned to flat → flat becomes occupied, tenant becomes active
-- - When tenant removed from flat → flat becomes vacant, tenant becomes inactive
-- - Status updates happen automatically via triggers
-- - Helper functions for manual tenant-flat assignments
-- - Views for easy data access with joined information
--
-- The frontend can now:
-- 1. Assign tenants to flats and see automatic status updates
-- 2. Remove tenants from flats and see automatic status updates
-- 3. Create flats without tenants (vacant by default)
-- 4. Create tenants without flats (inactive by default)
-- 5. Use the helper functions for complex operations 