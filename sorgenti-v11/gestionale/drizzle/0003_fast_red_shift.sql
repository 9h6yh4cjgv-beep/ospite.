ALTER TABLE `venues` ADD `calendar_export` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `inquiries_agenda` ON `inquiries` (`venue_id`,`channel`,`status`,`event_date`,`id`);