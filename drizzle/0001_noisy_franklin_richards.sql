CREATE TABLE `photos` (
	`id` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `photo_expiry` ON `photos` (`expires`);