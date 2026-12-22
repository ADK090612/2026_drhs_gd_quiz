ALTER TABLE `attempts` ADD `station` text;--> statement-breakpoint
ALTER TABLE `attempts` ADD `missions` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `attempts` ADD `checked` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
CREATE INDEX `by_score` ON `attempts` (`revision`,`score`);--> statement-breakpoint
ALTER TABLE `quiz` ADD `missions` text DEFAULT '[]' NOT NULL;