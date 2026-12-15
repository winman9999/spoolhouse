CREATE TABLE `rooms` (
	`slug` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`draft` text NOT NULL,
	`published` text,
	`revision` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rooms_owner_unique` ON `rooms` (`owner`);