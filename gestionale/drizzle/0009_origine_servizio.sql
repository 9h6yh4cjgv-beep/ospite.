-- Campagna da cui arriva ogni richiesta del servizio (utm_campaign del link, es. «a-it»), vuota se diretta.
-- Serve a contare le richieste di ogni inserzione (docs/bozze/piano-instagram.md). Nessun dato personale.
ALTER TABLE `richieste_servizio` ADD `origine` text DEFAULT '' NOT NULL;
