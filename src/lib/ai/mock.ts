import { deepDiveTopic } from "./radar";
import type { Difficulty, QuestionType } from "./schemas";
import type { GeneratedChallenge } from "./schemas";

/**
 * Deterministic mock AI for local development (DEV_FALLBACKS=true with no
 * OPENROUTER_API_KEY). Same Zod schemas as the real service, zero network —
 * every UI path is exercisable offline. Three hand-written briefings rotate
 * by briefing count, mirroring the deep-dive rotation.
 */

type MockQuestion = GeneratedChallenge["questions"][number];

type MockBriefing = {
  title: string;
  description: string;
  category: string;
  difficulty: Difficulty;
  readingMinutes: number;
  contentMd: string;
  keyLearningPoints: string[];
  questions: MockQuestion[];
};

const mc = (q: Omit<Extract<MockQuestion, { format: "multiple_choice" }>, "format" | "referenceAnswer" | "selectedOptions">): MockQuestion => ({
  ...q,
  format: "multiple_choice",
  referenceAnswer: null,
  selectedOptions: null,
});

const multi = (q: Omit<Extract<MockQuestion, { format: "multi_select" }>, "format" | "referenceAnswer" | "selectedOptions">): MockQuestion => ({
  ...q,
  format: "multi_select",
  referenceAnswer: null,
  selectedOptions: null,
});

const agentBriefing: MockBriefing = {
  title: "Engineering Intelligence — Agents Learn to Check Their Work",
  description:
    "Why self-verification loops are making AI agents more reliable, a deep dive into how tool-calling actually works, and a production lesson about unbounded retries.",
  category: "AI engineering and agents",
  difficulty: "medium",
  readingMinutes: 6,
  keyLearningPoints: [
    "Self-verification (generate → critique → revise) measurably reduces agent errors at the cost of extra tokens.",
    "Tool calls are structured outputs: the model emits arguments, your code validates and executes them.",
    "Agents need bounded retries and least-privilege tool permissions — the loop is only as safe as its guardrails.",
  ],
  contentMd: `**Engineering Intelligence — Daily Engineering Radar**
*Self-verification loops, the anatomy of tool calls, and why unbounded retries burn production.*

---

#### Story: Agents that check their own work

**What happened** — The major agent frameworks shipped self-verification features this year: after generating an answer, the agent critiques it against the task before returning. Teams report meaningfully fewer silent errors.

**Background** — An *agent* is a loop: a language model, a set of tools it may call, and state carried between steps. The model can't verify anything by itself — it predicts plausible text. *Self-verification* adds a step where the model inspects its own output against explicit criteria and revises.

**How it works** — Generate → critique ("does this satisfy the task? list failures") → revise → repeat up to N times. It's the same model in every role; the prompt changes, not the weights.

**Why engineers care** — It trades tokens for correctness: each verification pass roughly doubles the cost of that step, so budgets and step caps must be explicit.

**Key takeaway** — Verification is a loop you design, not a property the model has.

---

#### Technical deep dive: how tool calling actually works

**The problem** — You want an LLM to do things: query an API, write a file. It only emits text.

**Plain-language concept** — You *describe* functions to the model (name, parameters, purpose). The model then emits, as structured output, which function to call with which arguments. Your code executes it and feeds the result back.

**Mechanism, step by step** — (1) You send tool schemas with the request. (2) The model returns a tool call: function name plus arguments as JSON. (3) Your code validates the arguments, executes, and (4) returns the result as a new message. (5) The model continues.

**Real-system example** — A support agent with tools \`search_orders\` and \`issue_refund\`: the model calls \`search_orders(customer_id)\`, reads the result, then calls \`issue_refund(order_id, amount)\`.

**When it matters** — Any time correctness beats plausibility: the schema turns free text into a contract your validator can enforce.

**Common misconception** — "The model executes the function." It never does; it only *requests* the execution. Everything dangerous happens in your code.

**Key takeaway** — Tool calling is structured output plus a loop you own.

---

#### Engineering in practice: the retry that made the outage worse

A team added retries to a flaky internal call: three attempts, exponential backoff. Under partial outage, every client retried three times — the downstream service, already struggling, got 3× the traffic and fully collapsed.

**Why it happens** — Retries amplify load exactly when the system is least able to absorb it, and without jitter, synchronized clients retry in waves.

**How engineers handle it** — Bounded retries with jitter, circuit breakers that stop calling a failing dependency, and budgets that treat "retry" as a cost decision, not a free do-over.

**Key takeaway** — Every retry is a bet that the failure is transient; size the bet.

---

#### One question to think about

If a verification pass costs the same as a generation pass, when is paying 2× per agent step the *cheap* option?`,
  questions: [
    mc({
      type: "conceptual" as QuestionType,
      text: "In tool calling, who actually executes the requested function?",
      options: [
        "The language model itself",
        "Your application code, after validating the arguments",
        "The tool-schema validator inside the API",
        "The model's sandbox runtime",
      ],
      correctIndices: [1],
      explanation:
        "The model only emits a structured request (function name + JSON arguments). Your code validates and executes it — which is why validation and permissions are your responsibility.",
      maxScore: 10,
      criteria:
        "Distractor A is the classic misconception that the model 'runs' code; C invents an execution layer; D assumes a sandbox that doesn't exist in the basic API.",
      expectedConcepts: ["model emits requests", "app code executes", "validation is yours"],
    }),
    mc({
      type: "critical_thinking" as QuestionType,
      text: "Retries made this outage worse primarily because they…",
      options: [
        "used the wrong backoff curve",
        "amplified load on an already-struggling dependency",
        "cached failures for too long",
        "bypassed the circuit breaker",
      ],
      correctIndices: [1],
      explanation:
        "Retries multiply traffic to a dependency exactly when it's least able to serve it. Backoff shape and jitter help, but the core risk is load amplification.",
      maxScore: 10,
      criteria:
        "A is a contributing factor, not the primary cause; C and D are mechanisms from other failure stories, not this one.",
      expectedConcepts: ["load amplification", "retries under partial outage"],
    }),
    multi({
      type: "application" as QuestionType,
      text: "Which practices belong in a production agent loop? (Select all that apply)",
      options: [
        "Bounded retry and step budgets",
        "Least-privilege tool permissions",
        "Validation of tool arguments at the boundary",
        "Letting the model retry indefinitely until it succeeds",
        "Explicit verification passes against task criteria",
      ],
      correctIndices: [0, 1, 2, 4],
      explanation:
        "Budgets, least privilege, boundary validation, and verification passes are the four guardrails. Unbounded retries (option 4) are exactly the production failure described in the briefing.",
      maxScore: 15,
      criteria:
        "Option 4 is the anti-pattern the practice lesson warns about; the other four are each a distinct, real guardrail.",
      expectedConcepts: ["bounded budgets", "least privilege", "boundary validation", "verification"],
    }),
  ],
};

const consensusBriefing: MockBriefing = {
  title: "Engineering Intelligence — When Most Databases Agree",
  description:
    "What consensus actually guarantees, a deep dive into the leader-and-epochs trick behind Raft, and why 'just add caches' created a consistency bug.",
  category: "distributed systems and reliability",
  difficulty: "medium",
  readingMinutes: 7,
  keyLearningPoints: [
    "Consensus is agreement on a single ordered history — not general agreement on anything.",
    "Leader + epoch/term + majority quorum is the pattern that makes agreement tractable.",
    "Caches add a second copy of data; every copy you add is another chance to serve something stale.",
  ],
  contentMd: `**Engineering Intelligence — Daily Engineering Radar**
*Consensus without the folklore, Raft's leader trick, and the cache that lied.*

---

#### Story: The database feature everyone calls 'consensus'

**What happened** — Several managed databases shipped stronger consistency modes this quarter, and the announcements all used the word "consensus" loosely.

**Background** — *Consensus* in distributed systems has a precise meaning: getting a set of nodes to agree on one value (or one ordered log) despite failures. It is not "everyone eventually has the data."

**How it works** — Think of a room of people keeping a shared diary. For each entry, a designated scribe proposes wording; a majority must accept it before it's permanent. If the scribe stops responding, a new one is elected — with a strictly higher "term number" so stale proposals can't win.

**Why engineers care** — Systems you already run (ZooKeeper, etcd, CockroachDB, a Postgres primary with synchronous replication) are consensus machines underneath. Knowing the guarantee tells you which bugs are impossible and which are merely unlikely.

**Key takeaway** — Ask what single history the system agrees on, and what majority it needs.

---

#### Technical deep dive: leaders, epochs, and majorities

**The problem** — Networks split; nodes crash; messages arrive late or twice. Two coordinators could both believe they're in charge.

**Plain-language concept** — Elect one leader per *epoch* (Raft calls them terms). Any proposal from an old epoch is rejected, so history has a single author at a time.

**Mechanism, step by step** — (1) A candidate proposes itself for term N+1 and collects votes. (2) With a majority, it becomes leader for that term. (3) Every write goes through the leader, which replicates it and commits only after a majority acknowledges. (4) If the leader stalls, a higher-term election makes its unfinished proposals void.

**Real-system example** — etcd storing Kubernetes cluster state: every watch you register is served from the committed log of one Raft group.

**When it matters** — Config storage, leader election, locks/membership, anything where two answers to the same question is a bug.

**Common misconception** — "Majority means at least half the nodes." It means a majority of *votes*, and any two majorities overlap in at least one node — that's the whole trick.

**Key takeaway** — The overlap of majorities, not the leader, is what makes history unchangeable.

---

#### Engineering in practice: the cache that lied

A team added a read-through cache in front of a product API. Latency dropped 40%. Three weeks later: users saw product names from a previous edit — seconds after the edit succeeded.

**Why it happens** — The write path updated the database and invalidated *one* cache key, but a listing endpoint cached a *composite* response that embedded the same data under a different key. Same data, two cache identities, one invalidation.

**How engineers handle it** — Cache at one layer per data type, derive composites on top of primitives, and version keys so an invalidation bumps the generation.

**Key takeaway** — Every copy of data is a consistency liability; count your copies.

---

#### One question to think about

Your system uses five nodes and tolerates two being down. What breaks the moment a third node fails — and why is that number so specific?`,
  questions: [
    mc({
      type: "conceptual" as QuestionType,
      text: "In a Raft-style system, what makes a stale leader's proposals void?",
      options: [
        "The log compaction process",
        "A strictly higher term/epoch from a newer election",
        "The majority's checksum mismatch",
        "Quorum read repair",
      ],
      correctIndices: [1],
      explanation:
        "Elections only ever move terms upward, and nodes reject proposals with a term lower than any they've seen — so a leader from an old term can't commit anything once a newer election happened.",
      maxScore: 10,
      criteria:
        "A is storage hygiene, not safety; C is not a Raft mechanism; D is a technique from quorum-read systems, not leader safety.",
      expectedConcepts: ["monotonic terms", "old proposals rejected"],
    }),
    mc({
      type: "application" as QuestionType,
      text: "Five nodes, two failures tolerated. What exactly breaks when a third fails?",
      options: [
        "Reads — they now need all nodes",
        "Writes — no majority of five is reachable",
        "Nothing — consensus needs only two nodes",
        "Only leadership handoff slows down",
      ],
      correctIndices: [1],
      explanation:
        "With 5 nodes, a majority is 3. Two down leaves 3 — still a quorum. A third failure leaves at most 2, so writes (and elections) can no longer commit, though reads may still be served stale.",
      maxScore: 10,
      criteria:
        "A confuses read and write quorums; C contradicts the majority rule; D understates the failure to a latency issue.",
      expectedConcepts: ["majority = 3 of 5", "quorum lost → writes blocked"],
    }),
    multi({
      type: "critical_thinking" as QuestionType,
      text: "Which statements about the caching failure are true? (Select all that apply)",
      options: [
        "The composite listing cached the same data under a second identity",
        "The database had been corrupted by the edit",
        "Invalidating one key left another copy of the same data live",
        "Caching at multiple layers per data type multiplies invalidation surface",
        "The write path itself was rolled back",
      ],
      correctIndices: [0, 2, 3],
      explanation:
        "The bug was dual cache identities for one datum plus layered caching. The database was fine and the write committed — only the read path served stale composites.",
      maxScore: 15,
      criteria:
        "Options 1 and 5 describe a write-path/database failure that didn't happen; the three correct options describe the actual dual-identity cache problem.",
      expectedConcepts: ["duplicate cache identity", "partial invalidation", "cache layering"],
    }),
  ],
};

const renderingBriefing: MockBriefing = {
  title: "Engineering Intelligence — The Pixel Budget",
  description:
    "Why interaction latency is the metric that matters, a deep dive into the browser's render pipeline, and the list layout that quietly cost 40MB of memory.",
  category: "performance and security",
  difficulty: "easy",
  readingMinutes: 5,
  keyLearningPoints: [
    "The browser pipeline is layout → paint → composite; each CSS property maps to a subset of it.",
    "transform and opacity are compositor-only — that's why they animate at 60fps.",
    "Infinite lists stay fast by mounting only what's visible; every mounted row is real memory.",
  ],
  contentMd: `**Engineering Intelligence — Daily Engineering Radar**
*Interaction latency, the render pipeline, and the list that ate your RAM.*

---

#### Story: The industry finally picked a latency metric

**What happened** — Interaction latency (how fast a page responds to a tap) became the headline performance number across tools and dashboards.

**Background** — A page feels "instant" under ~100ms of response. Older metrics measured loading, not responsiveness — a page can load fast and still feel broken when you click.

**How it works** — The browser times real interactions: input → next paint. Long tasks on the main thread (big renders,同步 layout) are what make that number bad.

**Why engineers care** — It moves the work to where users feel it: main-thread discipline, fewer forced layouts, smaller bundles per interaction.

**Key takeaway** — Optimize the tap, not just the load.

---

#### Technical deep dive: the browser's render pipeline

**The problem** — You change a style. What actually happens, and why does it cost what it costs?

**Plain-language concept** — Three stages: *layout* computes geometry, *paint* fills pixels, *composite* stacks layers on the GPU. Every CSS property maps to a subset of these stages.

**Mechanism, step by step** — (1) You change a property. (2) If it affects geometry (width, top), layout re-runs for affected nodes. (3) If it affects pixels (color, background), paint re-runs. (4) Composite-only properties (transform, opacity) skip both — the GPU moves an already-painted layer.

**Real-system example** — Animating left: 0→100px forces layout+paint every frame; transform: translateX(0→100px) composites at full frame rate on the same hardware.

**When it matters** — Any animation, scroll effect, drag interaction, or page transition.

**Common misconception** — "CSS animations are automatically GPU-accelerated." Only composite-friendly properties are; animating layout properties through CSS is just as expensive.

**Key takeaway** — Pick properties by pipeline stage, not by habit.

---

#### Engineering in practice: the list that ate 40MB

A product page rendered 2,000 rows into a scrollable list. It loaded fine — then memory climbed and scrolling stuttered on mid-range phones.

**Why it happens** — Every mounted row is DOM nodes, listeners, and often its own layer. 2,000 rows ≈ tens of thousands of nodes doing nothing for 1,990 of them.

**How engineers handle it** — Virtualization: render only the visible window plus a small overscan, recycle nodes as you scroll. Same data, ~30 rows in memory.

**Key takeaway** — Render what's visible; treat the rest as data.

---

#### One question to think about

Your animation runs at 60fps with transform but drops frames with width. What does that tell you about where the frame time is going?`,
  questions: [
    mc({
      type: "conceptual" as QuestionType,
      text: "Animating which property skips BOTH layout and paint?",
      options: ["width", "top", "opacity", "background-color"],
      correctIndices: [2],
      explanation:
        "opacity (like transform) is compositor-only: the GPU blends an already-painted layer. width and top force layout; background-color forces paint.",
      maxScore: 10,
      criteria:
        "width and top are the classic layout-forcing traps; background-color forces paint — all three distractors are real pipeline stages of other properties.",
      expectedConcepts: ["compositor-only properties", "layout vs paint cost"],
    }),
    mc({
      type: "problem_solving" as QuestionType,
      text: "A 2,000-row list stutters and eats memory. The core fix is to…",
      options: [
        "memoize each row component",
        "render only the visible window (virtualization)",
        "move the list into a web worker",
        "lazy-load the list's images",
      ],
      correctIndices: [1],
      explanation:
        "The cost is the mounted DOM itself. Virtualization keeps ~visible rows in the tree and recycles them, so memory and scroll cost stay flat regardless of total rows.",
      maxScore: 10,
      criteria:
        "A reduces re-render cost but not the 2,000 mounted rows; C can't move DOM off the main thread; D addresses a different resource.",
      expectedConcepts: ["virtualization", "mounted DOM is the cost"],
    }),
    multi({
      type: "critical_thinking" as QuestionType,
      text: "Which of these are true of the render pipeline? (Select all that apply)",
      options: [
        "Layout computes geometry; paint fills pixels",
        "transform changes are handled by the compositor on the GPU",
        "CSS animations of layout properties are automatically GPU-accelerated",
        "display: none nodes never reach the render tree",
        "Paint-only properties like background-color skip layout",
      ],
      correctIndices: [0, 1, 3, 4],
      explanation:
        "The one false statement is the common misconception: CSS-animating layout properties is exactly as expensive as JS-animating them — only composite-friendly properties get the GPU path.",
      maxScore: 15,
      criteria:
        "Option 2 is the deliberate misconception from the deep dive; the other four are each true pipeline facts taught in the briefing.",
      expectedConcepts: ["pipeline stages", "compositor properties", "render tree", "display:none"],
    }),
  ],
};

const mockBriefings: MockBriefing[] = [agentBriefing, consensusBriefing, renderingBriefing];

/** Deterministic 0..max score derived from identity + question. */
export function mockScore(seed: string, max: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % (max + 1);
}

const FEEDBACK_HIGH = [
  "Strong answer — you applied the concepts correctly and addressed every criterion.",
  "Excellent reasoning. You covered the expected concepts and the trade-offs.",
  "Very good — real understanding rather than recall. One nuance was missing.",
];

const FEEDBACK_MID = [
  "Decent answer, but an important concept is missing — revisit the key learning points.",
  "Partially correct. The core intuition is there; a key mechanism is unexplained.",
  "You restated the briefing without applying the concept to the scenario.",
];

const FEEDBACK_LOW = [
  "The answer misses the main concept — reread the deep dive's mechanism section.",
  "This looks like recall rather than understanding. Focus on why the mechanism behaves as it does.",
  "The response shows a fundamental misunderstanding of the concept.",
];

export function mockFeedback(seed: string, score: number, max: number): string {
  const ratio = max > 0 ? score / max : 0;
  const pool = ratio >= 0.75 ? FEEDBACK_HIGH : ratio >= 0.4 ? FEEDBACK_MID : FEEDBACK_LOW;
  return pool[Math.abs(mockScore(seed, pool.length)) % pool.length];
}

export function pickMockChallenge(date: string, briefingCount: number): GeneratedChallenge {
  const briefing = mockBriefings[briefingCount % mockBriefings.length];
  void date;
  return {
    ...briefing,
    // Align the mock's deep-dive label with the real rotation for coherence.
    category: briefing.category,
    questions: briefing.questions,
  };
}

/** Exposed for tests/seed to mirror the real deep-dive rotation. */
export function mockDeepDiveTopic(briefingCount: number): string {
  return deepDiveTopic(briefingCount);
}
