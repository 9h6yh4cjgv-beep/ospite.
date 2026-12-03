ALTER TABLE `inquiries` ADD `direct_receipt` text;--> statement-breakpoint
CREATE UNIQUE INDEX `inquiries_direct_receipt` ON `inquiries` (`venue_id`,`direct_receipt`);