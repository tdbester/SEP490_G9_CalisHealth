-- V148: Phan biet admin tong (super admin) va admin phu.
--
-- Admin tong la tai khoan duoc seed san `admin@calishealth.com`. Cac tai khoan
-- ADMIN khac (duoc tao luc chay ung dung) mac dinh la admin phu.
-- Cờ nay dung de:
--   * cap them authority ROLE_SUPER_ADMIN cho JWT,
--   * chi admin tong duoc khoa/mo cong quan tri va tao admin phu,
--   * admin tong van dung-duoc API /api/admin/** khi cong quan tri dang khoa.

ALTER TABLE users
    ADD COLUMN is_super_admin BIT(1) NOT NULL DEFAULT b'0';

UPDATE users
SET is_super_admin = b'1'
WHERE email = 'admin@calishealth.com' AND role = 'ADMIN';
