-- Indirizzo dell'informativa privacy del locale (pagina HTTPS sul suo sito), vuoto per i locali già salvati.
-- Il pulsante dei clienti mostra il link sotto il modulo e nella chat (art. 13 GDPR). Nessun dato personale.
ALTER TABLE `venues` ADD `privacy` text DEFAULT '' NOT NULL;
