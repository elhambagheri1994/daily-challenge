"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, ChevronDown, Clock, Loader2, Lock, Send } from "lucide-react";

import { submitAnswersAction, type SubmitState } from "@/app/actions/submit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";

export type QuizQuestion = {
  id: string;
  position: number;
  type: string;
  text: string;
  maxScore: number;
};

const TYPE_LABELS: Record<string, string> = {
  conceptual: "Conceptual understanding",
  application: "Application",
  critical_thinking: "Critical thinking",
  problem_solving: "Problem solving",
};

const initialState: SubmitState = { status: "idle" };

export function QuizPanel({
  challengeId,
  questions,
  signedIn,
  submitDisabled,
  disabledReason,
}: {
  challengeId: string;
  questions: QuizQuestion[];
  signedIn: boolean;
  submitDisabled: boolean;
  disabledReason?: string;
}) {
  const [state, formAction, pending] = useActionState(submitAnswersAction, initialState);
  const [started, setStarted] = useState(false);
  const [responses, setResponses] = useState<Record<string, string>>({});

  const answeredCount = questions.filter((q) => (responses[q.id] ?? "").trim().length > 1).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;
  const maxTotal = questions.reduce((sum, q) => sum + q.maxScore, 0);

  if (state.status === "success") {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
          {state.result?.evaluationStatus === "evaluated" ? (
            <>
              <CheckCircle2 className="size-10 text-emerald-500" />
              <p className="text-lg font-semibold">Submission evaluated</p>
              <p className="text-muted-foreground">
                You scored {state.result.totalScore ?? 0} / {maxTotal} points. Refresh to see your
                detailed feedback below.
              </p>
            </>
          ) : (
            <>
              <Clock className="size-10 text-amber-500" />
              <p className="text-lg font-semibold">Answers received</p>
              <p className="text-muted-foreground">
                Evaluation is pending — your score will appear here shortly.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  if (!signedIn) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <Lock className="size-8 text-muted-foreground" />
          <p className="font-medium">Sign in to participate in today&apos;s challenge</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Reading is open to everyone. Submitting answers and earning leaderboard points
            requires a participant account.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (submitDisabled) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <Lock className="size-8 text-muted-foreground" />
          <p className="font-medium">{disabledReason ?? "Submissions are closed for this challenge."}</p>
        </CardContent>
      </Card>
    );
  }

  if (!started) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
          <p className="max-w-md text-sm text-muted-foreground">
            {questions.length} deep-dive questions await — explain, apply, and defend the ideas
            from the article. Estimated effort: 10–15 minutes.
          </p>
          <Button size="lg" onClick={() => setStarted(true)}>
            Start Today&apos;s Challenge
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="challengeId" value={challengeId} />

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Your answers</CardTitle>
            <span className="text-xs text-muted-foreground">
              {answeredCount}/{questions.length} answered · {maxTotal} points total
            </span>
          </div>
          <Progress value={progress} className="mt-2" />
        </CardHeader>
        <CardContent className="space-y-6">
          {questions.map((question) => (
            <div key={question.id} className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <Label htmlFor={`q-${question.id}`} className="flex-1 text-[15px] leading-6">
                  <span className="mr-2 font-semibold">
                    {question.position + 1}.
                  </span>
                  {question.text}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{TYPE_LABELS[question.type] ?? question.type}</Badge>
                <span className="text-xs text-muted-foreground">max {question.maxScore} pts</span>
              </div>
              <Textarea
                id={`q-${question.id}`}
                name={`answer_${question.id}`}
                rows={4}
                placeholder="Explain in your own words — the evaluator rewards reasoning, not quotes."
                value={responses[question.id] ?? ""}
                onChange={(e) =>
                  setResponses((prev) => ({ ...prev, [question.id]: e.target.value }))
                }
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {state.status === "error" && (
        <p className="text-sm font-medium text-destructive">{state.message}</p>
      )}

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="ghost" onClick={() => setStarted(false)}>
          Back to article
        </Button>
        <Button type="submit" disabled={pending || answeredCount < questions.length}>
          {pending ? (
            <>
              <Loader2 className="animate-spin" /> Evaluating…
            </>
          ) : (
            <>
              <Send /> Submit answers
            </>
          )}
        </Button>
      </div>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer select-none">
          <ChevronDown className="mr-1 inline size-3" />
          How scoring works
        </summary>
        <p className="mt-2 max-w-2xl">
          An AI evaluator scores each answer against the question&apos;s criteria — it rewards
          genuine understanding and application, caps answers that merely restate the article, and
          scores zero when the reasoning shows a fundamental misunderstanding. Scores are final
          once submitted.
        </p>
      </details>
    </form>
  );
}
