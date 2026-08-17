import { pgTable, timestamp, jsonb, varchar, primaryKey } from 'drizzle-orm/pg-core';

export const documents = pgTable('documents', {
  id: varchar('id', { length: 255 }).notNull(),
  collection: varchar('collection', { length: 255 }).notNull(),
  data: jsonb('data').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.collection, table.id] })
]);
