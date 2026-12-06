import { z } from "zod";

/**
 * Zod schemas shared by AI structured output and request validation.
 * The same schema validates what the model returns AND what we store.
 */

export const questionTypes = ["conceptual", "application", "critical_thinking", "problem_solving"] as const;
export type QuestionType = (typeof questionTypes)[number];

export const difficulties = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof difficulties)[number];

export const generatedQuestionSchema = z.object({
  type: z.enum(questionTypes),
  text: z.string().min(20).max(600),
  maxScore: z.number().int().min(5).max(25).default(10),
  /** What a complete, correct answer must address — drives evaluation. */
  criteria: z.string().min(20).max(600),
  expectedConcepts: z.array(z.string().min(2).max(80)).min(2).max(6),
  /** Model-visible reference answer; never shown to participants before results. */
  referenceAnswer: z.string().min(30).max(1200),
});

export const generatedChallengeSchema = z.object({
  title: z.string().min(5).max(120),
  description: z.string().min(30).max(300),
  category: z.string().min(2).max(60),
  difficulty: z.enum(difficulties),
  readingMinutes: z.number().int().min(2).max(20),
  contentMd: z.string().min(500).max(12000),
  keyLearningPoints: z.array(z.string().min(5).max(200)).min(3).max(6),
  questions: z.array(generatedQuestionSchema).min(3).max(4),
});

export type GeneratedChallenge = z.infer<typeof generatedChallengeSchema>;
export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;

export const evaluationItemSchema = z.object({
  /** Matches the question position (0-based) provided in the prompt. */
  position: z.number().int().min(0).max(9),
  /** Raw score; clamped to [0, maxScore] by code — never trusted from the model. */
  score: z.number(),
  feedback: z.string().min(1).max(600),
});

export const submissionEvaluationSchema = z.object({
  evaluations: z.array(evaluationItemSchema).min(1).max(10),
});

export type SubmissionEvaluation = z.infer<typeof submissionEvaluationSchema>;
