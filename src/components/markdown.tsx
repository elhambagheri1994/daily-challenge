import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { cn } from "@/lib/utils";

/**
 * Article renderer tuned for the Engineering Intelligence briefing:
 * skimmable, color-coded sections, and a clear hierarchy between the main
 * title, section headers (####), and story headlines (#####).
 * Server component — no client JS is shipped for the article itself.
 */

/** Color-codes the briefing's recurring sections by their heading text. */
function sectionStyle(heading: string): { color: string; icon?: string } {
  const h = heading.toLowerCase();
  if (h.includes("deep dive")) return { color: "text-violet-500 dark:text-violet-400", icon: "◈" };
  if (h.includes("practice")) return { color: "text-amber-500 dark:text-amber-400", icon: "▲" };
  if (h.includes("story") || h.includes("stories") || h.includes("news"))
    return { color: "text-sky-500 dark:text-sky-400", icon: "◆" };
  if (h.includes("question")) return { color: "text-emerald-500 dark:text-emerald-400", icon: "?" };
  return { color: "text-primary" };
}

/** Detects the briefing's bold teaching labels ("**What happened** — …"). */
const LABELS = [
  "what happened",
  "background",
  "how it works",
  "why engineers care",
  "why should engineers care",
  "key takeaway",
  "source",
  "the problem",
  "plain-language concept",
  "mechanism",
  "real-system example",
  "real system example",
  "when it matters",
  "common misconception",
  "why it happens",
  "how engineers handle it",
];

function isTeachingLabel(strongText: string): string | null {
  const lower = strongText.toLowerCase().replace(/[.:]$/, "").trim();
  return LABELS.find((label) => lower.startsWith(label)) ?? null;
}

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div
      className={cn(
        "max-w-none text-[15.5px] leading-7 text-foreground/90",
        className
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // The briefing's main bold title line: **Engineering Intelligence — …**
          // The page hero already shows the title, so this renders as a small
          // brand kicker; every other paragraph renders normally.
          p: ({ children }) => {
            const text = extractText(children);
            if (
              text.startsWith("Engineering Intelligence —") ||
              text.startsWith("Engineering Intelligence-")
            ) {
              return (
                <p className="text-[11px] font-bold tracking-[0.18em] text-primary/80 uppercase">
                  {children}
                </p>
              );
            }
            return <p className="my-3.5">{children}</p>;
          },
          em: ({ children }) => <em className="text-foreground/80 italic">{children}</em>,
          // #### Section headers (Deep dive / In practice / Stories)
          h4: ({ children }) => {
            const text = extractText(children);
            const style = sectionStyle(text);
            return (
              <h4 className="mt-10 mb-4 flex items-center gap-2.5 border-t pt-6 first:mt-0 first:border-t-0 first:pt-0">
                {style.icon && (
                  <span className={cn("text-base font-bold", style.color)}>{style.icon}</span>
                )}
                <span className="text-lg font-bold tracking-tight text-foreground">{children}</span>
                <span
                  className={cn("h-1 w-10 shrink-0 rounded-full opacity-60", "bg-current", style.color)}
                />
              </h4>
            );
          },
          // ##### Story headlines
          h5: ({ children }) => (
            <h5 className="mt-7 mb-3 flex items-start gap-2.5 text-[17px] font-bold leading-snug text-foreground">
              <span className="bg-brand-gradient mt-1.5 size-2 shrink-0 rounded-full" />
              {children}
            </h5>
          ),
          strong: ({ children }) => {
            const label = isTeachingLabel(extractText(children));
            if (label) {
              return (
                <strong className="mr-1.5 inline-block rounded-md bg-accent px-2 py-0.5 text-[13px] font-semibold tracking-wide text-accent-foreground uppercase">
                  {children}
                </strong>
              );
            }
            return <strong className="font-semibold text-foreground">{children}</strong>;
          },
          a: ({ href, children }) => (
            <a
              href={href}
              className="font-medium text-primary underline decoration-primary/40 underline-offset-2 transition-colors hover:decoration-primary"
              target="_blank"
              rel="noreferrer"
            >
              {children}
            </a>
          ),
          ul: ({ children }) => (
            <ul className="my-4 list-none space-y-2 pl-0">{children}</ul>
          ),
          ol: ({ children }) => <ol className="my-4 list-decimal space-y-1.5 pl-6">{children}</ol>,
          li: ({ children }) => (
            <li className="relative pl-5">
              <span className="bg-brand-gradient absolute top-[0.7rem] left-0 size-1.5 rounded-full" />
              {children}
            </li>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-5 rounded-lg border-l-4 border-primary bg-primary/[0.05] px-4 py-1 text-foreground">
              {children}
            </blockquote>
          ),
          code: ({ className: cls, children }) => {
            const isBlock = /language-/.test(cls ?? "");
            if (isBlock) {
              return (
                <code className={cn("block font-mono text-[13px] leading-6", cls)}>{children}</code>
              );
            }
            return (
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground">
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre className="my-5 overflow-x-auto rounded-lg border border-primary/15 bg-muted/60 p-4">
              {children}
            </pre>
          ),
          hr: () => <hr className="my-2 border-0" />,
          table: ({ children }) => (
            <div className="my-5 overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b bg-muted/50 px-3 py-2 text-left font-medium">{children}</th>
          ),
          td: ({ children }) => <td className="border-b px-3 py-2">{children}</td>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

/** Flattens React children into a plain string for text matching. */
function extractText(children: unknown): string {
  if (typeof children === "string") return children;
  if (typeof children === "number") return String(children);
  if (Array.isArray(children)) return children.map(extractText).join("");
  if (typeof children === "object" && children !== null && "props" in children) {
    const props = (children as { props: { children?: unknown } }).props;
    return extractText(props.children);
  }
  return "";
}
