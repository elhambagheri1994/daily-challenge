import { z } from "zod";

/**
 * Zod schemas shared by AI structured output and request validation.
 *
 * Daily challenges are short and objective: single-choice and multi-select
 * (checkbox) questions scored deterministically in code — no AI needed for
 * grading. The short_answer format is kept for admin-authored challenges.
 */

export const questionTypes = ["conceptual", "application", "critical_thinking", "problem_solving"] as const;
export type QuestionType = (typeof questionTypes)[number];

export const questionFormats = ["multiple_choice", "multi_select", "short_answer"] as const;
export type QuestionFormat = (typeof questionFormats)[number];

export const difficulties = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof difficulties)[number];

// ---------------------------------------------------------------------------
// Objective formats (deterministic scoring)
// ---------------------------------------------------------------------------

export const multipleChoiceQuestionSchema = z.object({
  format: z.literal("multiple_choice"),
  type: z.enum(questionTypes),
  /** Short stem — one question, answerable from the briefing. */
  text: z.string().min(10).max(300),
  options: z.array(z.string().min(1).max(220)).min(3).max(5),
  /** Exactly one correct option. */
  correctIndices: z.array(z.number().int().min(0).max(4)).length(1),
  /** Why the correct option is right — shown as feedback after scoring. */
  explanation: z.string().min(10).max(600),
  maxScore: z.number().int().min(5).max(25).default(10),
  /** What misconception each distractor encodes. */
  criteria: z.string().min(10).max(600),
  expectedConcepts: z.array(z.string().min(2).max(80)).min(1).max(6),
  referenceAnswer: z.null().default(null),
  selectedOptions: z.null().default(null),
});

export const multiSelectQuestionSchema = z.object({
  format: z.literal("multi_select"),
  type: z.enum(questionTypes),
  text: z.string().min(10).max(300),
  options: z.array(z.string().min(1).max(220)).min(4).max(6),
  /** Two or more (but not all) options are correct. */
  correctIndices: z.array(z.number().int().min(0).max(5)).min(2).max(5),
  explanation: z.string().min(10).max(600),
  maxScore: z.number().int().min(5).max(25).default(15),
  criteria: z.string().min(10).max(600),
  expectedConcepts: z.array(z.string().min(2).max(80)).min(1).max(6),
  referenceAnswer: z.null().default(null),
  selectedOptions: z.null().default(null),
});

// ---------------------------------------------------------------------------
// Short answer (admin-authored challenges only; AI-evaluated)
// ---------------------------------------------------------------------------

export const shortAnswerQuestionSchema = z.object({
  format: z.literal("short_answer"),
  type: z.enum(questionTypes),
  /** Must end with a length instruction like "(Answer in one or two sentences.)" */
  text: z.string().min(15).max(500),
  maxScore: z.number().int().min(5).max(25).default(20),
  criteria: z.string().min(20).max(600),
  expectedConcepts: z.array(z.string().min(2).max(80)).min(2).max(6),
  referenceAnswer: z.string().min(20).max(400),
  options: z.null().default(null),
  correctIndices: z.null().default(null),
  explanation: z.null().default(null),
});

export const generatedQuestionSchema = z.discriminatedUnion("format", [
  multipleChoiceQuestionSchema,
  multiSelectQuestionSchema,
  shortAnswerQuestionSchema,
]);

export const generatedChallengeSchema = z.object({
  title: z.string().min(5).max(120),
  description: z.string().min(30).max(300),
  category: z.string().min(2).max(60),
  difficulty: z.enum(difficulties),
  readingMinutes: z.number().int().min(2).max(15),
  /** The daily briefing, raw Markdown. */
  contentMd: z.string().min(500).max(14000),
  keyLearningPoints: z.array(z.string().min(5).max(200)).min(3).max(6),
  questions: z.array(generatedQuestionSchema).min(2).max(5),
});

export type GeneratedChallenge = z.infer<typeof generatedChallengeSchema>;
export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;
export type GeneratedMultipleChoice = z.infer<typeof multipleChoiceQuestionSchema>;
export type GeneratedMultiSelect = z.infer<typeof multiSelectQuestionSchema>;

// ---------------------------------------------------------------------------
// Evaluation (short answers only — objective formats are scored in code)
// ---------------------------------------------------------------------------

export const evaluationItemSchema = z.object({
  /** Matches the question position (0-based) provided in the prompt. */
  position: z.number().int().min(0).max(9),
  /** Raw score; clamped to [0, maxScore] by code — never trusted from the model. */
  score: z.number(),
  feedback: z.string().min(1).max(400),
});

export const submissionEvaluationSchema = z.object({
  evaluations: z.array(evaluationItemSchema).min(1).max(10),
});

export type SubmissionEvaluation = z.infer<typeof submissionEvaluationSchema>;
