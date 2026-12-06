import type { CurriculumTopic } from "./curriculum";
import type { Difficulty, QuestionType } from "./schemas";

/**
 * Deterministic mock AI for local development (DEV_FALLBACKS=true with no
 * OPENROUTER_API_KEY). Same Zod schemas as the real service, zero network —
 * every UI path is exercisable offline.
 *
 * Full hand-written articles exist for the first three curriculum lessons;
 * later topics reuse a canned article body with the correct lesson metadata
 * (title/category/description), which is fine for development purposes.
 */

type MockArticle = {
  description: string;
  difficulty: Difficulty;
  readingMinutes: number;
  keyLearningPoints?: string[];
  contentMd: string;
  questions: {
    type: QuestionType;
    text: string;
    maxScore: number;
    criteria: string;
    expectedConcepts: string[];
    referenceAnswer: string;
  }[];
};

const browserRendering: MockArticle = {
  description:
    "The pipeline from parsed HTML to painted pixels — DOM, CSSOM, layout, paint, and compositing — and why transform and opacity animations are cheap.",
  difficulty: "medium",
  readingMinutes: 7,
  keyLearningPoints: [
    "The browser builds a DOM from HTML and a CSSOM from styles, then merges them into a render tree.",
    "Layout (reflow) computes geometry; paint fills pixels; compositing stacks layers on the GPU.",
    "transform and opacity changes skip layout and paint entirely — the reason GPU-accelerated animation is smooth.",
  ],
  contentMd: `## From bytes to a render tree

The browser parses HTML into the **DOM** and CSS into the **CSSOM**. Neither alone can draw anything: the render tree — DOM nodes matched with their computed styles — is what actually gets laid out.

\`\`\`html
<!-- display:none nodes are parsed but never reach the render tree -->
<p style="display: none">invisible</p>
\`\`\`

## Layout, paint, composite

**Layout** (reflow) computes the geometry of every visible node. **Paint** fills in text, colors, images into layers. **Composite** stacks those layers on the GPU. The cost ladder matters:

- Changing geometry (width, top, font-size) → layout + paint + composite
- Changing paint-only properties (color, background) → paint + composite
- Changing \`transform\` or \`opacity\` → composite only

\`\`\`css
/* Triggers layout on every frame — jank */
.bad { left: calc(50% + var(--x)); }
/* Compositor-only — stays at 60fps */
.good { transform: translateX(var(--x)); }
\`\`\`

## Why this drives everything else

React re-renders, Tailwind class choices, and animation libraries all bottom out in this pipeline. The DevTools Performance panel's purple (layout), green (paint), and yellow-ish (composite) bars are this exact model made visible. When an interaction feels janky, the first question is always: which stage did I just force?`,
  questions: [
    {
      type: "conceptual" as QuestionType,
      text: "Explain why animating `transform` stays smooth at 60fps while animating `left` often drops frames, even though both 'move the element'.",
      maxScore: 10,
      criteria:
        "The answer must map each property to its pipeline stages: left changes geometry forcing layout then paint then composite each frame, while transform can be handled by the compositor on the GPU without re-running layout or paint.",
      expectedConcepts: [
        "left forces layout/reflow",
        "transform is compositor-only",
        "GPU compositing vs main-thread layout",
      ],
      referenceAnswer:
        "Changing left invalidates the element's geometry, so every frame the browser re-runs layout, paint, and compositing on the main thread. transform is applied by the compositor to an already-painted layer on the GPU, skipping layout and paint entirely, which keeps frame times short and animation smooth.",
    },
    {
      type: "application" as QuestionType,
      text: "A modal's entrance animation is janky. It animates width, height, and background-color. Redesign the animation using the rendering pipeline knowledge.",
      maxScore: 10,
      criteria:
        "The answer must replace geometry animation (width/height) with compositor-friendly alternatives — transform: scale for size and opacity for fade-in — and justify that layout is skipped, ideally with a note about scale distorting children and the fixed-size layer trick.",
      expectedConcepts: [
        "width/height force layout",
        "transform: scale + opacity",
        "content distortion trade-off",
      ],
      referenceAnswer:
        "Render the modal at final size, then animate transform: scale(0.95→1) and opacity(0→1) — both compositor-only. If children would distort under scale, keep the modal's layer fixed and animate a clipped wrapper instead. Background-color changes are paint-only, so fading a translucent overlay with opacity is cheaper than animating color.",
    },
    {
      type: "critical_thinking" as QuestionType,
      text: "`display: none` and `visibility: hidden` both hide content. Compare what each does in the DOM, the render tree, and the accessibility tree.",
      maxScore: 10,
      criteria:
        "The answer must distinguish: display:none removes the subtree from layout AND the accessibility tree; visibility:hidden keeps layout space (or not) but still hides from a11y; and content must be in the render tree to be exposed to assistive tech.",
      expectedConcepts: [
        "display:none removes from render tree",
        "visibility:hidden keeps geometry",
        "accessibility tree follows the render tree",
      ],
      referenceAnswer:
        "With display:none the subtree never enters the render tree — no layout box, no paint, and nothing exposed to the accessibility tree. visibility:hidden keeps the element in layout (occupying space by default) but paints nothing and is also hidden from assistive tech. So neither is 'accessible-invisible': for screen-reader-only content you need visually-hidden styling that keeps a render-tree presence.",
    },
    {
      type: "problem_solving" as QuestionType,
      text: "A scroll-triggered reveal effect adds a class to 200 elements as they enter the viewport, and scrolling stutters on mid-range phones. Diagnose with the pipeline model and propose a fix.",
      maxScore: 10,
      criteria:
        "The answer must hypothesize that per-element class changes are forcing layout/paint on the main thread during scroll (long tasks), and propose compositor-only reveals (transform/opacity), containing layers will-change sparingly, and batching via IntersectionObserver instead of scroll handlers.",
      expectedConcepts: [
        "layout thrash during scroll",
        "IntersectionObserver batching",
        "transform/opacity reveals",
        "will-change layer promotion cost",
      ],
      referenceAnswer:
        "Adding classes that change layout properties forces layout+paint for many nodes mid-scroll, and scroll handlers make it worse by running synchronously. Fix: observe elements with IntersectionObserver (off the hot path), reveal with transform/opacity so frames composite without re-layout, and promote layers with will-change only where needed — every promoted layer costs memory.",
    },
  ],
};

const howLlmsWork: MockArticle = {
  description:
    "A working mental model of a language model: tokenization, the context window as working memory, next-token prediction, and what sampling controls really do.",
  difficulty: "easy",
  readingMinutes: 8,
  keyLearningPoints: [
    "Models read and write tokens, not words — pricing, limits, and quirks all follow from tokenization.",
    "The context window is the model's entire working memory; nothing outside it exists for the current request.",
    "Output is sampled from a probability distribution; temperature and top-p shape that distribution, they don't fetch facts.",
  ],
  contentMd: `## Tokens: the unit of everything

Models process **tokens** — subword chunks produced by a fixed tokenizer. A 1,000-word English document is roughly 1,300 tokens; code, non-English text, and unusual formats can be far more expensive. Every price, every context limit, every "why did it choke on my JSON" moment traces back to tokenization.

## The context window is all there is

Within a single request, the model's working memory is the context window: system prompt, conversation history, retrieved documents, and its own past replies all live there. The model has no memory *between* requests — "remembering" means re-sending text, which is why chat history grows costs quadratically and why retrieval (later in this course) exists.

## Next-token prediction, sampled

A language model outputs a probability distribution over the next token. What you receive is *sampled* from it:

- \`temperature = 0\` → (near-)deterministic: always the likeliest token
- \`temperature = 1\` → sample according to the distribution
- \`top-p\` → sample only from tokens covering the top p% of probability mass

\`\`\`ts
const result = await generateText({
  model: openrouter("vendor/model"),
  prompt: "Explain what the previous lesson covered",
  temperature: 0,   // deterministic — good for evaluation
  // temperature: 0.7 — good for drafting copy
});
\`\`\`

## Why this matters for product work

Sampling controls change *style variance*, not correctness. Asking a model to "be creative" with temperature 0 does nothing; asking it to cite sources doesn't make it stop inventing them. Both problems have structural fixes — schemas, retrieval, validation — which the next lessons build into real patterns.`,
  questions: [
    {
      type: "conceptual" as QuestionType,
      text: "Explain why a chat conversation's token cost grows faster than the number of messages, and what that implies for long-running chat features.",
      maxScore: 10,
      criteria:
        "The answer must explain that the entire history is re-sent every turn, so cost per turn grows with total history (quadratic-ish over a conversation), and imply strategies: trimming/summarizing history, retrieval instead of full history, and budgeting context.",
      expectedConcepts: [
        "full history re-sent each turn",
        "cost grows superlinearly",
        "summarization or retrieval to bound context",
      ],
      referenceAnswer:
        "The model has no memory between requests, so every turn re-sends the whole conversation as context. Turn N costs proportional to N, so the total scales roughly with the square of message count. Products bound this by truncating or summarizing old turns, or by retrieving only relevant history — trading completeness for cost and latency.",
    },
    {
      type: "application" as QuestionType,
      text: "You need an LLM to extract invoice fields as JSON. teammate A sets temperature 0.9 'for reliability'; teammate B wants the model to 'try harder'. Using the mental model, set the parameters and justify.",
      maxScore: 10,
      criteria:
        "The answer must set temperature low (0) for deterministic extraction, note that sampling params affect variance not correctness, and point out that JSON reliability comes from structural constraints (schema/JSON mode) — the subject of a later lesson — not from exhortation.",
      expectedConcepts: [
        "low temperature for extraction",
        "sampling ≠ correctness",
        "structure beats exhortation",
      ],
      referenceAnswer:
        "Use temperature 0: extraction wants the likeliest continuation, not variety. A's 0.9 maximizes variance — the opposite of reliability. B's 'try harder' changes nothing: sampling controls and adjectives don't alter the model's knowledge. Reliability comes from constraining output structure (JSON schema mode) and validating with a parser, which later lessons cover in depth.",
    },
    {
      type: "critical_thinking" as QuestionType,
      text: "A teammate claims: 'temperature 0 means the model always gives the same answer and can't be wrong.' Untangle the two halves of that claim.",
      maxScore: 10,
      criteria:
        "The answer must grant that temperature 0 makes output (near-)deterministic but stress that determinism means it reliably reproduces the same *sampled* answer — which can be wrong every single time, and note API-side nondeterminism means even 'always' is approximate.",
      expectedConcepts: [
        "deterministic sampling",
        "determinism ≠ correctness",
        "repeatable wrong answers",
      ],
      referenceAnswer:
        "Half right: temperature 0 picks the likeliest token each step, so output is near-deterministic (minor infra-level nondeterminism aside). But the likeliest continuation can be factually wrong, and at temperature 0 it will be wrong *consistently* — determinism reproduces errors as faithfully as successes. Consistency is a property of sampling, not a guarantee of truth.",
    },
    {
      type: "problem_solving" as QuestionType,
      text: "Your AI feature's token bill doubled after users started pasting large code files into chat. Design the context strategy for the feature.",
      maxScore: 10,
      criteria:
        "The answer must include measuring tokens first (code tokenizes densely), then a structural fix: never re-send whole files every turn — store them once, reference or retrieve relevant chunks, summarize or trim old turns, and set a per-request context budget with graceful degradation.",
      expectedConcepts: [
        "code tokenizes expensively",
        "retrieve/reference instead of re-send",
        "history trimming or summarization",
        "context budget",
      ],
      referenceAnswer:
        "First measure: code tokenizes at far more tokens per 'character of meaning' than prose. Then restructure: keep the file in a store and send only relevant excerpts (retrieval), summarize or truncate stale conversation turns, and enforce a per-request token budget — when the budget would overflow, drop the oldest, lowest-value content rather than failing. This trades a little recall for a predictable cost curve.",
    },
  ],
};

const semanticHtml: MockArticle = {
  description:
    "Why semantic elements and document structure do most accessibility work for free — and where ARIA helps versus harms.",
  difficulty: "easy",
  readingMinutes: 6,
  keyLearningPoints: [
    "Native elements ship with roles, keyboard behavior, and screen-reader semantics built in.",
    "The accessibility tree is derived from the DOM — semantics you remove must be re-added manually.",
    "ARIA is a patch layer: the first rule of ARIA is not to use ARIA when a native element exists.",
  ],
  contentMd: `## The free lunch

A \`<button>\` is focusable, responds to Enter and Space, announces itself as a button to screen readers, and can be disabled — all for zero lines of JavaScript. A \`<div onclick>\` has none of that. Semantic HTML is the highest-leverage accessibility decision you make, and it happens at the first keystroke, not in an audit at the end.

## The accessibility tree is derived

Screen readers don't read your DOM — they read an **accessibility tree** computed from it: roles, names, and states. Remove the native semantics (say, build a list as \`<div>\`s) and you must re-create each role and behavior by hand:

\`\`\`html
<!-- Rebuilding <button> badly -->
<div role="button" tabindex="0">Save</div>
<!-- …and you still owe keydown handling for Enter/Space -->
\`\`\`

## Where ARIA fits

ARIA annotates custom widgets that native HTML can't express (a combobox with a listbox popup, live regions, tab panels). It is a *patch*, not a foundation:

1. Native element with the right semantics? Use it.
2. Native element styled beyond recognition? Use it + CSS.
3. Genuinely custom widget? ARIA *plus* the keyboard behavior you now owe.

## Names matter more than roles

The most common failure isn't a missing role — it's a control with no **accessible name** (an icon-only button, an unlabelled input). Prefer visible text, \`aria-labelledby\` pointing at real text, or \`aria-label\` as a last resort.`,
  questions: [
    {
      type: "conceptual" as QuestionType,
      text: "Explain why replacing a native `<button>` with a clickable `<div>` costs more than just adding `role=\"button\"`.",
      maxScore: 10,
      criteria:
        "The answer must enumerate what native buttons provide — focusability, Enter/Space activation, disabled state, and screen-reader role — and note the div needs tabindex plus keydown handling for both keys, i.e., role alone restores only the announced name, not behavior.",
      expectedConcepts: [
        "native keyboard behavior is built in",
        "role only fixes the announced semantics",
        "tabindex and key handling owed manually",
      ],
      referenceAnswer:
        "The role attribute only changes what assistive tech announces. A native button also brings focusability, activation via Enter and Space, form semantics, and disabled behavior. A div with role=button still isn't focusable (tabindex needed), doesn't fire click on keyboard (both keydown handlers needed), and supports none of the state semantics — so you re-implement the widget piecemeal.",
    },
    {
      type: "application" as QuestionType,
      text: "Your team ships an icon-only toolbar (trash, copy, share) built from <a> elements with no text and no href. Identify every accessibility defect and fix it.",
      maxScore: 10,
      criteria:
        "The answer must flag: no accessible names, wrong element for an action (link without href is not focusable — should be button), and provide fixes — aria-label or visually-hidden text per control, and semantic <button> elements instead of anchor tags.",
      expectedConcepts: [
        "missing accessible names",
        "link without href is unfocusable",
        "button for actions",
        "aria-label or visually hidden text",
      ],
      referenceAnswer:
        "Three defects: (1) icon-only controls have no accessible name — add aria-label (or visually hidden text); (2) <a> without href is not focusable and is announced as nothing — toolbar actions are buttons, not links; (3) semantics mismatch — use <button type=\"button\"> so focus, keyboard activation, and role all come free. Result: <button type=\"button\" aria-label=\"Delete\">.",
    },
    {
      type: "critical_thinking" as QuestionType,
      text: "'ARIA makes custom widgets accessible.' Analyze this claim — what does adding ARIA to a custom widget actually provide, and what does it never provide?",
      maxScore: 10,
      criteria:
        "The answer must split ARIA's contribution (announced roles, states, relationships to assistive tech) from what it does not do (focus management, keyboard behavior, correct interaction logic), concluding ARIA is declarative description plus manual behavior owed by the developer.",
      expectedConcepts: [
        "ARIA affects the a11y tree only",
        "no behavior for free",
        "focus and keyboard still manual",
      ],
      referenceAnswer:
        "ARIA changes how the widget is *described* in the accessibility tree — roles, states, and relationships. It contributes zero behavior: no focus management, no key handling, no interaction logic. A custom listbox with role=listbox and aria-selected is still unfocusable divs until you implement arrow-key navigation and roving tabindex. ARIA is half the contract; JavaScript owes the other half.",
    },
    {
      type: "problem_solving" as QuestionType,
      text: "Design the accessible-name strategy for a large app with hundreds of icon buttons and form fields, so individual fixes don't rely on memory.",
      maxScore: 10,
      criteria:
        "The answer must prefer systematic defaults: visible text or aria-label conventions standardized in a shared Icon button component; inputs paired with <label for> (or wrapping) enforced by lint rules; testing via automated a11y scans checking for unnamed controls.",
      expectedConcepts: [
        "shared components encode defaults",
        "label association for inputs",
        "lint/CI enforcement",
        "automated a11y scanning",
      ],
      referenceAnswer:
        "Encode the rule once: an IconButton component whose required label prop renders aria-label (or hidden text), making the unnamed case a type error; inputs always paired via <label htmlFor> in a FormField component. Enforce with eslint-plugin-jsx-a11y and an axe scan in CI that fails on controls with empty accessible names — so compliance is structural, not per-PR vigilance.",
    },
  ],
};

const mockArticles: MockArticle[] = [browserRendering, howLlmsWork, semanticHtml];

function hash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Builds a GeneratedChallenge for the assigned curriculum topic.
 * The first three lessons have dedicated article bodies; other topics reuse
 * a canned body with correct lesson metadata (clearly placeholder content).
 */
export function pickMockChallenge(topic: CurriculumTopic) {
  const dedicated = dedicatedArticleFor(topic.name);
  const article = dedicated ?? mockArticles[hash(topic.name) % mockArticles.length];

  return {
    title: topic.title,
    description: dedicated?.description ?? topic.summary,
    category: topic.name,
    difficulty: article.difficulty,
    readingMinutes: article.readingMinutes,
    contentMd: article.contentMd,
    keyLearningPoints: dedicated?.keyLearningPoints ?? topic.concepts.slice(0, 4),
    questions: article.questions,
  };
}

function dedicatedArticleFor(topicName: string): MockArticle | null {
  const map: Record<string, MockArticle> = {
    "How the Browser Renders a Page": browserRendering,
    "How LLMs Work": howLlmsWork,
    "Semantic HTML and Accessibility": semanticHtml,
  };
  return map[topicName] ?? null;
}

/** Deterministic 0..max score derived from identity + question. */
export function mockScore(seed: string, max: number): number {
  return Math.abs(hash(seed)) % (max + 1);
}

const FEEDBACK_HIGH = [
  "Strong answer — you applied the concepts correctly and addressed every criterion. Try adding a concrete example from your own stack next time.",
  "Excellent reasoning. You covered the expected concepts and the trade-offs. The evaluation criteria were fully met.",
  "Very good. Your explanation shows real understanding rather than recall. One nuance was missing but the core is solid.",
];

const FEEDBACK_MID = [
  "Decent answer. You addressed the main idea but missed an important concept — revisit the key learning points for what's missing.",
  "Partially correct. The core intuition is there, but a key mechanism is unexplained. Focus on the 'why', not just the 'what'.",
  "You restated parts of the article correctly but didn't apply the concept to the scenario as asked.",
];

const FEEDBACK_LOW = [
  "The answer misses the main concept. Reread the section on the core mechanism and try explaining it in your own words.",
  "This looks like recall of the article rather than understanding. Focus on why the mechanism behaves the way it does.",
  "The response shows a fundamental misunderstanding of the concept. Review the key learning points before the next challenge.",
];

export function mockFeedback(seed: string, score: number, max: number): string {
  const ratio = max > 0 ? score / max : 0;
  const pool = ratio >= 0.75 ? FEEDBACK_HIGH : ratio >= 0.4 ? FEEDBACK_MID : FEEDBACK_LOW;
  return pool[Math.abs(hash(seed)) % pool.length];
}
