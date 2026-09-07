CREATE TABLE `branches` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`code` text NOT NULL,
	`address` text NOT NULL,
	`phone` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`created_by` text NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `branches_code_unique` ON `branches` (`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `branches_code_idx` ON `branches` (`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `branches_is_active_idx` ON `branches` (`is_active`);--> statement-breakpoint
CREATE TABLE `employees` (
	`id` text PRIMARY KEY NOT NULL,
	`branch_id` text NOT NULL,
	`employee_code` text NOT NULL,
	`full_name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`gender` text NOT NULL,
	`position` text NOT NULL,
	`employment_status` text NOT NULL,
	`join_date` integer NOT NULL,
	`leave_quota` integer DEFAULT 12 NOT NULL,
	`leave_used` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `employees_employee_code_unique` ON `employees` (`employee_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_email_unique` ON `employees` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_employee_code_idx` ON `employees` (`employee_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_email_idx` ON `employees` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_branch_id_idx` ON `employees` (`branch_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_is_active_idx` ON `employees` (`is_active`);--> statement-breakpoint
CREATE UNIQUE INDEX `employees_branch_id_is_active_idx` ON `employees` (`branch_id`,`is_active`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text NOT NULL,
	`branch_id` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_idx` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_branch_id_idx` ON `users` (`branch_id`);--> statement-breakpoint
CREATE TABLE `leave_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`employee_id` text NOT NULL,
	`branch_id` text NOT NULL,
	`start_date` integer NOT NULL,
	`end_date` integer NOT NULL,
	`total_days` integer NOT NULL,
	`reason` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`submitted_at` integer NOT NULL,
	`reviewed_at` integer,
	`reviewed_by` text,
	`rejection_reason` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `leave_requests_employee_id_idx` ON `leave_requests` (`employee_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `leave_requests_branch_id_idx` ON `leave_requests` (`branch_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `leave_requests_status_idx` ON `leave_requests` (`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `leave_requests_dates_idx` ON `leave_requests` (`start_date`,`end_date`);--> statement-breakpoint
CREATE UNIQUE INDEX `leave_requests_submitted_at_idx` ON `leave_requests` (`submitted_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `leave_requests_employee_id_status_idx` ON `leave_requests` (`employee_id`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `leave_requests_branch_id_status_idx` ON `leave_requests` (`branch_id`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `leave_requests_start_date_status_idx` ON `leave_requests` (`start_date`,`status`);--> statement-breakpoint
CREATE TABLE `leave_history` (
	`id` text PRIMARY KEY NOT NULL,
	`leave_request_id` text NOT NULL,
	`status` text NOT NULL,
	`changed_by` text NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`leave_request_id`) REFERENCES `leave_requests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`changed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `leave_history_leave_request_id_idx` ON `leave_history` (`leave_request_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `leave_history_created_at_idx` ON `leave_history` (`created_at`);