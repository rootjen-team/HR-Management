-- Multi-tenant additive migration for existing single-tenant "Dine n Me" databases.
-- Run during a maintenance window after backup.
-- This script is additive: it adds tables/columns first, backfills, then
-- replaces uniqueness constraints. Review before running DROP INDEX steps.

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------------
-- 1. New platform tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `tenants` (
  `id` varchar(36) NOT NULL,
  `name` varchar(255) NOT NULL,
  `brand_name` varchar(255) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `mobile` varchar(20) DEFAULT NULL,
  `address` text,
  `theme_primary` varchar(7) NOT NULL DEFAULT '#16a34a',
  `theme_secondary` varchar(7) NOT NULL DEFAULT '#14532d',
  `status` enum('active','suspended','trial') NOT NULL DEFAULT 'active',
  `employee_no_prefix` varchar(20) NOT NULL DEFAULT 'DNME',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `tenants_slug_uidx` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `tenant_assets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `tenant_id` varchar(36) NOT NULL,
  `asset_type` enum('logo','splash','favicon') NOT NULL,
  `url` varchar(500) NOT NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `tenant_asset_uidx` (`tenant_id`,`asset_type`),
  KEY `tenant_assets_tenant_idx` (`tenant_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `tenant_features` (
  `id` int NOT NULL AUTO_INCREMENT,
  `tenant_id` varchar(36) NOT NULL,
  `feature_key` varchar(100) NOT NULL,
  `enabled` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `tenant_feature_uidx` (`tenant_id`,`feature_key`),
  KEY `tenant_features_tenant_idx` (`tenant_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `permissions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `key` varchar(100) NOT NULL,
  `label` varchar(255) NOT NULL,
  `category` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `permissions_key_uidx` (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `system_settings_defaults` (
  `key` varchar(100) NOT NULL,
  `value` text NOT NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------------
-- 2. Seed Dine n Me tenant (fixed UUID for deterministic backfill)
-- ---------------------------------------------------------------------------

INSERT IGNORE INTO `tenants`
  (`id`, `name`, `brand_name`, `slug`, `theme_primary`, `theme_secondary`, `status`, `employee_no_prefix`, `updated_at`)
VALUES
  ('00000000-0000-4000-8000-000000000001', 'Dine n Me', 'Dine n Me', 'dine', '#16a34a', '#14532d', 'active', 'DNME', NOW());

SET @dine_tenant_id = '00000000-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------------
-- 3. Add nullable tenant_id columns (additive)
-- ---------------------------------------------------------------------------

-- roles
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'roles' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `roles` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`, ADD COLUMN `is_system_role` tinyint(1) NOT NULL DEFAULT 0 AFTER `description`, ADD COLUMN `created_by` varchar(36) NULL AFTER `is_system_role`, ADD COLUMN `updated_at` datetime NULL AFTER `created_at`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- users
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `users` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- password_history
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'password_history' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `password_history` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- sections
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sections' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `sections` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- shifts
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shifts' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `shifts` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- staff
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'staff' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `staff` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- attendance
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'attendance' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `attendance` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- attendance_logs
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'attendance_logs' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `attendance_logs` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- system_settings
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'system_settings' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `system_settings` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- audit_logs
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'audit_logs' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `audit_logs` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`, ADD COLUMN `before_json` text NULL AFTER `details`, ADD COLUMN `after_json` text NULL AFTER `before_json`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- holidays
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'holidays' AND COLUMN_NAME = 'tenant_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `holidays` ADD COLUMN `tenant_id` varchar(36) NULL AFTER `id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- role_permissions.permission_id (keep permission_key for dual-write / compatibility)
SET @exists := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'role_permissions' AND COLUMN_NAME = 'permission_id');
SET @sql := IF(@exists = 0, 'ALTER TABLE `role_permissions` ADD COLUMN `permission_id` int NULL AFTER `role_id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- 4. Backfill tenant_id
-- ---------------------------------------------------------------------------

UPDATE `sections` SET `tenant_id` = @dine_tenant_id WHERE `tenant_id` IS NULL;
UPDATE `shifts` SET `tenant_id` = @dine_tenant_id WHERE `tenant_id` IS NULL;
UPDATE `staff` SET `tenant_id` = @dine_tenant_id WHERE `tenant_id` IS NULL;
UPDATE `attendance` SET `tenant_id` = @dine_tenant_id WHERE `tenant_id` IS NULL;
UPDATE `attendance_logs` SET `tenant_id` = @dine_tenant_id WHERE `tenant_id` IS NULL;
UPDATE `holidays` SET `tenant_id` = @dine_tenant_id WHERE `tenant_id` IS NULL;
UPDATE `system_settings` SET `tenant_id` = @dine_tenant_id WHERE `tenant_id` IS NULL;
UPDATE `audit_logs` SET `tenant_id` = @dine_tenant_id WHERE `tenant_id` IS NULL;
UPDATE `password_history` ph
  INNER JOIN `users` u ON u.id = ph.user_id
  SET ph.tenant_id = u.tenant_id
  WHERE ph.tenant_id IS NULL;

-- Super Admin stays platform-scoped; other users → Dine tenant
UPDATE `users` u
  INNER JOIN `roles` r ON r.id = u.role_id
  SET u.tenant_id = @dine_tenant_id
  WHERE u.tenant_id IS NULL AND r.name <> 'super_admin';

UPDATE `users` u
  INNER JOIN `roles` r ON r.id = u.role_id
  SET u.tenant_id = NULL
  WHERE r.name = 'super_admin';

-- Roles: keep super_admin global; attach admin/manager to Dine
UPDATE `roles` SET `tenant_id` = NULL, `is_system_role` = 1 WHERE `name` = 'super_admin';
UPDATE `roles` SET `tenant_id` = @dine_tenant_id, `is_system_role` = 1 WHERE `name` IN ('admin', 'manager') AND (`tenant_id` IS NULL OR `tenant_id` = @dine_tenant_id);

-- Copy settings into platform defaults
INSERT IGNORE INTO `system_settings_defaults` (`key`, `value`, `updated_at`)
SELECT `key`, `value`, NOW() FROM `system_settings` WHERE `tenant_id` = @dine_tenant_id;

-- ---------------------------------------------------------------------------
-- 5. Harden NOT NULL + composite uniques
-- WARNING: DROP INDEX steps are destructive to old global uniqueness.
-- Only run after verifying backfill counts (no NULL tenant_id on tenant-owned rows).
-- ---------------------------------------------------------------------------

-- Example verification queries (run manually before continuing):
-- SELECT COUNT(*) FROM staff WHERE tenant_id IS NULL;
-- SELECT COUNT(*) FROM sections WHERE tenant_id IS NULL;

-- ALTER TABLE `sections` MODIFY `tenant_id` varchar(36) NOT NULL;
-- ALTER TABLE `shifts` MODIFY `tenant_id` varchar(36) NOT NULL;
-- ALTER TABLE `staff` MODIFY `tenant_id` varchar(36) NOT NULL;
-- ALTER TABLE `attendance` MODIFY `tenant_id` varchar(36) NOT NULL;
-- ALTER TABLE `attendance_logs` MODIFY `tenant_id` varchar(36) NOT NULL;
-- ALTER TABLE `system_settings` MODIFY `tenant_id` varchar(36) NOT NULL;
-- ALTER TABLE `holidays` MODIFY `tenant_id` varchar(36) NOT NULL;

-- Then drop old unique indexes and add composites (names may vary by MySQL version):
-- ALTER TABLE `sections` DROP INDEX `name`;
-- ALTER TABLE `sections` ADD UNIQUE KEY `sections_tenant_name_uidx` (`tenant_id`,`name`);
-- ALTER TABLE `staff` DROP INDEX `employee_no`;
-- ALTER TABLE `staff` DROP INDEX `mobile`;
-- ALTER TABLE `staff` DROP INDEX `nic`;
-- ALTER TABLE `staff` ADD UNIQUE KEY `staff_tenant_employee_no_uidx` (`tenant_id`,`employee_no`);
-- ALTER TABLE `staff` ADD UNIQUE KEY `staff_tenant_mobile_uidx` (`tenant_id`,`mobile`);
-- ALTER TABLE `staff` ADD UNIQUE KEY `staff_tenant_nic_uidx` (`tenant_id`,`nic`);
-- ALTER TABLE `system_settings` DROP INDEX `key`;
-- ALTER TABLE `system_settings` ADD UNIQUE KEY `system_settings_tenant_key_uidx` (`tenant_id`,`key`);
-- ALTER TABLE `roles` DROP INDEX `name`;
-- ALTER TABLE `roles` ADD UNIQUE KEY `roles_tenant_name_uidx` (`tenant_id`,`name`);
-- ALTER TABLE `attendance` ADD UNIQUE KEY `attendance_tenant_staff_date_uidx` (`tenant_id`,`staff_id`,`date`);

SET FOREIGN_KEY_CHECKS = 1;

-- After running this migration:
-- 1. npm run db:seed   (fills permission catalog + default role permissions)
-- 2. Force re-login for all users (JWT payload shape changed)
-- 3. Review and uncomment harden/unique steps after verifying NULL counts are 0
