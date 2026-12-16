-- Lead Management System - MySQL Schema & Sample Data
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
  `country_code` VARCHAR(10) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `status_id` INT UNSIGNED NOT NULL,
  `created_by` INT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_leads_country_phone` (`country_code`, `phone`),
  KEY `idx_leads_status_id` (`status_id`),
  KEY `idx_leads_created_by` (`created_by`),
  CONSTRAINT `fk_leads_status` FOREIGN KEY (`status_id`) REFERENCES `lead_statuses` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_leads_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Lead Updates / Follow-up History table
CREATE TABLE IF NOT EXISTS `lead_updates` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `lead_id` INT UNSIGNED NOT NULL,
  `status_id` INT UNSIGNED NOT NULL,
  `message` TEXT NOT NULL,
  `next_interaction_date` DATE NULL,
  `created_by` INT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_lead_updates_lead_id` (`lead_id`),
  KEY `idx_lead_updates_next_date` (`next_interaction_date`),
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
-- Hash generated with PHP password_hash('Password@123', PASSWORD_BCRYPT)
INSERT INTO `users` (`id`, `name`, `email`, `password_hash`, `role`, `is_active`) VALUES
  (1, 'Admin', 'admin@example.com', '$2y$12$AgxdbMsl5okSInv9rYQsVuNxeIcB3wf7zcZ9VnqpFskUmO3rbVCvO', 'admin', 1),
  (2, 'Alice Carter', 'alice@example.com', '$2y$12$AgxdbMsl5okSInv9rYQsVuNxeIcB3wf7zcZ9VnqpFskUmO3rbVCvO', 'user', 1),
  (3, 'Bob Jenkins', 'bob@example.com', '$2y$12$AgxdbMsl5okSInv9rYQsVuNxeIcB3wf7zcZ9VnqpFskUmO3rbVCvO', 'user', 1)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `password_hash` = VALUES(`password_hash`);

-- Seed sample leads
INSERT INTO `leads` (`id`, `name`, `country_code`, `phone`, `status_id`, `created_by`) VALUES
  (1, 'Karan Mehta', '+91', '9876543210', 1, 2),
  (2, 'Sneha Kulkarni', '+91', '9822334455', 2, 2),
  (3, 'Daniel Brooks', '+1', '4155550199', 3, 3),
  (4, 'Hannah Reid', '+44', '7700900123', 4, 1),
  (5, 'Vikram Joshi', '+91', '9811223344', 5, 2)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- Seed sample lead updates
INSERT INTO `lead_updates` (`lead_id`, `status_id`, `message`, `next_interaction_date`, `created_by`) VALUES
  (1, 1, 'Inbound inquiry from contact form regarding annual plan.', DATE_ADD(CURDATE(), INTERVAL 2 DAY), 2),
  (2, 2, 'Spoke on call and sent pricing sheet over email.', DATE_ADD(CURDATE(), INTERVAL 3 DAY), 2),
  (3, 3, 'Walkthrough scheduled for Friday morning.', DATE_ADD(CURDATE(), INTERVAL 1 DAY), 3),
  (4, 4, 'Asked for updated quote covering 50 seats.', DATE_ADD(CURDATE(), INTERVAL 5 DAY), 1),
  (5, 5, 'Agreement signed, onboarding started.', NULL, 2);
