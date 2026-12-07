import Link from "next/link";
import { CalendarDays, CheckCircle2, Clock, Flame, Lock, Sparkles } from "lucide-react";

import { Markdown } from "@/components/markdown";
import { QuizPanel } from "@/components/challenge/quiz-panel";
import { ReadingProgress } from "@/components/reading-progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScoreRing } from "@/components/ui/score-ring";
import { Separator } from "@/components/ui/separator";
import type { Challenge, Question, Submission } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDate, isDayEnded, isSubmissionOpen } from "@/lib/dates";
import { cn } from "@/lib/utils";

/**
 * Shared challenge rendering for today's home page and archived challenge pages.
 * Read-only data flows in; interactive quiz state stays in the client panel.
 */

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  medium: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  hard: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
};

export type ChallengeViewData = {
  challenge: Challenge;
  questions: Question[];
  submission: (Submission & { answers: QuestionAnswerRow[] }) | null;
};

type QuestionAnswerRow = {
  questionId: string;
  responseText: string;
  score: number | null;
  feedback: string | null;
};

export async function ChallengeView({
  data,
  notice,
}: {
  data: ChallengeViewData;
  notice?: string;
}) {
  const { challenge, questions, submission } = data;
  const user = await getCurrentUser();
  const dayEnded = isDayEnded(challenge.publishDate);
  const submissionOpen = isSubmissionOpen(challenge.publishDate);
  const evaluated = submission?.status === "evaluated";
  const showKeyPoints = dayEnded || evaluated;
  const maxTotal = questions.reduce((sum, q) => sum + q.maxScore, 0);
  const questionsById = new Map(questions.map((q) => [q.id, q]));

  return (
    <article className="space-y-8">
      <ReadingProgress />

      {/* Hero */}
      <header className="animate-fade-up bg-hero -mx-4 space-y-5 rounded-2xl px-4 py-6 sm:px-8 sm:py-10">
        {notice && (
          <p className="rounded-lg border border-primary/30 bg-primary/[0.06] px-4 py-2.5 text-sm text-foreground">
            {notice}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5 font-medium text-primary">
              <CalendarDays className="size-4" />
              {formatDate(challenge.publishDate)}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="size-4" />
              {challenge.readingMinutes} min read
            </span>
            <span
              className={cn(
                "rounded-md px-2 py-0.5 text-xs font-medium capitalize",
                DIFFICULTY_STYLES[challenge.difficulty]
              )}
            >
              {challenge.difficulty}
            </span>
            {submissionOpen ? (
              <Badge className="animate-pulse-soft bg-brand-gradient border-transparent">
                Live now
              </Badge>
            ) : (
              <Badge variant="outline">Closed</Badge>
            )}
          </div>
        </div>

        <h1 className="text-gradient max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
          {challenge.title}
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">{challenge.description}</p>

        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="secondary" className="gap-1.5 px-3 py-1 text-sm">
            <Sparkles className="size-3.5 text-primary" />
            {challenge.category}
          </Badge>
          {dayEnded && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/challenges/${challenge.publishDate}/results`}>View results</Link>
            </Button>
          )}
        </div>
      </header>

      {submission && (
        <SubmissionSummary submission={submission} maxTotal={maxTotal} />
      )}

      {/* Article */}
      <Card className="animate-fade-up delay-1">
        <CardContent className="px-6 py-2 sm:px-10">
          <Markdown>{challenge.contentMd}</Markdown>
        </CardContent>
      </Card>

      {showKeyPoints && (
        <Card className="animate-fade-up delay-2 border-primary/30 bg-primary/[0.03]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Flame className="size-4 text-primary" /> Key learning points
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 sm:grid-cols-2">
              {challenge.keyLearningPoints.map((point, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-foreground/90">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                  {point}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Separator className="bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

      {/* Questions */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Test your understanding</h2>
          <span className="text-sm text-muted-foreground">
            {questions.length} questions · {maxTotal} points
          </span>
        </div>

        {submission ? (
          submission.status === "failed" ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
                <Lock className="size-6 text-muted-foreground" />
                Your answers were received but evaluation failed. An admin can retry grading —
                your submission is safely stored.
              </CardContent>
            </Card>
          ) : submission.status === "evaluating" ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
                <span className="animate-pulse-soft text-base font-medium text-foreground">
                  Grading in progress…
                </span>
                Refresh in a moment to see your results.
              </CardContent>
            </Card>
          ) : null
        ) : (
          <QuizPanel
            challengeId={challenge.id}
            questions={questions.map((q) => ({
              id: q.id,
              position: q.position,
              type: q.type,
              format: q.format,
              text: q.text,
              maxScore: q.maxScore,
              options: q.options,
            }))}
            signedIn={Boolean(user)}
            submitDisabled={!submissionOpen}
            disabledReason={
              dayEnded
                ? "This challenge has ended — check the results page."
                : "Submissions are closed for this challenge."
            }
          />
        )}
      </section>
    </article>
  );

  function SubmissionSummary({
    submission,
    maxTotal,
  }: {
    submission: Submission & { answers: QuestionAnswerRow[] };
    maxTotal: number;
  }) {
    const score = submission.totalScore ?? 0;
    const percent = maxTotal > 0 ? score / maxTotal : 0;
    const great = percent >= 0.75 && submission.status === "evaluated";

    return (
      <Card
        className={cn(
          "animate-celebrate border-primary/30",
          great && "bg-gradient-to-b from-primary/[0.08] to-transparent"
        )}
      >
        <CardContent className="flex flex-col items-center gap-6 px-6 py-6 sm:flex-row sm:px-10">
          {submission.status === "evaluated" ? (
            <>
              <ScoreRing score={score} max={maxTotal} size={104} />
              <div className="flex-1 space-y-2 text-center sm:text-left">
                {great ? (
                  <p className="text-xl font-bold">
                    Excellent work — top-tier understanding! 🎉
                  </p>
                ) : percent >= 0.4 ? (
                  <p className="text-xl font-bold">Solid — with room to sharpen.</p>
                ) : (
                  <p className="text-xl font-bold">Tough one — the learnings matter most.</p>
                )}
                <p className="text-sm text-muted-foreground">
                  Detailed feedback per question below. Results are public once the day ends.
                </p>
                <Button asChild size="sm" variant="outline">
                  <Link href="/leaderboard">See the leaderboard</Link>
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              {submission.status === "failed"
                ? "Evaluation failed — an admin can retry grading. Your answers are safely stored."
                : "Grading in progress — refresh in a moment to see your results."}
            </p>
          )}
        </CardContent>

        {submission.status === "evaluated" && (
          <CardContent className="space-y-3 border-t px-6 pt-6 sm:px-10">
            {submission.answers
              .slice()
              .sort((a, b) => {
                const posA = questionsById.get(a.questionId)?.position ?? 0;
                const posB = questionsById.get(b.questionId)?.position ?? 0;
                return posA - posB;
              })
              .map((row) => {
                const question = questionsById.get(row.questionId);
                if (!question) return null;
                const ratio =
                  question.maxScore > 0 ? (row.score ?? 0) / question.maxScore : 0;
                return (
                  <div
                    key={row.questionId}
                    className="rounded-lg border bg-card/60 p-4 transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium">
                        {question.position + 1}. {question.text}
                      </p>
                      <Badge
                        variant={ratio >= 0.7 ? "default" : "secondary"}
                        className={cn("shrink-0 tabular-nums", ratio >= 0.7 && "bg-brand-gradient border-transparent")}
                      >
                        {row.score ?? "–"} / {question.maxScore}
                      </Badge>
                    </div>
                    {row.responseText && (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Your answer: <span className="font-medium">{row.responseText}</span>
                      </p>
                    )}
                    {row.feedback && (
                      <p className="mt-2 border-l-2 border-primary/50 pl-3 text-sm text-muted-foreground">
                        {row.feedback}
                      </p>
                    )}
                  </div>
                );
              })}
          </CardContent>
        )}
      </Card>
    );
  }
}
