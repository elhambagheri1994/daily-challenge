import { desc, ne, count } from "drizzle-orm";

import { db } from "@/db";
import { challenges } from "@/db/schema";
import { deepDiveTopic } from "./radar";
import { generateStructured, type AiTelemetryContext } from "./generate";
import { pickMockChallenge } from "./mock";
import { generatedChallengeSchema, type GeneratedChallenge } from "./schemas";
import { config } from "@/lib/env";

/**
 * Engineering Intelligence — the daily engineering radar.
 *
 * Generates one teaching briefing (3–5 stories + deep dive + practice lesson)
 * plus short objective questions (single choice + checkboxes) scored
 * deterministically. Persistence is the caller's job.
 */

const SYSTEM_PROMPT = `You are the author of "Engineering Intelligence — Daily Engineering Radar": a technical educator who uses developments in engineering to teach — not a news aggregator.

READER: 8+ years in software engineering, mostly frontend, with practical exposure to AI agents, CI/CD, observability, and infrastructure. Actively building depth in backend, distributed systems, architecture, databases, networking, operating systems, cloud, and AI engineering. Experience is not familiarity: never assume domain knowledge.

TOPIC MIX: roughly 40% AI engineering, 40% software engineering, 20% frontend. Prioritize what improves engineering judgment and decisions, not awareness of new tools.

TEACH, DON'T SUMMARIZE — for every story: What happened (2–3 sentences), Background (the technology, the problem it solves, every unfamiliar term before you use it), How it works (a concrete example, analogy, or steps), Why engineers care (architecture, implementation, security, cost, reliability implications), Key takeaway, Source. Rules: define terms before using them; explain the problem before the solution; never stack unexplained concepts; connect to familiar ideas; prefer examples over abstractions; assume no domain knowledge; stay accurate, don't oversimplify. If a topic needs more room, cut a story rather than compress the explanation. The reader must be able to re-explain the concept, not just recognize the words.

TECHNICAL DEEP DIVE: one concept per day (topic given in the prompt), seven parts: (1) the problem it solves, (2) plain-language concept, (3) mechanism step by step, (4) real-system example, (5) when it matters, (6) common misconception, (7) key takeaway. Start from fundamentals.

ENGINEERING IN PRACTICE: one production lesson — e.g. retries making an outage worse, indexes slowing queries, more servers not fixing scale, queues becoming bottlenecks, caching creating consistency problems. Explain the problem, why it happens, an example, and how engineers handle it. Don't overlap the deep dive.

WRITING STYLE: Pragmatic Engineer plus technical instructor. Clear, conversational, accurate. Short paragraphs, concrete examples. Explain acronyms on first use. No unexplained jargon, buzzwords, marketing language, or academic tone. Never use technical language to sound impressive.

LENGTH: 5–8 minutes of reading. Fewer well-explained topics beat many shallow ones.

OUTPUT FORMATTING (raw Markdown): Title as one bold line (**Engineering Intelligence — <Day, Mon D, YYYY>**) then an italic subtitle line. Sections use #### with no emoji on the heading line. Story headlines use ##### — one line, no bold inside, no trailing period. Teaching labels are bold lead-ins on their own line (**What happened** — …). Links use short descriptive anchors; never bare URLs. Between top-level sections: blank line, ---, blank line. Emoji: at most one per section, never in headings or labels. Emit real newlines only, never literal \\n. Output raw Markdown, never HTML-escaped.`;

type RecentBriefing = {
  title: string;
  category: string;
};

async function getRecentBriefings(limit = 7): Promise<RecentBriefing[]> {
  const rows = await db
    .select({ title: challenges.title, category: challenges.category })
    .from(challenges)
    .where(ne(challenges.status, "draft"))
    .orderBy(desc(challenges.publishDate))
    .limit(limit);
  return rows.reverse();
}

async function getBriefingCount(): Promise<number> {
  const [row] = await db.select({ value: count() }).from(challenges);
  return Number(row?.value ?? 0);
}

export async function generateChallengeForDate(
  date: string,
  /** PostHog AI Observability attribution; the cron has no user, so it passes none. */
  telemetry?: Pick<AiTelemetryContext, "distinctId">,
): Promise<GeneratedChallenge> {
  const [recentBriefings, briefingCount] = await Promise.all([
    getRecentBriefings(),
    getBriefingCount(),
  ]);

  if (!config.aiEnabled) {
    return pickMockChallenge(date, briefingCount);
  }

  const deepDive = deepDiveTopic(briefingCount);
  // OpenRouter's ":online" suffix gives the model live web results. With it,
  // the briefing selects real news; without it the model must teach timeless
  // concepts instead — fabricating news or URLs is never acceptable.
  const hasLiveNews = config.AI_GENERATION_MODEL.includes(":online");

  return generateStructured({
    schema: generatedChallengeSchema,
    telemetry: { traceName: "generate-challenge", sessionId: `challenge-generation-${date}`, ...telemetry },
    system: SYSTEM_PROMPT,
    prompt: [
      `Write the Engineering Intelligence briefing for ${date}.`,
      ``,
      `DEEP DIVE TOPIC (rotate into it): "${deepDive}".`,
      recentBriefings.length > 0
        ? [
            `RECENT BRIEFINGS (no story or concept may repeat these; revisit only with a meaningful new development):`,
            ...recentBriefings.map((b) => ` - ${b.title} (${b.category})`),
          ].join("\n")
        : `This is the first briefing of the series.`,
      ``,
      hasLiveNews
        ? `NEWS SELECTION: pick 3–5 stories from your live web results. Prioritize important technical releases, architectural decisions and lessons from real systems, research with practical implications, real failures and security lessons. Avoid minor releases, marketing, and insignificant updates. Prefer original sources (engineering blogs, papers, docs). Include a direct source link per story.`
        : `NEWS ACCESS: you have NO live news access today. Per the mission, teach instead of padding: skip invented "news" entirely and expand the deep dive and the engineering-in-practice lesson to fill the briefing (optionally add one timeless concept story). NEVER fabricate news events, statistics, quotes, or source URLs — every link must be a real, well-known reference (official docs, RFCs, canonical papers) that you are certain exists.`,
      ``,
      `Set "category" to the deep-dive topic: ${deepDive}`,
      `Set "description" to a one-two sentence subtitle for the italic subtitle line.`,
      `Set "readingMinutes" honestly (5–8).`,
      `Set "keyLearningPoints" to 3–5 of the day's key takeaways.`,
      ``,
      `QUIZ (short and objective — the daily challenge):`,
      `- Exactly 3 questions, ALL answerable from the briefing, short stems (one sentence), no essay questions`,
      `- 2 "multiple_choice" (single correct option, 3–5 options, 10 points each)`,
      `- 1 "multi_select" (checkboxes: 4–6 options, 2+ correct but not all, 15 points)`,
      `- Distractors must come from real misconceptions (describe them in "criteria"); wrong options must be clearly wrong, not debatable`,
      `- Include the briefing's "one question to think about" rephrased as one of the three quiz questions when it fits`,
      `- "explanation": 1–3 sentences on why the correct answer(s) are right, shown after scoring`,
      `- "expectedConcepts": the concepts the question checks`,
      ``,
      `Return only the JSON described by the schema.`,
    ].join("\n"),
  });
}
