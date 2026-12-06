/**
 * The learning curriculum.
 *
 * Challenges are not random daily topics: generation walks a fixed, ordered
 * curriculum of two tracks — frontend and AI — alternating between them each
 * day. Each lesson is designed to build on the ones before it, so the daily
 * article forms a coherent course. The generator picks the first not-yet-used
 * topic in the interleaved sequence, which keeps progression deterministic
 * even if days are skipped.
 */

export type CurriculumTopic = {
  /** Stable identifier stored in challenges.category. */
  name: string;
  /** Working title for the article. */
  title: string;
  /** What the lesson teaches, one or two sentences. */
  summary: string;
  /** Concepts the article must cover, in teaching order. */
  concepts: string[];
};

export const frontendTrack: CurriculumTopic[] = [
  {
    name: "How the Browser Renders a Page",
    title: "From HTML to Pixels: How the Browser Renders a Page",
    summary:
      "The pipeline from parsed HTML to painted pixels: DOM and CSSOM construction, layout, paint, and compositing — and which operations force which stages to re-run.",
    concepts: [
      "DOM and CSSOM construction",
      "render tree",
      "layout/reflow vs paint vs composite",
      "why transform and opacity are cheap",
    ],
  },
  {
    name: "Semantic HTML and Accessibility",
    title: "Markup That Means Something: Semantic HTML and Accessibility",
    summary:
      "Why semantic elements and correct document structure do most accessibility work for free, and where ARIA fits in — plus keyboard and screen-reader fundamentals.",
    concepts: [
      "landmark elements and document outline",
      "accessible names and roles",
      "keyboard focus order",
      "when ARIA helps and when it harms",
    ],
  },
  {
    name: "CSS Layout: Flexbox and Grid",
    title: "Solving Layout for Real: Flexbox and Grid",
    summary:
      "The mental models behind Flexbox (one axis, distributed space) and Grid (two dimensions, explicit structure), and how to choose between them for real component layouts.",
    concepts: [
      "main vs cross axis in flexbox",
      "flex-grow/shrink/basis",
      "explicit and implicit grid tracks",
      "alignment model shared by both",
    ],
  },
  {
    name: "Responsive Design and Container Queries",
    title: "Responsive Beyond the Viewport: Container Queries and Fluid Design",
    summary:
      "From media queries to container queries and fluid sizing: making components adapt to their context instead of the viewport.",
    concepts: [
      "media queries and breakpoints",
      "container queries and cqw units",
      "clamp() and fluid typography",
      "intrinsic vs explicit responsiveness",
    ],
  },
  {
    name: "The JavaScript Event Loop",
    title: "Why JavaScript Feels Simultaneous: The Event Loop, Microtasks, and Promises",
    summary:
      "How a single-threaded language powers concurrent-feeling apps: the call stack, task queues, microtask checkpoints, and what async/await really desugars to.",
    concepts: [
      "call stack and task queue",
      "microtasks run before the next task",
      "promise states and chaining",
      "async/await as promise syntax",
    ],
  },
  {
    name: "Closures and the JS Object Model",
    title: "Closures, Prototypes, and `this`: The JavaScript Object Model",
    summary:
      "The mechanisms underneath everyday JS: lexical scope and closures, the prototype chain, and how `this` binding actually gets decided.",
    concepts: [
      "lexical scope and closures",
      "prototype chain and property lookup",
      "this binding rules",
      "classes as prototype sugar",
    ],
  },
  {
    name: "DOM Events and Delegation",
    title: "Listening Efficiently: DOM Events, Propagation, and Delegation",
    summary:
      "How events travel through the DOM, why capturing and bubbling exist, and how delegation powers both performance and frameworks.",
    concepts: [
      "capture and bubble phases",
      "event delegation",
      "preventDefault vs stopPropagation",
      "synthetic events in frameworks",
    ],
  },
  {
    name: "React's Rendering Model",
    title: "Reconciliation: How React Decides What to Re-Render",
    summary:
      "What actually happens between a state update and a DOM mutation: render phase vs commit phase, reconciliation, keys, and why identity matters more than equality.",
    concepts: [
      "render phase vs commit phase",
      "element identity and reconciliation",
      "keys and list diffing",
      "what triggers re-renders",
    ],
  },
  {
    name: "React State and Context",
    title: "State Where It Belongs: Local State, Context, and Composition",
    summary:
      "Choosing where state lives: component state, lifting state up, context for genuinely global values, and why prop-drilling is usually a composition problem.",
    concepts: [
      "colocation and lifting state up",
      "context re-render costs",
      "derived vs stored state",
      "composition over prop drilling",
    ],
  },
  {
    name: "React Hooks in Depth",
    title: "Hook Rules, Dependencies, and Stale Closures",
    summary:
      "The mechanics of useEffect and friends: dependency arrays, cleanup, stale closures, and how to restructure effects instead of fighting them.",
    concepts: [
      "dependency arrays and effect timing",
      "cleanup functions",
      "stale closures",
      "you might not need an effect",
    ],
  },
  {
    name: "Server Components and the App Router",
    title: "Server Components: Rethinking Where UI Runs",
    summary:
      "How React Server Components change the client/server split: the RSC payload, the server/client boundary, and what can cross it.",
    concepts: [
      "RSC payload and serialization",
      "server/client component boundary",
      "what can be async where",
      "client components as islands",
    ],
  },
  {
    name: "Data Fetching and Caching in Next.js",
    title: "Fetching Data in the App Router: Request Deduplication and Caching",
    summary:
      "How Next.js caches fetches, functions, and pages — and how to reason about fresh vs stale data in a server-first architecture.",
    concepts: [
      "request memoization",
      "data cache and revalidation",
      "server actions for mutations",
      "cache invalidation strategies",
    ],
  },
  {
    name: "Web Performance and Core Web Vitals",
    title: "Fast by the Numbers: Core Web Vitals and the Rendering Pipeline",
    summary:
      "What LCP, INP, and CLS actually measure, which code decisions move them, and how to profile instead of guess.",
    concepts: [
      "LCP, INP, CLS defined",
      "long tasks and the main thread",
      "image and font loading strategy",
      "measure first: lab vs field data",
    ],
  },
  {
    name: "Frontend Security: XSS and Friends",
    title: "Trusting the Browser: XSS, CSRF, and Content Security Policy",
    summary:
      "The classic browser attacks, the framework defaults that mitigate them, and the few places developers still open holes.",
    concepts: [
      "XSS sinks and escaping",
      "CSRF and same-site cookies",
      "CSP as defense in depth",
      "dangerouslySetInnerHTML and friends",
    ],
  },
  {
    name: "Testing Frontend Applications",
    title: "Tests You Won't Delete: A Frontend Testing Strategy",
    summary:
      "Unit, component, and E2E tests on the testing trophy: what to test at each level, what to mock, and how to keep the suite fast and trusted.",
    concepts: [
      "test behavior, not implementation",
      "component testing with user-centric queries",
      "E2E for critical flows",
      "flakiness sources and fixes",
    ],
  },
  {
    name: "Design Systems with Tailwind",
    title: "Design Tokens to Components: Building a Design System with Tailwind",
    summary:
      "How design tokens map to Tailwind's theme layer, how to compose consistent components, and where the abstraction boundaries should sit.",
    concepts: [
      "design tokens and the theme layer",
      "component composition patterns",
      "variants and class merging",
      "when to escape the utility layer",
    ],
  },
];

export const aiTrack: CurriculumTopic[] = [
  {
    name: "How LLMs Work",
    title: "Tokens, Context Windows, and Sampling: How LLMs Actually Work",
    summary:
      "A working mental model of a language model: tokenization, the context window, next-token prediction, and why temperature and top-p change the output.",
    concepts: [
      "tokenization and its cost quirks",
      "context window as working memory",
      "next-token prediction",
      "temperature, top-p, and determinism",
    ],
  },
  {
    name: "Prompt Engineering That Works",
    title: "Prompts as Programs: Structure, Examples, and Constraints",
    summary:
      "Why some prompts work and others don't: role and task separation, few-shot examples, output constraints, and iterating with an eval instead of vibes.",
    concepts: [
      "explicit task and role framing",
      "few-shot examples",
      "output constraints and format control",
      "prompt iteration as engineering",
    ],
  },
  {
    name: "Structured Outputs",
    title: "No More Parsing Hope: Structured Outputs and Schema Validation",
    summary:
      "Getting reliable JSON out of LLMs: JSON mode vs schema-constrained decoding, validation with Zod, and repair strategies when models drift.",
    concepts: [
      "json mode vs schema-guided decoding",
      "zod validation at the boundary",
      "retry and repair strategies",
      "why structure beats prose for pipelines",
    ],
  },
  {
    name: "Embeddings and Vector Search",
    title: "Meaning as Geometry: Embeddings and Vector Search",
    summary:
      "How text becomes vectors that encode similarity, how vector search works, and where cosine similarity quietly misleads you.",
    concepts: [
      "embedding spaces and similarity",
      "chunking strategies",
      "vector indexes (ANN search)",
      "similarity is not relevance",
    ],
  },
  {
    name: "Retrieval-Augmented Generation",
    title: "RAG in Practice: Grounding Models in Your Data",
    summary:
      "The full RAG loop — retrieve, augment, generate — and the failure modes at each step, from bad chunking to ignoring the context.",
    concepts: [
      "the retrieve-augment-generate loop",
      "chunking and metadata",
      "context assembly and position bias",
      "grounding and citation",
    ],
  },
  {
    name: "Tool Use and Function Calling",
    title: "Letting Models Act: Tool Use and Function Calling",
    summary:
      "How models call your code: tool schemas, the tool-call loop, validation at the boundary, and designing tools the model can actually use.",
    concepts: [
      "tool schemas and parameter generation",
      "the call-validate-execute loop",
      "error messages as prompt feedback",
      "tool design for reliability",
    ],
  },
  {
    name: "Building Agents",
    title: "Agents Without Hype: Loops, Planning, and Guardrails",
    summary:
      "What turns a tool-using model into an agent — the orchestration loop — and the guardrails that keep autonomous behavior safe and cheap.",
    concepts: [
      "the agent loop (model + tools + state)",
      "planning and decomposition",
      "step budgets and cost control",
      "human-in-the-loop checkpoints",
    ],
  },
  {
    name: "Streaming and AI UX",
    title: "Milliseconds Matter: Streaming, Latency, and AI Interface Patterns",
    summary:
      "Why perceived latency dominates AI product UX: token streaming, optimistic rendering, and interface patterns for slow, probabilistic systems.",
    concepts: [
      "token streaming and TTFB",
      "optimistic UI for generations",
      "loading states that build trust",
      "handling regenerations and edits",
    ],
  },
  {
    name: "Evaluating LLM Applications",
    title: "Evals Before Features: Measuring LLM Application Quality",
    summary:
      "How to know your AI feature works: deterministic checks, LLM-as-judge, golden datasets, and wiring evals into CI so regressions ship-stop.",
    concepts: [
      "eval datasets and golden examples",
      "deterministic vs judge-based scoring",
      "regression testing prompts",
      "sampling production traffic",
    ],
  },
  {
    name: "Model Routing and Cost Engineering",
    title: "Right Model for the Job: Routing, Caching, and Cost Engineering",
    summary:
      "Treating models as a cost/quality market: cascading small-to-large, response caching, and where the money actually goes in AI features.",
    concepts: [
      "model cascades and fallbacks",
      "prompt and response caching",
      "token cost math",
      "quality/latency/cost triangle",
    ],
  },
  {
    name: "Prompting vs RAG vs Fine-Tuning",
    title: "Customizing Model Behavior: Prompting, RAG, and Fine-Tuning Compared",
    summary:
      "The three ways to bend a model to your domain, their real costs, and a decision framework for choosing between them.",
    concepts: [
      "what each approach changes",
      "knowledge vs behavior vs format",
      "cost and maintenance profiles",
      "the default ordering (prompt first)",
    ],
  },
  {
    name: "AI Safety in Products",
    title: "Shipping AI Responsibly: Injection, Leakage, and Guardrails",
    summary:
      "The product-level security model for AI features: prompt injection, data leakage through context, and layered guardrails that actually hold.",
    concepts: [
      "prompt injection vectors",
      "context is the trust boundary",
      "output filtering and allowlists",
      "abuse monitoring and rate limits",
    ],
  },
];

/**
 * The interleaved teaching order: frontend and AI lessons alternate, each
 * track internally progressing. Day 1 → frontend[0], day 2 → ai[0],
 * day 3 → frontend[1], and so on.
 */
export const curriculumOrder: CurriculumTopic[] = Array.from(
  { length: Math.max(frontendTrack.length, aiTrack.length) },
  (_, i) => [frontendTrack[i], aiTrack[i]]
)
  .flat()
  .filter((t): t is CurriculumTopic => Boolean(t));

/** Lookup by the name stored in challenges.category. */
export function topicByName(name: string): CurriculumTopic | undefined {
  return curriculumOrder.find((t) => t.name === name);
}

/**
 * Picks the next lesson: the first topic in curriculum order that no existing
 * challenge has covered yet. When the whole curriculum is exhausted, it
 * restarts from the beginning (skipping used topics again).
 */
export function pickNextTopic(usedTopics: string[]): CurriculumTopic {
  const used = new Set(usedTopics.map((t) => t.toLowerCase()));
  return curriculumOrder.find((t) => !used.has(t.name.toLowerCase())) ?? curriculumOrder[0];
}

/** The topic that follows `current` in teaching order (for lesson previews). */
export function nextTopicAfter(current: CurriculumTopic): CurriculumTopic {
  const index = curriculumOrder.findIndex((t) => t.name === current.name);
  return curriculumOrder[(index + 1) % curriculumOrder.length];
}
