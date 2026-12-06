import Link from "next/link";
import { CalendarDays, Clock, FlaskConical, ListChecks, Trophy } from "lucide-react";

import { Markdown } from "@/components/markdown";
import { QuizPanel } from "@/components/challenge/quiz-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { Challenge, Question, Submission } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDate, isDayEnded, isSubmissionOpen } from "@/lib/dates";

/**
 * Shared challenge rendering for today's home page and archived challenge pages.
 * Read-only data flows in; interactive quiz state stays in the client panel.
 */

const DIFFICULTY_COLORS: Record<string, string> = {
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

export async function ChallengeView({ data }: { data: ChallengeViewData }) {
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
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-4" />
            {formatDate(challenge.publishDate)}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="size-4" />
            {challenge.readingMinutes} min read
          </span>
          <Badge variant="secondary">{challenge.category}</Badge>
          <span
            className={`rounded-md px-2 py-0.5 text-xs font-medium capitalize ${DIFFICULTY_COLORS[challenge.difficulty]}`}
          >
            {challenge.difficulty}
          </span>
          {!submissionOpen && !dayEnded && <Badge variant="outline">Submissions closed</Badge>}
          {dayEnded && (
            <Button asChild variant="outline" size="sm" className="ml-auto">
              <Link href={`/challenges/${challenge.publishDate}/results`}>
                <Trophy /> Results
              </Link>
            </Button>
          )}
        </div>
        <h1 className="text-3xl font-bold tracking-tight">{challenge.title}</h1>
        <p className="text-lg text-muted-foreground">{challenge.description}</p>
      </header>

      {submission && (
        <SubmissionSummary submission={submission} maxTotal={maxTotal} />
      )}

      <Card>
        <CardContent className="px-8 py-2">
          <Markdown>{challenge.contentMd}</Markdown>
        </CardContent>
      </Card>

      {showKeyPoints && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FlaskConical className="size-4 text-primary" /> Key learning points
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-foreground/90">
              {challenge.keyLearningPoints.map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Separator />

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <ListChecks className="size-5 text-primary" /> Questions
        </h2>

        {submission ? (
          submission.status === "failed" ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Your answers were received but evaluation failed. An admin can retry grading —
                your submission is safely stored.
              </CardContent>
            </Card>
          ) : submission.status === "evaluating" ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Grading in progress — refresh in a moment to see your results.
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
              text: q.text,
              maxScore: q.maxScore,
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
    const scorePercent =
      submission.totalScore != null && maxTotal > 0
        ? Math.round((submission.totalScore / maxTotal) * 100)
        : null;

    return (
      <Card className="border-primary/30 bg-primary/[0.03]">
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span>Your result</span>
            {scorePercent != null && (
              <span className="text-2xl font-bold tabular-nums">
                {submission.totalScore}
                <span className="text-base font-normal text-muted-foreground"> / {maxTotal}</span>
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {submission.status === "failed" || submission.status === "evaluating" ? (
            <p className="text-sm text-muted-foreground">
              {submission.status === "failed"
                ? "Evaluation failed — an admin can retry grading. Your answers are safely stored."
                : "Grading in progress — refresh in a moment."}
            </p>
          ) : (
            <div className="space-y-3">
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
                  return (
                    <div key={row.questionId} className="rounded-lg border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium">
                          {question.position + 1}. {question.text}
                        </p>
                        <Badge variant={percentFor(row.score, question.maxScore) >= 70 ? "default" : "secondary"}>
                          {row.score ?? "–"} / {question.maxScore}
                        </Badge>
                      </div>
                      {row.feedback && (
                        <p className="mt-2 text-sm text-muted-foreground">{row.feedback}</p>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }
}

function percentFor(score: number | null, max: number): number {
  if (score == null || max === 0) return 0;
  return Math.round((score / max) * 100);
}
