CREATE TABLE `activity` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`inquiry` text NOT NULL,
	`changed` text NOT NULL,
	`status` text NOT NULL,
	FOREIGN KEY (`inquiry`) REFERENCES `inquiries`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `activity_inquiry` ON `activity` (`inquiry`);--> statement-breakpoint
CREATE TABLE `inquiries` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`submitted` text NOT NULL,
	`event_date` text NOT NULL,
	`guests` integer NOT NULL,
	`contact` text NOT NULL,
	`email` text NOT NULL,
	`notes` text NOT NULL,
	`status` text NOT NULL,
	FOREIGN KEY (`venue_id`) REFERENCES `venues`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `inquiries_venue_date` ON `inquiries` (`venue_id`,`submitted`);--> statement-breakpoint
CREATE TABLE `venues` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`origin` text NOT NULL,
	`info` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `venues_owner_unique` ON `venues` (`owner`);