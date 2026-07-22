CREATE TABLE `attendance` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`staff_id` varchar(36) NOT NULL,
	`date` date NOT NULL,
	`check_in` datetime,
	`check_out` datetime,
	`status` enum('present','absent','late','working','checked_out','leave') NOT NULL DEFAULT 'absent',
	`manual` boolean NOT NULL DEFAULT false,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime,
	CONSTRAINT `attendance_id` PRIMARY KEY(`id`),
	CONSTRAINT `attendance_tenant_staff_date_uidx` UNIQUE(`tenant_id`,`staff_id`,`date`)
);
--> statement-breakpoint
CREATE TABLE `attendance_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`attendance_id` int NOT NULL,
	`staff_id` varchar(36) NOT NULL,
	`action` enum('check_in','check_out','manual_edit') NOT NULL,
	`performed_by` varchar(36),
	`reason` text,
	`metadata` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `attendance_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36),
	`user_id` varchar(36),
	`action` varchar(100) NOT NULL,
	`entity` varchar(100),
	`entity_id` varchar(100),
	`details` text,
	`before_json` text,
	`after_json` text,
	`ip_address` varchar(45),
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `holidays` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`date` date NOT NULL,
	`description` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `holidays_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36),
	`user_id` varchar(36) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `password_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `permissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(100) NOT NULL,
	`label` varchar(255) NOT NULL,
	`category` varchar(100) NOT NULL,
	CONSTRAINT `permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `permissions_key_uidx` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`role_id` int NOT NULL,
	`permission_id` int NOT NULL,
	`permission_key` varchar(100) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `role_permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `role_permission_uidx` UNIQUE(`role_id`,`permission_id`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36),
	`name` varchar(50) NOT NULL,
	`description` text,
	`is_system_role` boolean NOT NULL DEFAULT false,
	`created_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime,
	CONSTRAINT `roles_id` PRIMARY KEY(`id`),
	CONSTRAINT `roles_tenant_name_uidx` UNIQUE(`tenant_id`,`name`)
);
--> statement-breakpoint
CREATE TABLE `sections` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL,
	`description` text,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime,
	CONSTRAINT `sections_id` PRIMARY KEY(`id`),
	CONSTRAINT `sections_tenant_name_uidx` UNIQUE(`tenant_id`,`name`)
);
--> statement-breakpoint
CREATE TABLE `shifts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL,
	`start_time` time NOT NULL,
	`end_time` time NOT NULL,
	`grace_period_minutes` int NOT NULL DEFAULT 15,
	`late_threshold_minutes` int NOT NULL DEFAULT 30,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime,
	CONSTRAINT `shifts_id` PRIMARY KEY(`id`),
	CONSTRAINT `shifts_tenant_name_uidx` UNIQUE(`tenant_id`,`name`)
);
--> statement-breakpoint
CREATE TABLE `staff` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`employee_no` varchar(50) NOT NULL,
	`first_name` varchar(100) NOT NULL,
	`last_name` varchar(100) NOT NULL,
	`full_name` varchar(255) NOT NULL,
	`mobile` varchar(20) NOT NULL,
	`nic` varchar(20) NOT NULL,
	`gender` enum('male','female','other') NOT NULL,
	`section_id` int,
	`designation` varchar(100),
	`shift_start_time` time,
	`shift_end_time` time,
	`default_shift_id` int,
	`status` enum('active','inactive') NOT NULL DEFAULT 'active',
	`qr_code` text,
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime,
	CONSTRAINT `staff_id` PRIMARY KEY(`id`),
	CONSTRAINT `staff_tenant_employee_no_uidx` UNIQUE(`tenant_id`,`employee_no`),
	CONSTRAINT `staff_tenant_mobile_uidx` UNIQUE(`tenant_id`,`mobile`),
	CONSTRAINT `staff_tenant_nic_uidx` UNIQUE(`tenant_id`,`nic`)
);
--> statement-breakpoint
CREATE TABLE `system_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`key` varchar(100) NOT NULL,
	`value` text NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `system_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `system_settings_tenant_key_uidx` UNIQUE(`tenant_id`,`key`)
);
--> statement-breakpoint
CREATE TABLE `system_settings_defaults` (
	`key` varchar(100) NOT NULL,
	`value` text NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `system_settings_defaults_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `tenant_assets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`asset_type` enum('logo','splash','favicon') NOT NULL,
	`url` varchar(500) NOT NULL,
	`updated_at` datetime NOT NULL,
	CONSTRAINT `tenant_assets_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenant_asset_uidx` UNIQUE(`tenant_id`,`asset_type`)
);
--> statement-breakpoint
CREATE TABLE `tenant_features` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`feature_key` varchar(100) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	CONSTRAINT `tenant_features_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenant_feature_uidx` UNIQUE(`tenant_id`,`feature_key`)
);
--> statement-breakpoint
CREATE TABLE `tenants` (
	`id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`brand_name` varchar(255) NOT NULL,
	`slug` varchar(100) NOT NULL,
	`mobile` varchar(20),
	`address` text,
	`theme_primary` varchar(7) NOT NULL DEFAULT '#16a34a',
	`theme_secondary` varchar(7) NOT NULL DEFAULT '#14532d',
	`status` enum('active','suspended','trial') NOT NULL DEFAULT 'active',
	`employee_no_prefix` varchar(20) NOT NULL DEFAULT 'DNME',
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime,
	CONSTRAINT `tenants_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenants_slug_uidx` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36),
	`email` varchar(255) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`full_name` varchar(255) NOT NULL,
	`role_id` int NOT NULL,
	`must_change_password` boolean NOT NULL DEFAULT false,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_uidx` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_staff_id_staff_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance_logs` ADD CONSTRAINT `attendance_logs_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance_logs` ADD CONSTRAINT `attendance_logs_attendance_id_attendance_id_fk` FOREIGN KEY (`attendance_id`) REFERENCES `attendance`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance_logs` ADD CONSTRAINT `attendance_logs_staff_id_staff_id_fk` FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance_logs` ADD CONSTRAINT `attendance_logs_performed_by_users_id_fk` FOREIGN KEY (`performed_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `holidays` ADD CONSTRAINT `holidays_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `password_history` ADD CONSTRAINT `password_history_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permission_id_permissions_id_fk` FOREIGN KEY (`permission_id`) REFERENCES `permissions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `roles` ADD CONSTRAINT `roles_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sections` ADD CONSTRAINT `sections_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `shifts` ADD CONSTRAINT `shifts_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff` ADD CONSTRAINT `staff_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff` ADD CONSTRAINT `staff_section_id_sections_id_fk` FOREIGN KEY (`section_id`) REFERENCES `sections`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `staff` ADD CONSTRAINT `staff_default_shift_id_shifts_id_fk` FOREIGN KEY (`default_shift_id`) REFERENCES `shifts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `system_settings` ADD CONSTRAINT `system_settings_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenant_assets` ADD CONSTRAINT `tenant_assets_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tenant_features` ADD CONSTRAINT `tenant_features_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `attendance_tenant_idx` ON `attendance` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `staff_date_idx` ON `attendance` (`staff_id`,`date`);--> statement-breakpoint
CREATE INDEX `attendance_logs_tenant_idx` ON `attendance_logs` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `audit_logs_tenant_idx` ON `audit_logs` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `holidays_tenant_idx` ON `holidays` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `password_history_tenant_idx` ON `password_history` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `role_permission_key_idx` ON `role_permissions` (`role_id`,`permission_key`);--> statement-breakpoint
CREATE INDEX `roles_tenant_idx` ON `roles` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `sections_tenant_idx` ON `sections` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `shifts_tenant_idx` ON `shifts` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `staff_tenant_idx` ON `staff` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `employee_no_idx` ON `staff` (`employee_no`);--> statement-breakpoint
CREATE INDEX `status_idx` ON `staff` (`status`);--> statement-breakpoint
CREATE INDEX `system_settings_tenant_idx` ON `system_settings` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `tenant_assets_tenant_idx` ON `tenant_assets` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `tenant_features_tenant_idx` ON `tenant_features` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `users_tenant_idx` ON `users` (`tenant_id`);