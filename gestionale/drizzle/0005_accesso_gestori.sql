-- Accesso proprio del gestore (link via email, senza password), al posto dell'identità ChatGPT.
-- Token e sessioni sono salvati solo come impronta SHA-256, mai in chiaro.
CREATE TABLE `managers` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `managers_email_unique` ON `managers` (`email`);
--> statement-breakpoint
CREATE TABLE `login_links` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`return_to` text NOT NULL,
	`requester` text NOT NULL,
	`created` text NOT NULL,
	`expires` text NOT NULL,
	`used` text
);
--> statement-breakpoint
CREATE INDEX `login_links_email` ON `login_links` (`email`,`created`);
--> statement-breakpoint
CREATE INDEX `login_links_requester` ON `login_links` (`requester`,`created`);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`manager_id` text NOT NULL REFERENCES `managers`(`id`),
	`created` text NOT NULL,
	`expires` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sessions_manager` ON `sessions` (`manager_id`);
