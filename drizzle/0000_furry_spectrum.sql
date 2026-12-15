CREATE TABLE IF NOT EXISTS `rooms` (
	`slug` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`draft` text NOT NULL,
	`published` text,
	`revision` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `rooms_owner_unique` ON `rooms` (`owner`);