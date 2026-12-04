-- Contatori della chat AI: messaggi al mese per locale (costo) e all'ora per impronta dell'indirizzo IP (abusi).
-- Nessun testo della conversazione e nessun indirizzo in chiaro. La pulizia notturna toglie le righe scadute.
CREATE TABLE `chat_contatori` (
	`chiave` text PRIMARY KEY NOT NULL,
	`conteggio` integer NOT NULL,
	`scade` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `chat_contatori_scade` ON `chat_contatori` (`scade`);
