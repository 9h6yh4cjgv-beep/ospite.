import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const venues = sqliteTable("venues", {
  id: text("id").primaryKey(),
  revision: integer("revision").notNull().default(0),
  calendarExport: integer("calendar_export").notNull().default(0),
  owner: text("owner").notNull().unique(),
  name: text("name").notNull(),
  origin: text("origin").notNull(),
  info: text("info").notNull(),
  // Lingua dei testi per i clienti: "it" o "en". Migrazione 0010.
  lingua: text("lingua").notNull().default("it"),
  // Indirizzo HTTPS dell'informativa privacy del locale, vuoto se non indicato. Migrazione 0011.
  privacy: text("privacy").notNull().default("")
});

export const inquiries = sqliteTable("inquiries", {
  id: text("id").primaryKey(),
  venueId: text("venue_id").notNull().references(() => venues.id),
  submitted: text("submitted").notNull(),
  channel: text("channel").notNull().default("legacy"),
  submittedOrigin: text("submitted_origin"),
  directReceipt: text("direct_receipt"),
  eventDate: text("event_date").notNull(),
  guests: integer("guests").notNull(),
  contact: text("contact").notNull(),
  email: text("email").notNull(),
  notes: text("notes").notNull(),
  status: text("status").notNull()
}, table => [
  index("inquiries_venue_date").on(table.venueId, table.submitted),
  uniqueIndex("inquiries_direct_receipt").on(table.venueId, table.directReceipt),
  index("inquiries_agenda").on(table.venueId, table.channel, table.status, table.eventDate, table.id)
]);

export const activity = sqliteTable("activity", {
  id: integer("id").primaryKey({autoIncrement:true}),
  inquiry: text("inquiry").notNull().references(()=>inquiries.id),
  changed: text("changed").notNull(),
  status: text("status").notNull(),
  // Stato di partenza e gestore che ha fatto il cambio; NULL per l'arrivo della richiesta (migrazione 0006).
  previous: text("previous"),
  managerId: text("manager_id")
}, table => [index("activity_inquiry").on(table.inquiry)]);

// Contatori della chat AI (migrazione 0007): "locale:<id>:<AAAA-MM>" e "ip:<impronta>:<AAAA-MM-GGTHH>".
export const chatContatori = sqliteTable("chat_contatori", {
  chiave: text("chiave").primaryKey(),
  conteggio: integer("conteggio").notNull(),
  scade: text("scade").notNull()
}, table => [index("chat_contatori_scade").on(table.scade)]);

// Richieste del servizio dal sito di Ospite (migrazione 0008, lib/servizio.ts): cancellate dopo 12 mesi.
export const richiesteServizio = sqliteTable("richieste_servizio", {
  id: text("id").primaryKey(),
  creata: text("creata").notNull(),
  locale: text("locale").notNull(),
  citta: text("citta").notNull(),
  tipo: text("tipo").notNull(),
  sito: text("sito").notNull(),
  nome: text("nome").notNull(),
  email: text("email").notNull(),
  telefono: text("telefono").notNull(),
  messaggio: text("messaggio").notNull(),
  // Versione dell'informativa letta da chi ha inviato (VERSIONE_INFORMATIVA in lib/servizio.ts).
  informativa: text("informativa").notNull(),
  stato: text("stato").notNull(),
  // Campagna da cui arriva la richiesta (utm_campaign), vuota se diretta. Migrazione 0009.
  origine: text("origine").notNull().default("")
}, table => [index("richieste_servizio_creata").on(table.creata)]);
