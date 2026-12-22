ALTER TABLE `attempts` ADD `flightTime` integer;--> statement-breakpoint
ALTER TABLE `attempts` ADD `flightDistance` integer;--> statement-breakpoint
ALTER TABLE `quiz` ADD `flightMode` text DEFAULT 'time' NOT NULL;