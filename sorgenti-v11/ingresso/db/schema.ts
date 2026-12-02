import {index, integer, sqliteTable, text, uniqueIndex} from "drizzle-orm/sqlite-core";
export const venues=sqliteTable("venues",{
 id:text("id").primaryKey(),name:text("name").notNull(),info:text("info").notNull(),origin:text("origin").notNull(),revision:integer("revision").notNull()
});
export const inbox=sqliteTable("inbox",{
 id:text("id").primaryKey(),venue:text("venue").notNull(),receipt:text("receipt").notNull(),
 digest:text("digest").notNull(),submitted:text("submitted").notNull(),origin:text("origin").notNull(),
 channel:text("channel").notNull(),payload:text("payload")
},t=>[uniqueIndex("venue_receipt").on(t.venue,t.receipt),index("venue_submitted").on(t.venue,t.submitted)]);
