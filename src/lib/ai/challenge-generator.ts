import { desc, ne } from "drizzle-orm";

import { db } from "@/db";
import { challenges } from "@/db/schema";
import { nextTopicAfter, pickNextTopic, type CurriculumTopic } from "./curriculum";
import { generateStructured } from "./generate";
import { pickMockChallenge } from "./mock";
import { generatedChallengeSchema, type GeneratedChallenge } from "./schemas";
import { config } from "@/lib/env";

/**
 * Curriculum-driven challenge generation.
 *
 * Every challenge is a lesson in a fixed course (see curriculum.ts): the
 * service picks the next not-yet-covered topic, feeds the previous lessons'
 * key points into the prompt so the article explicitly builds on them, and
 * previews the next lesson at the end. Persistence is the caller's job.
 */

const SYSTEM_PROMPT = `You are an expert engineering educator writing the daily lesson of a structured learning course for a software engineering team.
The course is sequential: each lesson builds on the previous ones, like a well-designed class, not a stream of unrelated articles.
You write rigorous, practical articles and deep comprehension questions that test understanding, never recall.
Questions must require the reader to reason with or apply the lesson's ideas — explicitly do NOT write questions that can be answered by locating and repeating a sentence from the article.
Where natural, connect today's material to the recent lessons listed in the prompt.`;

type RecentLesson = {
  title: string;
  category: string;
  keyLearningPoints: string[];
};

/** The most recent lessons (any status except draft) in teaching order. */
async function getRecentLessons(limit = 3): Promise<RecentLesson[]> {
  const rows = await db
    .select({
      title: challenges.title,
      category: challenges.category,
      keyLearningPoints: challenges.keyLearningPoints,
    })
    .from(challenges)
    .where(ne(challenges.status, "draft"))
    .orderBy(desc(challenges.publishDate))
    .limit(limit);
  return rows.reverse(); // oldest of the window first → reads chronologically
}

/** Every topic the course has already covered (for curriculum progression). */
async function getUsedTopics(): Promise<string[]> {
  const rows = await db
    .select({ category: challenges.category })
    .from(challenges)
    .where(ne(challenges.status, "draft"));
  return rows.map((r) => r.category);
}

export async function generateChallengeForDate(date: string): Promise<GeneratedChallenge> {
  const [usedTopics, recentLessons] = await Promise.all([getUsedTopics(), getRecentLessons()]);
  const topic = pickNextTopic(usedTopics);
  const upcomingTopic = nextTopicAfter(topic);

  if (!config.aiEnabled) {
    return pickMockChallenge(topic);
  }

  return generateStructured({
    schema: generatedChallengeSchema,
    system: SYSTEM_PROMPT,
    prompt: [
      `Write the daily lesson for ${date} of our learning course (frontend + AI).`,
      ``,
      `TODAY'S LESSON — "${topic.title}"`,
      `Topic: ${topic.name}`,
      `What it must teach: ${topic.summary}`,
      `Concepts to cover, roughly in this order: ${topic.concepts.join(" → ")}.`,
      `Set "category" to exactly: ${topic.name}`,
      ``,
      recentLessons.length > 0
        ? [
            `RECENT LESSONS (build on them — reference earlier ideas where they genuinely help, do not re-teach them):`,
            ...recentLessons.map(
              (lesson, i) =>
                `Lesson ${i + 1}: "${lesson.title}" — key takeaways: ${lesson.keyLearningPoints.join("; ")}`
            ),
          ].join("\n")
        : `This is the first lesson of the course — no prior lessons to reference.`,
      ``,
      upcomingTopic
        ? `NEXT LESSON will be "${upcomingTopic.title}" (${upcomingTopic.summary}) — end the article with a short "Where this is going" paragraph that frames today's material as the foundation for it. Do not teach the next topic yet.`
        : ``,
      ``,
      `Requirements for the article:`,
      `- 700 to 1100 words, GitHub-flavored Markdown with "##" section headings`,
      `- Teach the concept deeply: motivation, mechanism, and where engineers meet it in practice`,
      `- Include exactly one concrete, realistic code example in a fenced code block`,
      ``,
      `Requirements for the questions (3 to 4 of them):`,
      `- Each question must map to one of these types and the set should mix types:`,
      `  - conceptual: explain WHY the mechanism behaves the way it does`,
      `  - application: apply the concept to a realistic engineering scenario`,
      `  - critical_thinking: analyze trade-offs, limitations, or failure modes`,
      `  - problem_solving: propose a solution to a practical problem`,
      `- At least one question should require connecting today's concepts to a recent lesson, when that connection is meaningful`,
      `- Each question needs "criteria": 2-4 sentences describing exactly what a complete correct answer must address (this drives automated evaluation)`,
      `- Each question needs "expectedConcepts": 2-6 short concept names a good answer must touch`,
      `- Each question needs a model "referenceAnswer" (a strong example answer, 3-6 sentences)`,
      `- "maxScore" between 5 and 25; make them sum to roughly 40`,
      ``,
      `"keyLearningPoints": 3-5 concise takeaways, phrased as what the learner now knows.`,
      ``,
      `Return only the JSON described by the schema.`,
    ]
      .filter(Boolean)
      .join("\n"),
  });
}

/** Exported for the mock generator so both paths teach the same topic. */
export function currentTopic(usedTopics: string[]): CurriculumTopic {
  return pickNextTopic(usedTopics);
}
