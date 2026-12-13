import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth-schema.ts";

export * from "./auth-schema.ts";

/**
 * Lo propio del sitio por persona. El handle se elige en el primer ingreso (Crater ID no tiene claim de username) y es
 * único sin distinguir mayúsculas; se guarda como se escribió.
 */
export const userProfile = pgTable(
  "user_profile",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    handle: text("handle").notNull(),
    /** Ids del catálogo de temas de la web; null = el de por defecto */
    /** Ajustes de quien juega (piezas, tablero, coordenadas…): los valida apps/web, así un ajuste nuevo no pide migración */
    preferences: jsonb("preferences").$type<Record<string, unknown>>().default({}).notNull(),
    puzzleRating: integer("puzzle_rating").default(1500).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_profile_handle_lower_idx").on(sql`lower(${table.handle})`)],
);

/** Subconjunto de la base de puzzles de Lichess (CC0): los más jugados de cada franja de rating. `moves` en UCI. */
export const puzzle = pgTable(
  "puzzle",
  {
    id: text("id").primaryKey(),
    fen: text("fen").notNull(),
    moves: text("moves").notNull(),
    rating: integer("rating").notNull(),
    themes: text("themes").notNull(),
    plays: integer("plays").notNull(),
  },
  (table) => [index("puzzle_rating_idx").on(table.rating)],
);

/** El primer intento de cada persona en cada puzzle: es el que cuenta para su rating. */
export const puzzleAttempt = pgTable(
  "puzzle_attempt",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    puzzleId: text("puzzle_id")
      .notNull()
      .references(() => puzzle.id, { onDelete: "cascade" }),
    win: boolean("win").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.puzzleId] })],
);
