CREATE TABLE `inbox` (
	`id` text PRIMARY KEY NOT NULL,
	`venue` text NOT NULL,
	`receipt` text NOT NULL,
	`digest` text NOT NULL,
	`submitted` text NOT NULL,
	`origin` text NOT NULL,
	`channel` text NOT NULL,
	`payload` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `venue_receipt` ON `inbox` (`venue`,`receipt`);--> statement-breakpoint
CREATE INDEX `venue_submitted` ON `inbox` (`venue`,`submitted`);--> statement-breakpoint
CREATE TABLE `venues` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`info` text NOT NULL,
	`origin` text NOT NULL,
	`revision` integer NOT NULL
);
