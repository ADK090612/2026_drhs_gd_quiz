import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

// A password change or a new login replaces that account's only device session.
export const accounts = sqliteTable("accounts", {
  username: text().primaryKey(), role: text().notNull(), label: text().notNull(),
  salt: text().notNull(), verifier: text().notNull(), token: text().unique(),
  expires: integer().notNull().default(0)
});

export const limits = sqliteTable("limits", {
  bucket: text().primaryKey(), hits: integer().notNull(), expires: integer().notNull()
}, t => [index("limit_expiry").on(t.expires)]);

export const quiz = sqliteTable("quiz", {
  id: integer().primaryKey(), revision: integer().notNull(), title: text().notNull(),
  enabled: integer().notNull(), questions: text().notNull(), editor: text().notNull(),
  flightMode: text().notNull().default("time"), missions: text().notNull().default("[]"), modified: integer().notNull()
});

// One atomic write per answer. The snapshot freezes both prompts and keys for an attempt.
export const attempts = sqliteTable("attempts", {
  moveHash: text(), moveUntil: integer(),
  schoolKey: text(), nameKey: text(), quizScope: text(),
  ticket: text().primaryKey(), id: text().unique().notNull(), source: text().notNull(),
  flightTime: integer(), flightDistance: integer(), claimed: integer().notNull().default(0), station: text(), missions: text().notNull().default("[]"), checked: text().notNull().default("[]"),
  device: text(), grade: text().notNull().default(""), school: text().notNull(), classroom: text().notNull(), number: text().notNull(),
  name: text().notNull(), contact: text().notNull(), consent: integer().notNull(),
  started: integer().notNull(), completed: integer(), title: text().notNull(), revision: integer().notNull(),
  questions: text().notNull(), answers: text().notNull(), progress: integer().notNull(), score: integer().notNull()
}, t => [index("visitor_match").on(t.schoolKey,t.nameKey),index("recent").on(t.started), index("by_score").on(t.revision,t.score)]);

export const photos = sqliteTable("photos", {
  id: text().primaryKey(), expires: integer().notNull()
}, t => [index("photo_expiry").on(t.expires)]);

// Only kiosk browser identifiers and heartbeat times. Assignment lives in quiz.missions.
export const stations = sqliteTable("stations", {
  id: text().primaryKey(), seen: integer().notNull(), kind: text().notNull().default("kiosk")
}, t => [index("station_seen").on(t.seen)]);


