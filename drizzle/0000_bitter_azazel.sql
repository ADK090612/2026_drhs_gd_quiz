CREATE TABLE `accounts` (
	`username` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	`label` text NOT NULL,
	`salt` text NOT NULL,
	`verifier` text NOT NULL,
	`token` text,
	`expires` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_token_unique` ON `accounts` (`token`);--> statement-breakpoint
CREATE TABLE `attempts` (
	`ticket` text PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`source` text NOT NULL,
	`device` text,
	`school` text NOT NULL,
	`classroom` text NOT NULL,
	`number` text NOT NULL,
	`name` text NOT NULL,
	`contact` text NOT NULL,
	`consent` integer NOT NULL,
	`started` integer NOT NULL,
	`completed` integer,
	`title` text NOT NULL,
	`revision` integer NOT NULL,
	`questions` text NOT NULL,
	`answers` text NOT NULL,
	`progress` integer NOT NULL,
	`score` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attempts_id_unique` ON `attempts` (`id`);--> statement-breakpoint
CREATE INDEX `recent` ON `attempts` (`started`);--> statement-breakpoint
CREATE TABLE `limits` (
	`bucket` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `limit_expiry` ON `limits` (`expires`);--> statement-breakpoint
CREATE TABLE `quiz` (
	`id` integer PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`title` text NOT NULL,
	`enabled` integer NOT NULL,
	`questions` text NOT NULL,
	`editor` text NOT NULL,
	`modified` integer NOT NULL
);
