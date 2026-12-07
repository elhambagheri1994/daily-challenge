import { relations } from "drizzle-orm";
import {
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const challengeStatusEnum = pgEnum("challenge_status", [
  "draft",
  "scheduled",
  "published",
  "unpublished",
]);

export const challengeSourceEnum = pgEnum("challenge_source", ["ai", "manual"]);

export const difficultyEnum = pgEnum("difficulty", ["easy", "medium", "hard"]);

export const questionTypeEnum = pgEnum("question_type", [
  "conceptual",
  "application",
  "critical_thinking",
  "problem_solving",
]);

export const questionFormatEnum = pgEnum("question_format", [
  "multiple_choice",
  "multi_select",
  "short_answer",
]);

export const submissionStatusEnum = pgEnum("submission_status", [
  "evaluating",
  "evaluated",
  "failed",
]);

export const participants = pgTable("participants", {
  /** External identity provider user id (Clerk userId, or dev-fallback id). */
  id: text("id").primaryKey(),
  displayName: text("display_name").notNull(),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const challenges = pgTable(
  "challenges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** UTC day this challenge goes live / belongs to. Unique — one per day. */
    publishDate: date("publish_date").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    difficulty: difficultyEnum("difficulty").notNull(),
    readingMinutes: integer("reading_minutes").notNull().default(5),
    contentMd: text("content_md").notNull(),
    keyLearningPoints: jsonb("key_learning_points").$type<string[]>().notNull(),
    status: challengeStatusEnum("status").notNull().default("draft"),
    source: challengeSourceEnum("source").notNull().default("manual"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("challenges_publish_date_unique").on(t.publishDate),
    index("challenges_status_idx").on(t.status, t.publishDate),
  ]
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challenges.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    type: questionTypeEnum("type").notNull(),
    /** Answer format: single choice, checkboxes, or AI-evaluated short answer. */
    format: questionFormatEnum("format").notNull().default("short_answer"),
    text: text("text").notNull(),
    maxScore: integer("max_score").notNull(),
    /** What a good answer must address; drives AI evaluation (short answers). */
    criteria: text("criteria").notNull(),
    expectedConcepts: jsonb("expected_concepts").$type<string[]>().notNull(),
    /** Objective formats: the options and the indices of the correct one(s). */
    options: jsonb("options").$type<string[]>(),
    correctIndices: jsonb("correct_indices").$type<number[]>(),
    /**
     * Short answers: a strong model answer driving evaluation.
     * Objective formats: why the correct option(s) are right (shown as feedback).
     */
    referenceAnswer: text("reference_answer"),
  },
  (t) => [
    index("questions_challenge_idx").on(t.challengeId),
    unique("questions_challenge_position_unique").on(t.challengeId, t.position),
  ]
);

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    challengeId: uuid("challenge_id")
      .notNull()
      .references(() => challenges.id, { onDelete: "cascade" }),
    participantId: text("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    status: submissionStatusEnum("status").notNull().default("evaluating"),
    /** Computed server-side as the sum of clamped answer scores. */
    totalScore: integer("total_score"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    evaluatedAt: timestamp("evaluated_at", { withTimezone: true }),
  },
  (t) => [
    unique("submissions_challenge_participant_unique").on(t.challengeId, t.participantId),
    index("submissions_challenge_status_idx").on(t.challengeId, t.status),
    index("submissions_participant_status_idx").on(t.participantId, t.status),
  ]
);

export const answers = pgTable(
  "answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => submissions.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    responseText: text("response_text").notNull(),
    /** Objective answers: the selected option indices (also stored as text above). */
    selectedOptions: jsonb("selected_options").$type<number[]>(),
    score: integer("score"),
    feedback: text("feedback"),
    evaluatedAt: timestamp("evaluated_at", { withTimezone: true }),
  },
  (t) => [unique("answers_submission_question_unique").on(t.submissionId, t.questionId)]
);

export type Participant = typeof participants.$inferSelect;
export type Challenge = typeof challenges.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type Submission = typeof submissions.$inferSelect;
export type Answer = typeof answers.$inferSelect;

// ---------------------------------------------------------------------------
// Relations (used by db.query.* with nested loads)
// ---------------------------------------------------------------------------

export const challengesRelations = relations(challenges, ({ many }) => ({
  questions: many(questions),
  submissions: many(submissions),
}));

export const submissionsRelations = relations(submissions, ({ one, many }) => ({
  challenge: one(challenges, {
    fields: [submissions.challengeId],
    references: [challenges.id],
  }),
  participant: one(participants, {
    fields: [submissions.participantId],
    references: [participants.id],
  }),
  answers: many(answers),
}));

export const questionsRelations = relations(questions, ({ one }) => ({
  challenge: one(challenges, {
    fields: [questions.challengeId],
    references: [challenges.id],
  }),
}));

export const answersRelations = relations(answers, ({ one }) => ({
  submission: one(submissions, {
    fields: [answers.submissionId],
    references: [submissions.id],
  }),
  question: one(questions, {
    fields: [answers.questionId],
    references: [questions.id],
  }),
}));
