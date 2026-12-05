-- Cronologia completa dei cambi di stato: da quale stato si è partiti e quale gestore ha fatto il cambio.
-- Le righe già presenti restano valide: previous e manager_id vuoti (NULL) significano "richiesta arrivata"
-- oppure "cambio registrato prima di questa migrazione".
-- manager_id non ha un vincolo REFERENCES: la cronologia deve restare leggibile anche se un gestore viene tolto.
ALTER TABLE `activity` ADD `previous` text;
--> statement-breakpoint
ALTER TABLE `activity` ADD `manager_id` text;
