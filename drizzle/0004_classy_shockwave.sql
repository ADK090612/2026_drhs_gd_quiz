CREATE TABLE `stations` (
	`id` text PRIMARY KEY NOT NULL,
	`seen` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `station_seen` ON `stations` (`seen`);