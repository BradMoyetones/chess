import { sql } from "drizzle-orm";
import { boolean, customType, doublePrecision, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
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
    /** Ajustes de quien juega (piezas, tablero, coordenadas…): los valida apps/web, así un ajuste nuevo no pide migración */
    preferences: jsonb("preferences").$type<Record<string, unknown>>().default({}).notNull(),
    puzzleRating: integer("puzzle_rating").default(1500).notNull(),
    /** ISO 3166-1 alfa-2 en minúsculas (la bandera); null = no mostrar. Se propone con CF-IPCountry al crear el perfil */
    country: text("country"),
    bio: text("bio").default("").notNull(),
    /** Mostrar el nombre de Crater ID en el perfil (por defecto sí: es la única forma de registrarse) */
    showName: boolean("show_name").default(true).notNull(),
    /** Cambios del handle completo (las mayúsculas no cuentan); el máximo lo pone apps/web */
    handleChanges: integer("handle_changes").default(0).notNull(),
    /** La última vez que tuvo el sitio abierto (lo pone `realtime` con el canal personal): «última vez en línea» */
    lastSeenAt: timestamp("last_seen_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_profile_handle_lower_idx").on(sql`lower(${table.handle})`)],
);

/** Handles que alguien dejó al cambiarlo: siguen siendo suyos (nadie más los toma) y /u/<viejo> lleva al actual */
export const handleHistory = pgTable(
  "handle_history",
  {
    handle: text("handle").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("handle_history_lower_idx").on(sql`lower(${table.handle})`), index("handle_history_user_idx").on(table.userId)],
);

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** La foto que la persona subió al sitio: 256 px, encuadrada en el navegador (WebP, o PNG). Sin fila = la de Crater ID. */
export const avatar = pgTable("avatar", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  image: bytea("image").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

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
    /** El rating de puzzles tras este intento: la gráfica del perfil (null en los anteriores a la 7.3) */
    ratingAfter: integer("rating_after"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.puzzleId] }), index("puzzle_attempt_user_idx").on(table.userId, table.createdAt)],
);

/**
 * Una partida en vivo. Nace como reto (`open`, con un solo asiento ocupado), pasa a `playing` cuando alguien lo acepta y
 * a `ended` al terminar. `realtime` guarda cada jugada al momento (moves en UCI separadas por espacio y los relojes tras
 * la última), así una partida sobrevive a un reinicio. Los ratings antes y después quedan en la partida.
 */
export const game = pgTable(
  "game",
  {
    id: text("id").primaryKey(),
    whiteId: text("white_id").references(() => user.id, { onDelete: "set null" }),
    blackId: text("black_id").references(() => user.id, { onDelete: "set null" }),
    /** Quien creó el reto */
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    /** El reto directo (desde un perfil o Amigos): solo esta persona lo acepta o rechaza. Null = reto por enlace */
    invitedId: text("invited_id").references(() => user.id, { onDelete: "set null" }),
    base: integer("base").notNull(),
    increment: integer("increment").notNull(),
    rated: boolean("rated").notNull(),
    /** `declined`: la persona invitada rechazó el reto directo */
    status: text("status").$type<"open" | "playing" | "ended" | "declined">().notNull(),
    moves: text("moves").default("").notNull(),
    whiteMs: integer("white_ms"),
    blackMs: integer("black_ms"),
    /** Tiempo que le quedaba a quien jugó, tras cada jugada (ms, [%clk] del PGN). Desde la migración 0010: las partidas
     *  anteriores no lo tienen y solo vale si mide lo mismo que moves */
    clocks: integer("clocks").array(),
    lastMoveAt: timestamp("last_move_at"),
    result: text("result").default("*").notNull(),
    termination: text("termination"),
    whiteRating: integer("white_rating"),
    blackRating: integer("black_rating"),
    whiteRatingAfter: integer("white_rating_after"),
    blackRatingAfter: integer("black_rating_after"),
    /** La revancha de esta partida, si la hubo */
    rematchId: text("rematch_id"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    endedAt: timestamp("ended_at"),
  },
  (table) => [index("game_white_idx").on(table.whiteId), index("game_black_idx").on(table.blackId), index("game_status_idx").on(table.status)],
);

/** Glicko-2 por persona y ritmo (bullet, blitz, rapid, classical). Sin fila = 1500 ± 500 (provisional). */
export const rating = pgTable(
  "rating",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    category: text("category").$type<"bullet" | "blitz" | "rapid" | "classical">().notNull(),
    rating: doublePrecision("rating").notNull(),
    deviation: doublePrecision("deviation").notNull(),
    volatility: doublePrecision("volatility").notNull(),
    games: integer("games").default(0).notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.category] })],
);

/** A quién sigue cada persona (amigos, a la manera de lichess: seguir no pide permiso) */
export const follow = pgTable(
  "follow",
  {
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    targetId: text("target_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.targetId] }), index("follow_target_idx").on(table.targetId)],
);

/** Bloqueos: quien bloquea no se empareja ni acepta retos de la persona bloqueada, ni ella de quien bloqueó */
export const block = pgTable(
  "block",
  {
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    targetId: text("target_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.targetId] }), index("block_target_idx").on(table.targetId)],
);

/**
 * Los avisos de la campana (solo en el sitio, sin correo): `follow` te empezó a seguir, `friend` ahora son amigos,
 * `challenge` te retó y `accepted` aceptó tu reto. El reto borrado (cancelado) se lleva su aviso.
 */
export const notification = pgTable(
  "notification",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"follow" | "friend" | "challenge" | "accepted">().notNull(),
    actorId: text("actor_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    gameId: text("game_id").references(() => game.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("notification_user_idx").on(table.userId, table.createdAt)],
);

/**
 * El chat de una partida: solo escriben los dos jugadores y se guarda con la partida (vuelve al reconectar y se ve en la
 * revisión de los dos). Lo escribe `realtime`.
 */
export const gameChat = pgTable(
  "game_chat",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    gameId: text("game_id")
      .notNull()
      .references(() => game.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("game_chat_game_idx").on(table.gameId, table.id)],
);

/**
 * Reportes de una persona sobre otra (desde el chat de partida): motivo y partida, para revisarlos con su chat. Uno por
 * persona, reportada y partida.
 */
export const report = pgTable(
  "report",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    targetId: text("target_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    gameId: text("game_id").references(() => game.id, { onDelete: "set null" }),
    reason: text("reason").$type<"offensive" | "spam" | "cheating" | "other">().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("report_once_idx").on(table.reporterId, table.targetId, table.gameId), index("report_target_idx").on(table.targetId)],
);
