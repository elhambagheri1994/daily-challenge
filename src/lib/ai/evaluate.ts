import { generateStructured, type AiTelemetryContext } from "./generate";
import { mockFeedback, mockScore } from "./mock";
import { submissionEvaluationSchema } from "./schemas";
import { config } from "@/lib/env";

/**
 * Answer evaluation service: ONE batched AI call per submission (a free-tier
 * budget cannot afford one call per answer). Scores are clamped to
 * [0, maxScore] in code — the model's numbers are never trusted.
 */

export type EvaluationQuestion = {
  id: string;
  position: number;
  type: string;
  text: string;
  maxScore: number;
  criteria: string;
  expectedConcepts: string[];
  referenceAnswer: string | null;
};

export type EvaluationAnswer = {
  questionId: string;
  responseText: string;
};

export type ScoredAnswer = {
  questionId: string;
  score: number;
  feedback: string;
};

export async function evaluateSubmission(input: {
  questions: EvaluationQuestion[];
  answers: EvaluationAnswer[];
  /** Used only by the mock evaluator for deterministic scores. */
  seed: string;
  /** PostHog AI Observability attribution (user + submission session). */
  telemetry?: AiTelemetryContext;
}): Promise<ScoredAnswer[]> {
  const byPosition = new Map(input.questions.map((q) => [q.position, q]));

  if (!config.aiEnabled) {
    return input.answers.map((a) => {
      const question = input.questions.find((q) => q.id === a.questionId);
      if (!question) {
        throw new Error(`No question for answer ${a.questionId}`);
      }
      const score = mockScore(`${input.seed}:${a.questionId}:${question.position}`, question.maxScore);
      return {
        questionId: a.questionId,
        score,
        feedback: mockFeedback(`${input.seed}:${a.questionId}`, score, question.maxScore),
      };
    });
  }

  const questionBlocks = input.questions
    .map((q) => {
      const answer = input.answers.find((a) => a.questionId === q.id);
      return [
        `QUESTION ${q.position} (${q.type.replace("_", " ")}) — max score ${q.maxScore}`,
        `Prompt: ${q.text}`,
        `Evaluation criteria (what a complete answer must address): ${q.criteria}`,
        `Expected concepts: ${q.expectedConcepts.join("; ")}`,
        q.referenceAnswer ? `Reference answer: ${q.referenceAnswer}` : "",
        `PARTICIPANT ANSWER:`,
        answer?.responseText?.trim() || "(no answer provided)",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n---\n\n");

  const result = await generateStructured({
    schema: submissionEvaluationSchema,
    telemetry: { traceName: "evaluate-submission", ...input.telemetry },
    system: `You are a fair, rigorous evaluator for an internal engineering learning challenge. You score free-text answers against explicit criteria. You reward genuine understanding and honest reasoning; you penalize answers that merely restate the article without applying it, and answers that reveal fundamental misunderstanding.`,
    prompt: [
      `Evaluate each participant answer below against its question's criteria.`,
      ``,
      questionBlocks,
      ``,
      `Scoring rubric (apply strictly):`,
      `1. Score proportional to the fraction of the criteria genuinely addressed with correct reasoning.`,
      `2. Score 0 if the answer reveals a fundamental misunderstanding of the concept.`,
      `3. Cap at 50% of max score if the answer only restates the article without applying or explaining.`,
      `4. Feedback must be at most 60 words, constructive, and name the single most important missing concept if any.`,
      ``,
      `Return an "evaluations" array with one entry per question, using the question's "position" as the identifier. Score must be an integer between 0 and the question's max score.`,
    ].join("\n"),
  });

  return result.evaluations
    .map((e) => {
      const question = byPosition.get(e.position);
      if (!question) return null;
      const clamped = Math.max(0, Math.min(question.maxScore, Math.round(e.score)));
      return {
        questionId: question.id,
        score: clamped,
        feedback: e.feedback,
      };
    })
    .filter((x): x is ScoredAnswer => x !== null);
}
