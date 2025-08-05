-- =====================================================
-- Rental Management App - Supabase Database Setup
-- =====================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- 1. APARTMENTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS apartments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    city TEXT,
    state TEXT,
    zip_code TEXT,
    phone TEXT,
    email TEXT,
    total_flats INTEGER DEFAULT 0,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 2. FLATS TABLE (Updated to match app schema)
-- =====================================================
CREATE TABLE IF NOT EXISTS flats (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    apartment_id UUID REFERENCES apartments(id) ON DELETE CASCADE,
    flat_number TEXT NOT NULL,
    floor INTEGER DEFAULT 1,
    bhk INTEGER DEFAULT 1,
    bedrooms INTEGER DEFAULT 1,
    bathrooms INTEGER DEFAULT 1,
    square_feet INTEGER DEFAULT 0,
    monthly_rent DECIMAL(10,2) DEFAULT 0,
    status TEXT CHECK (status IN ('occupied', 'vacant', 'maintenance')) DEFAULT 'vacant',
    description TEXT,
    tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 3. TENANTS TABLE (Updated to match app schema)
-- =====================================================
CREATE TABLE IF NOT EXISTS tenants (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    lease_start_date DATE,
    lease_end_date DATE,
    rent_amount DECIMAL(10,2) DEFAULT 0,
    status TEXT CHECK (status IN ('active', 'inactive', 'pending')) DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 4. PAYMENTS TABLE (Updated to match app schema)
-- =====================================================
CREATE TABLE IF NOT EXISTS payments (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    flat_id UUID REFERENCES flats(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    amount DECIMAL(10,2) NOT NULL,
    due_date DATE NOT NULL,
    payment_date DATE,
    payment_method TEXT CHECK (payment_method IN ('cash', 'bank_transfer', 'check', 'online')) DEFAULT 'bank_transfer',
    status TEXT CHECK (status IN ('paid', 'pending', 'overdue')) DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 5. INDEXES FOR BETTER PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_flats_apartment_id ON flats(apartment_id);
CREATE INDEX IF NOT EXISTS idx_flats_status ON flats(status);
CREATE INDEX IF NOT EXISTS idx_tenants_flat_id ON tenants(flat_id);
CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants(status);
CREATE INDEX IF NOT EXISTS idx_payments_flat_id ON payments(flat_id);
CREATE INDEX IF NOT EXISTS idx_payments_tenant_id ON payments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_due_date ON payments(due_date);

-- =====================================================
-- 6. TRIGGERS FOR UPDATED_AT TIMESTAMP
-- =====================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for all tables
CREATE TRIGGER update_apartments_updated_at 
    BEFORE UPDATE ON apartments 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_flats_updated_at 
    BEFORE UPDATE ON flats 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenants_updated_at 
    BEFORE UPDATE ON tenants 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payments_updated_at 
    BEFORE UPDATE ON payments 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- 7. ROW LEVEL SECURITY (RLS) SETUP
-- =====================================================

-- Enable RLS on all tables
ALTER TABLE apartments ENABLE ROW LEVEL SECURITY;
ALTER TABLE flats ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 8. SECURITY POLICIES
-- =====================================================

-- For development/testing - allow all operations
-- In production, you should create more restrictive policies

-- Apartments policies
CREATE POLICY "Enable all operations for apartments" ON apartments
    FOR ALL USING (true);

-- Flats policies
CREATE POLICY "Enable all operations for flats" ON flats
    FOR ALL USING (true);

-- Tenants policies
CREATE POLICY "Enable all operations for tenants" ON tenants
    FOR ALL USING (true);

-- Payments policies
CREATE POLICY "Enable all operations for payments" ON payments
    FOR ALL USING (true);

-- =====================================================
-- 9. SAMPLE DATA (OPTIONAL - FOR TESTING)
-- =====================================================

-- Insert sample apartments
INSERT INTO apartments (name, address, city, state, zip_code, phone, email, total_flats, description) VALUES 
('Sunset Apartments', '123 Sunset Blvd', 'Los Angeles', 'CA', '90210', '+1-555-0101', 'info@sunsetapts.com', 12, 'Luxury apartments with city views'),
('Ocean View Complex', '456 Ocean Drive', 'Miami', 'FL', '33139', '+1-555-0102', 'info@oceanview.com', 8, 'Beachfront apartments with ocean views'),
('Downtown Heights', '789 Main Street', 'New York', 'NY', '10001', '+1-555-0103', 'info@downtownheights.com', 15, 'Modern apartments in the heart of downtown');

-- Insert sample flats
INSERT INTO flats (apartment_id, flat_number, floor, bhk, bedrooms, bathrooms, square_feet, monthly_rent, status, description) VALUES 
((SELECT id FROM apartments WHERE name = 'Sunset Apartments'), '101', 1, 2, 2, 1, 800, 1200.00, 'occupied', '2BHK with balcony'),
((SELECT id FROM apartments WHERE name = 'Sunset Apartments'), '103', 1, 3, 3, 2, 1200, 1800.00, 'occupied', '3BHK family unit'),
((SELECT id FROM apartments WHERE name = 'Sunset Apartments'), '105', 1, 1, 1, 1, 550, 850.00, 'occupied', '1BHK studio style'),
((SELECT id FROM apartments WHERE name = 'Sunset Apartments'), '201', 2, 2, 2, 1, 800, 1250.00, 'occupied', '2BHK with city view'),
((SELECT id FROM apartments WHERE name = 'Sunset Apartments'), '203', 2, 3, 3, 2, 1200, 1850.00, 'vacant', '3BHK premium unit'),
((SELECT id FROM apartments WHERE name = 'Ocean View Complex'), 'A101', 1, 2, 2, 1, 900, 1500.00, 'occupied', 'Ocean view 2BHK'),
((SELECT id FROM apartments WHERE name = 'Ocean View Complex'), 'A102', 1, 1, 1, 1, 600, 1000.00, 'vacant', 'Cozy 1BHK'),
((SELECT id FROM apartments WHERE name = 'Downtown Heights'), '501', 5, 3, 3, 2, 1400, 2200.00, 'maintenance', 'Luxury 3BHK');

-- Insert sample tenants
INSERT INTO tenants (name, email, phone, lease_start_date, lease_end_date, rent_amount, status) VALUES 
('John Doe', 'john.doe@email.com', '+1-555-0123', '2024-01-01', '2024-12-31', 1200.00, 'active'),
('Jane Smith', 'jane.smith@email.com', '+1-555-0124', '2024-02-01', '2025-01-31', 1800.00, 'active'),
('Mike Johnson', 'mike.johnson@email.com', '+1-555-0125', '2024-03-01', '2025-02-28', 850.00, 'active'),
('Sarah Wilson', 'sarah.wilson@email.com', '+1-555-0126', '2024-01-15', '2024-12-15', 1250.00, 'active'),
('David Brown', 'david.brown@email.com', '+1-555-0127', '2024-02-15', '2025-02-14', 1500.00, 'active');

-- Update flat occupancy and tenant_id
UPDATE flats SET tenant_id = (SELECT id FROM tenants WHERE name = 'John Doe'), status = 'occupied' WHERE flat_number = '101';
UPDATE flats SET tenant_id = (SELECT id FROM tenants WHERE name = 'Jane Smith'), status = 'occupied' WHERE flat_number = '103';
UPDATE flats SET tenant_id = (SELECT id FROM tenants WHERE name = 'Mike Johnson'), status = 'occupied' WHERE flat_number = '105';
UPDATE flats SET tenant_id = (SELECT id FROM tenants WHERE name = 'Sarah Wilson'), status = 'occupied' WHERE flat_number = '201';
UPDATE flats SET tenant_id = (SELECT id FROM tenants WHERE name = 'David Brown'), status = 'occupied' WHERE flat_number = 'A101';

-- Insert sample payments
INSERT INTO payments (flat_id, tenant_id, amount, due_date, payment_date, payment_method, status, notes) VALUES 
((SELECT id FROM flats WHERE flat_number = '101'), (SELECT id FROM tenants WHERE name = 'John Doe'), 1200.00, '2024-01-01', '2024-01-01', 'bank_transfer', 'paid', 'First month rent'),
((SELECT id FROM flats WHERE flat_number = '101'), (SELECT id FROM tenants WHERE name = 'John Doe'), 1200.00, '2024-02-01', '2024-02-01', 'bank_transfer', 'paid', 'February rent'),
((SELECT id FROM flats WHERE flat_number = '101'), (SELECT id FROM tenants WHERE name = 'John Doe'), 1200.00, '2024-03-01', NULL, 'bank_transfer', 'pending', 'March rent'),
((SELECT id FROM flats WHERE flat_number = '103'), (SELECT id FROM tenants WHERE name = 'Jane Smith'), 1800.00, '2024-02-01', '2024-02-01', 'bank_transfer', 'paid', 'First month rent'),
((SELECT id FROM flats WHERE flat_number = '103'), (SELECT id FROM tenants WHERE name = 'Jane Smith'), 1800.00, '2024-03-01', NULL, 'bank_transfer', 'pending', 'March rent'),
((SELECT id FROM flats WHERE flat_number = '105'), (SELECT id FROM tenants WHERE name = 'Mike Johnson'), 850.00, '2024-03-01', '2024-03-01', 'cash', 'paid', 'First month rent'),
((SELECT id FROM flats WHERE flat_number = '201'), (SELECT id FROM tenants WHERE name = 'Sarah Wilson'), 1250.00, '2024-01-15', '2024-01-15', 'bank_transfer', 'paid', 'First month rent'),
((SELECT id FROM flats WHERE flat_number = '201'), (SELECT id FROM tenants WHERE name = 'Sarah Wilson'), 1250.00, '2024-02-15', NULL, 'bank_transfer', 'overdue', 'February rent'),
((SELECT id FROM flats WHERE flat_number = 'A101'), (SELECT id FROM tenants WHERE name = 'David Brown'), 1500.00, '2024-02-15', '2024-02-15', 'online', 'paid', 'First month rent');

-- =====================================================
-- 10. VIEWS FOR COMMON QUERIES
-- =====================================================

-- View for flat details with apartment info
CREATE OR REPLACE VIEW flat_details AS
SELECT 
    f.id,
    f.flat_number,
    f.floor,
    f.bhk,
    f.bedrooms,
    f.bathrooms,
    f.square_feet,
    f.monthly_rent,
    f.status,
    f.description,
    f.tenant_id,
    a.name as apartment_name,
    a.address as apartment_address,
    t.name as tenant_name
FROM flats f
JOIN apartments a ON f.apartment_id = a.id
LEFT JOIN tenants t ON f.tenant_id = t.id;

-- View for tenant details with flat info
CREATE OR REPLACE VIEW tenant_details AS
SELECT 
    t.id,
    t.name,
    t.email,
    t.phone,
    t.lease_start_date,
    t.lease_end_date,
    t.rent_amount,
    t.status,
    f.flat_number,
    f.monthly_rent,
    a.name as apartment_name
FROM tenants t
LEFT JOIN flats f ON t.flat_id = f.id
LEFT JOIN apartments a ON f.apartment_id = a.id;

-- View for payment summary
CREATE OR REPLACE VIEW payment_summary AS
SELECT 
    p.id,
    p.amount,
    p.payment_date,
    p.due_date,
    p.status,
    p.payment_method,
    p.notes,
    t.name as tenant_name,
    f.flat_number,
    a.name as apartment_name
FROM payments p
JOIN tenants t ON p.tenant_id = t.id
JOIN flats f ON p.flat_id = f.id
JOIN apartments a ON f.apartment_id = a.id;

-- =====================================================
-- 11. FUNCTIONS FOR COMMON OPERATIONS
-- =====================================================

-- Drop existing functions if they exist
DROP FUNCTION IF EXISTS get_apartment_stats(UUID);
DROP FUNCTION IF EXISTS get_tenant_payments(UUID);

-- Function to get apartment statistics
CREATE OR REPLACE FUNCTION get_apartment_stats(apartment_uuid UUID)
RETURNS TABLE(
    total_flats INTEGER,
    occupied_flats INTEGER,
    vacant_flats INTEGER,
    maintenance_flats INTEGER,
    total_rent DECIMAL(10,2)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(f.id)::INTEGER as total_flats,
        COUNT(CASE WHEN f.status = 'occupied' THEN 1 END)::INTEGER as occupied_flats,
        COUNT(CASE WHEN f.status = 'vacant' THEN 1 END)::INTEGER as vacant_flats,
        COUNT(CASE WHEN f.status = 'maintenance' THEN 1 END)::INTEGER as maintenance_flats,
        COALESCE(SUM(f.monthly_rent), 0) as total_rent
    FROM flats f
    WHERE f.apartment_id = apartment_uuid;
END;
$$ LANGUAGE plpgsql;

-- Function to get tenant payment history
CREATE OR REPLACE FUNCTION get_tenant_payments(tenant_uuid UUID)
RETURNS TABLE(
    payment_id UUID,
    amount DECIMAL(10,2),
    payment_date DATE,
    due_date DATE,
    status TEXT,
    payment_method TEXT,
    notes TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.amount,
        p.payment_date,
        p.due_date,
        p.status,
        p.payment_method,
        p.notes
    FROM payments p
    WHERE p.tenant_id = tenant_uuid
    ORDER BY p.payment_date DESC;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- COMPLETION MESSAGE
-- =====================================================

-- This script has successfully set up your rental management database!
-- 
-- Tables created:
-- - apartments
-- - flats (updated schema)
-- - tenants (updated schema)  
-- - payments (updated schema)
--
-- Features included:
-- - Foreign key relationships with CASCADE deletes
-- - Automatic updated_at timestamps
-- - Row Level Security (RLS) enabled
-- - Performance indexes
-- - Sample data for testing
-- - Useful views and functions
--
-- Next steps:
-- 1. Execute this SQL in your Supabase SQL editor
-- 2. Copy your Supabase URL and anon key to .env.local
-- 3. Run: npm install
-- 4. Run: npm run dev
-- 5. Start using your rental management app! 