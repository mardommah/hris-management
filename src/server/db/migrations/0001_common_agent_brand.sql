DROP INDEX `branches_is_active_idx`;--> statement-breakpoint
CREATE INDEX `branches_is_active_idx` ON `branches` (`is_active`);