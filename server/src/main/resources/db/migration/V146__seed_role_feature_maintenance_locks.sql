-- Seed the per-feature maintenance locks (Member + Content Manager).
-- The area locks are read lazily, so a missing row simply means "not locked",
-- but seeding them keeps the Admin lock console complete on first load.

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'MEMBER_DASHBOARD', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'MEMBER_DASHBOARD');

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'MEMBER_LIBRARY', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'MEMBER_LIBRARY');

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'MEMBER_FAVORITES', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'MEMBER_FAVORITES');

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'MEMBER_LEADERBOARD', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'MEMBER_LEADERBOARD');

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'MEMBER_FEEDBACK', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'MEMBER_FEEDBACK');

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'MEMBER_TRACKING', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'MEMBER_TRACKING');

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'CM_DASHBOARD', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'CM_DASHBOARD');

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'CM_DAILY_PLANS', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'CM_DAILY_PLANS');

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'CM_LIBRARY', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'CM_LIBRARY');

INSERT INTO maintenance_area_locks (area, locked)
SELECT 'CM_ADMIN_PORTAL', b'0'
WHERE NOT EXISTS (SELECT 1 FROM maintenance_area_locks WHERE area = 'CM_ADMIN_PORTAL');
