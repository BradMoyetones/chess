import { sql } from "drizzle-orm";
import { pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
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
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_profile_handle_lower_idx").on(sql`lower(${table.handle})`)],
);
