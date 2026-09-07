DROP INDEX `employees_branch_id_idx`;--> statement-breakpoint
DROP INDEX `employees_is_active_idx`;--> statement-breakpoint
DROP INDEX `employees_branch_id_is_active_idx`;--> statement-breakpoint
CREATE INDEX `employees_branch_id_idx` ON `employees` (`branch_id`);--> statement-breakpoint
CREATE INDEX `employees_is_active_idx` ON `employees` (`is_active`);--> statement-breakpoint
CREATE INDEX `employees_branch_id_is_active_idx` ON `employees` (`branch_id`,`is_active`);