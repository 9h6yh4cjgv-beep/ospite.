-- Lingua dei testi per i clienti del locale: "it" (predefinita, anche per i locali già salvati) o "en" (prove a Cambridge).
-- La usano l'assistente AI e i messaggi del server nel pulsante (lib/restaurant.ts, testiPer). Nessun dato personale.
ALTER TABLE `venues` ADD `lingua` text DEFAULT 'it' NOT NULL;
