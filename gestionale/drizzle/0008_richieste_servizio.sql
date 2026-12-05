-- Richieste del servizio dal sito di Ospite (public/richiedi.html → /api/servizio, lib/servizio.ts).
-- Si cancellano da sole dopo 12 mesi (pulizia notturna, come scritto in public/privacy.html).
CREATE TABLE `richieste_servizio` (
	`id` text PRIMARY KEY NOT NULL,
	`creata` text NOT NULL,
	`locale` text NOT NULL,
	`citta` text NOT NULL,
	`tipo` text NOT NULL,
	`sito` text NOT NULL,
	`nome` text NOT NULL,
	`email` text NOT NULL,
	`telefono` text NOT NULL,
	`messaggio` text NOT NULL,
	`informativa` text NOT NULL,
	`stato` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `richieste_servizio_creata` ON `richieste_servizio` (`creata`);
