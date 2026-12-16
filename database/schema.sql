-- Lead Management System (Sales CRM) - MySQL Schema & Sample Data
-- Compatible with MySQL 8.0+ and MariaDB 10.6+

CREATE DATABASE IF NOT EXISTS `lead_management`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `lead_management`;

-- 1. Users table
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Lead Statuses table
CREATE TABLE IF NOT EXISTS `lead_statuses` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(60) NOT NULL,
  `color` VARCHAR(20) NOT NULL DEFAULT 'secondary',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lead_statuses_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Leads table
CREATE TABLE IF NOT EXISTS `leads` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(150) NULL DEFAULT NULL,
  `company` VARCHAR(150) NULL DEFAULT NULL,
  `job_title` VARCHAR(100) NULL DEFAULT NULL,
  `country_code` VARCHAR(10) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `status_id` INT UNSIGNED NOT NULL,
  `priority` ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'medium',
  `source` VARCHAR(60) NULL DEFAULT NULL,
  `deal_value` DECIMAL(12, 2) NULL DEFAULT NULL,
  `city` VARCHAR(100) NULL DEFAULT NULL,
  `notes` TEXT NULL,
  `created_by` INT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_leads_country_phone` (`country_code`, `phone`),
  KEY `idx_leads_status_id` (`status_id`),
  KEY `idx_leads_created_by` (`created_by`),
  KEY `idx_leads_priority` (`priority`),
  KEY `idx_leads_source` (`source`),
  CONSTRAINT `fk_leads_status` FOREIGN KEY (`status_id`) REFERENCES `lead_statuses` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_leads_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Lead Updates / Follow-up History table
CREATE TABLE IF NOT EXISTS `lead_updates` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `lead_id` INT UNSIGNED NOT NULL,
  `status_id` INT UNSIGNED NOT NULL,
  `activity_type` ENUM('call', 'email', 'meeting', 'note', 'status_change') NOT NULL DEFAULT 'note',
  `message` TEXT NOT NULL,
  `next_interaction_date` DATE NULL,
  `created_by` INT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_lead_updates_lead_id` (`lead_id`),
  KEY `idx_lead_updates_next_date` (`next_interaction_date`),
  KEY `idx_lead_updates_created_at` (`created_at`),
  CONSTRAINT `fk_lead_updates_lead` FOREIGN KEY (`lead_id`) REFERENCES `leads` (`id`) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_lead_updates_status` FOREIGN KEY (`status_id`) REFERENCES `lead_statuses` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_lead_updates_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed initial statuses
INSERT INTO `lead_statuses` (`name`, `color`, `is_active`, `sort_order`) VALUES
  ('New', 'primary', 1, 1),
  ('Contacted', 'info', 1, 2),
  ('Interested', 'warning', 1, 3),
  ('Follow-up', 'secondary', 1, 4),
  ('Converted', 'success', 1, 5),
  ('Not Interested', 'danger', 1, 6)
ON DUPLICATE KEY UPDATE `color` = VALUES(`color`), `sort_order` = VALUES(`sort_order`);

-- Seed sample users (password for all sample accounts: Password@123)
INSERT INTO `users` (`id`, `name`, `email`, `password_hash`, `role`, `is_active`) VALUES
  (1, 'Admin', 'admin@example.com', '$2y$12$AgxdbMsl5okSInv9rYQsVuNxeIcB3wf7zcZ9VnqpFskUmO3rbVCvO', 'admin', 1),
  (2, 'Alice Carter', 'alice@example.com', '$2y$12$AgxdbMsl5okSInv9rYQsVuNxeIcB3wf7zcZ9VnqpFskUmO3rbVCvO', 'user', 1),
  (3, 'Bob Jenkins', 'bob@example.com', '$2y$12$AgxdbMsl5okSInv9rYQsVuNxeIcB3wf7zcZ9VnqpFskUmO3rbVCvO', 'user', 1)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `password_hash` = VALUES(`password_hash`);

-- Seed sample leads
INSERT INTO `leads` (`id`, `name`, `email`, `company`, `job_title`, `country_code`, `phone`, `status_id`, `priority`, `source`, `deal_value`, `city`, `notes`, `created_by`, `created_at`, `updated_at`) VALUES
  (1, 'Karan Mehta', 'karan@kinetixlabs.in', 'Kinetix Labs', 'Operations Lead', '+91', '9876543210', 1, 'high', 'Website', 14500.00, 'Mumbai', 'Requested enterprise annual seat breakdown.', 2, DATE_SUB(NOW(), INTERVAL 6 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (2, 'Sneha Kulkarni', 'sneha@vervehealth.co', 'Verve Health', 'Procurement Manager', '+91', '9822334455', 2, 'medium', 'Referral', 9200.00, 'Pune', 'Comparing multi-branch billing workflow.', 2, DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 2 HOUR)),
  (3, 'Daniel Brooks', 'dbrooks@northstarlogistics.com', 'Northstar Logistics', 'VP Operations', '+1', '4155550199', 3, 'high', 'LinkedIn', 28000.00, 'San Francisco', 'Looking to migrate 40 reps from spreadsheets.', 3, DATE_SUB(NOW(), INTERVAL 4 DAY), DATE_SUB(NOW(), INTERVAL 4 HOUR)),
  (4, 'Hannah Reid', 'hannah@bridgestone.co.uk', 'Bridgestone Advisory', 'Partner', '+44', '7700900123', 4, 'high', 'Campaign', 19500.00, 'London', 'Needs GDPR compliance checklist prior to sign-off.', 1, DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_SUB(NOW(), INTERVAL 3 HOUR)),
  (5, 'Vikram Joshi', 'vikram@finledger.in', 'FinLedger Technologies', 'CTO', '+91', '9811223344', 5, 'medium', 'Website', 22000.00, 'Bengaluru', 'Signed 12-month contract for 30 seats.', 2, DATE_SUB(NOW(), INTERVAL 8 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (6, 'Neha Deshmukh', 'neha@craftretail.in', 'Craft Retail Co', 'Head of Sales', '+91', '9765432109', 3, 'medium', 'Cold Call', 11000.00, 'Hyderabad', 'Interested in CSV bulk onboarding.', 2, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 5 HOUR)),
  (7, 'Marcus Chen', 'mchen@pacificcloud.sg', 'Pacific Cloud', 'Director', '+65', '91234567', 2, 'low', 'Partner', 6400.00, 'Singapore', 'Initial discovery call done; reviewing internally.', 3, DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 6 HOUR)),
  (8, 'Claire Dubois', 'claire@ateliernord.fr', 'Atelier Nord', 'Founder', '+33', '612345678', 6, 'low', 'Website', 3500.00, 'Paris', 'Budget frozen until next quarter.', 1, DATE_SUB(NOW(), INTERVAL 7 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY))
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- Seed sample lead updates
INSERT INTO `lead_updates` (`lead_id`, `status_id`, `activity_type`, `message`, `next_interaction_date`, `created_by`, `created_at`) VALUES
  (1, 1, 'note', 'Inbound inquiry from contact form regarding annual plan.', CURDATE(), 2, DATE_SUB(NOW(), INTERVAL 6 DAY)),
  (2, 2, 'call', 'Spoke on call and sent pricing sheet over email.', DATE_ADD(CURDATE(), INTERVAL 2 DAY), 2, DATE_SUB(NOW(), INTERVAL 3 DAY)),
  (3, 3, 'meeting', 'Product walkthrough completed with regional sales leads.', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 3, DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (4, 4, 'email', 'Sent revised 50-seat proposal and security documentation.', CURDATE(), 1, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (5, 5, 'meeting', 'Agreement signed, onboarding kickoff scheduled.', NULL, 2, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (6, 3, 'call', 'Follow-up call scheduled to test sample CSV import.', DATE_SUB(CURDATE(), INTERVAL 1 DAY), 2, DATE_SUB(NOW(), INTERVAL 2 DAY)),
  (7, 2, 'call', 'Left voicemail and sent calendar invite.', DATE_ADD(CURDATE(), INTERVAL 4 DAY), 3, DATE_SUB(NOW(), INTERVAL 1 DAY)),
  (8, 6, 'email', 'Confirmed they are deferring CRM purchase to Q3.', NULL, 1, DATE_SUB(NOW(), INTERVAL 3 DAY));
