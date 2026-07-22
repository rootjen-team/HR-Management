ALTER TABLE `roles` ADD `jwt_expiry_days` int DEFAULT 30 NOT NULL;--> statement-breakpoint
UPDATE `roles` r
SET r.`jwt_expiry_days` = COALESCE(
  (SELECT CAST(s.`value` AS UNSIGNED) FROM `system_settings` s
    WHERE s.`tenant_id` = r.`tenant_id`
      AND s.`key` = CONCAT('jwt_expiry_days.', r.`name`)
      AND CAST(s.`value` AS UNSIGNED) >= 1 LIMIT 1),
  (SELECT CAST(s.`value` AS UNSIGNED) FROM `system_settings` s
    WHERE s.`tenant_id` = r.`tenant_id`
      AND s.`key` = 'jwt_expiry_days'
      AND CAST(s.`value` AS UNSIGNED) >= 1 LIMIT 1),
  (SELECT CAST(d.`value` AS UNSIGNED) FROM `system_settings_defaults` d
    WHERE d.`key` = CONCAT('jwt_expiry_days.', r.`name`)
      AND CAST(d.`value` AS UNSIGNED) >= 1 LIMIT 1),
  (SELECT CAST(d.`value` AS UNSIGNED) FROM `system_settings_defaults` d
    WHERE d.`key` = 'jwt_expiry_days'
      AND CAST(d.`value` AS UNSIGNED) >= 1 LIMIT 1),
  30
);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`, `permission_key`)
SELECT r.`id`, p.`id`, p.`key`
FROM `roles` r
JOIN `permissions` p ON p.`key` IN ('settings:view', 'settings:edit')
WHERE r.`name` = 'admin' AND r.`tenant_id` IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM `role_permissions` rp
    WHERE rp.`role_id` = r.`id` AND rp.`permission_id` = p.`id`
  );
