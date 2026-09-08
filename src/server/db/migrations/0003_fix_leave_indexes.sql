DROP INDEX IF EXISTS `leave_requests_employee_id_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `leave_requests_branch_id_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `leave_requests_status_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `leave_requests_dates_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `leave_requests_submitted_at_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `leave_requests_employee_id_status_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `leave_requests_branch_id_status_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `leave_requests_start_date_status_idx`;--> statement-breakpoint
CREATE INDEX `leave_requests_employee_id_idx` ON `leave_requests` (`employee_id`);--> statement-breakpoint
CREATE INDEX `leave_requests_branch_id_idx` ON `leave_requests` (`branch_id`);--> statement-breakpoint
CREATE INDEX `leave_requests_status_idx` ON `leave_requests` (`status`);--> statement-breakpoint
CREATE INDEX `leave_requests_submitted_at_idx` ON `leave_requests` (`submitted_at`);--> statement-breakpoint
DROP INDEX IF EXISTS `leave_history_leave_request_id_idx`;--> statement-breakpoint
DROP INDEX IF EXISTS `leave_history_created_at_idx`;--> statement-breakpoint
CREATE INDEX `leave_history_leave_request_id_idx` ON `leave_history` (`leave_request_id`);--> statement-breakpoint
CREATE INDEX `leave_history_created_at_idx` ON `leave_history` (`created_at`);
