ALTER TABLE `inquiries` ADD `channel` text DEFAULT 'legacy' NOT NULL;--> statement-breakpoint
ALTER TABLE `inquiries` ADD `submitted_origin` text;