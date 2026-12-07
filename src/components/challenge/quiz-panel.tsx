"use client";

import { useActionState, useState } from "react";
import {
  CheckSquare,
  ChevronDown,
  CircleDot,
  Loader2,
  Lock,
  PenLine,
  Send,
  Sparkles,
  Zap,
} from "lucide-react";

import { submitAnswersAction, type SubmitState } from "@/app/actions/submit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type QuizQuestion = {
  id: string;
  position: number;
  type: string;
  format: "multiple_choice" | "multi_select" | "short_answer";
  text: string;
  maxScore: number;
  options: string[] | null;
};

const initialState: SubmitState = { status: "idle" };

const TYPE_LABELS: Record<string, string> = {
  conceptual: "Conceptual",
  application: "Apply it",
  critical_thinking: "Judgment",
  problem_solving: "Solve it",
};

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
  const [selection, setSelection] = useState<Record<string, number[]>>({});
  const [texts, setTexts] = useState<Record<string, string>>({});

  function isSelected(questionId: string, index: number): boolean {
    return (selection[questionId] ?? []).includes(index);
  }

  function toggle(questionId: string, index: number, multi: boolean) {
    setSelection((prev) => {
      const current = prev[questionId] ?? [];
      if (!multi) return { ...prev, [questionId]: [index] };
      return {
        ...prev,
        [questionId]: current.includes(index)
          ? current.filter((i) => i !== index)
          : [...current, index],
      };
    });
  }

  const answeredCount = questions.filter((q) =>
    q.format === "short_answer"
      ? (texts[q.id] ?? "").trim().length > 1
      : (selection[q.id] ?? []).length > 0
  ).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;
  const maxTotal = questions.reduce((sum, q) => sum + q.maxScore, 0);
  const objectiveOnly = questions.every((q) => q.format !== "short_answer");

  if (state.status === "success") {
    return (
      <Card className="animate-celebrate">
        <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
          {state.result?.evaluationStatus === "evaluated" ? (
            <>
              <Sparkles className="size-12 text-emerald-500" />
              <p className="text-2xl font-bold">
                {state.result.totalScore ?? 0} / {maxTotal} points
              </p>
              <p className="text-sm text-muted-foreground">
                Scored instantly! Refresh to see your feedback and leaderboard position.
              </p>
            </>
          ) : (
            <>
              <Sparkles className="size-12 text-primary" />
              <p className="text-xl font-bold">Answers received</p>
              <p className="text-sm text-muted-foreground">
                Grading is pending — your score will appear shortly.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  if (!signedIn) {
    return (
      <Card className="bg-hero">
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <Lock className="size-9 text-muted-foreground" />
          <p className="text-lg font-semibold">Sign in to compete today</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Reading is open to everyone. Answer the quiz, earn points, and climb the public
            leaderboard with a participant account.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (submitDisabled) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <Lock className="size-9 text-muted-foreground" />
          <p className="text-lg font-semibold">
            {disabledReason ?? "Submissions are closed for this challenge."}
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!started) {
    return (
      <Card className="animate-fade-up bg-hero overflow-hidden border-primary/25">
        <CardContent className="flex flex-col items-center gap-5 py-14 text-center">
          <span className="bg-brand-gradient flex size-16 items-center justify-center rounded-2xl text-white shadow-lg shadow-primary/30">
            <Zap className="size-8" />
          </span>
          <div className="space-y-1.5">
            <p className="text-2xl font-bold tracking-tight">Ready for today&apos;s quiz?</p>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              {questions.length} quick questions — {objectiveOnly ? "just pick your answers, no typing" : "mostly picking options"}.{" "}
              Worth {maxTotal} points on the leaderboard
              {objectiveOnly ? ", scored instantly." : "."}
            </p>
          </div>
          <Button
            size="lg"
            onClick={() => setStarted(true)}
            className="bg-brand-gradient border-transparent text-white shadow-lg shadow-primary/30 transition-transform hover:scale-[1.02]"
          >
            Start Today&apos;s Challenge
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="challengeId" value={challengeId} />

      <Card className="sticky top-16 z-10 border-primary/25 backdrop-blur">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-sm font-medium">
              {answeredCount}/{questions.length} answered
            </CardTitle>
            <span className="text-xs text-muted-foreground">
              {maxTotal} points · scored instantly
            </span>
          </div>
          <Progress value={progress} className="mt-1.5 h-2" />
        </CardHeader>
      </Card>

      {questions.map((question, index) => {
        const isMulti = question.format === "multi_select";
        const isShort = question.format === "short_answer";
        const done = isShort
          ? (texts[question.id] ?? "").trim().length > 1
          : (selection[question.id] ?? []).length > 0;
        const Icon = isMulti ? CheckSquare : isShort ? PenLine : CircleDot;

        return (
          <Card
            key={question.id}
            className="card-hover animate-fade-up"
            style={{ animationDelay: `${Math.min(index, 5) * 50}ms` }}
          >
            <CardContent className="space-y-4 px-5 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors",
                    done ? "bg-brand-gradient text-white" : "bg-muted text-muted-foreground"
                  )}
                >
                  {index + 1}
                </span>
                <Badge variant="secondary" className="gap-1">
                  <Icon className="size-3" />
                  {isMulti
                    ? "Select all that apply"
                    : isShort
                      ? "Short answer"
                      : TYPE_LABELS[question.type] ?? "Pick one"}
                </Badge>
                <span className="ml-auto text-xs font-medium text-muted-foreground">
                  {question.maxScore} pts
                </span>
              </div>

              <p className="text-[15px] leading-6 font-medium">{question.text}</p>

              {isShort ? (
                <Textarea
                  id={`q-${question.id}`}
                  name={`answer_${question.id}`}
                  rows={3}
                  placeholder="Answer in one or two sentences…"
                  value={texts[question.id] ?? ""}
                  onChange={(e) =>
                    setTexts((prev) => ({ ...prev, [question.id]: e.target.value }))
                  }
                />
              ) : (
                <div
                  className="grid gap-2"
                  role={isMulti ? "group" : "radiogroup"}
                  aria-label={`Question ${index + 1}`}
                >
                  {(question.options ?? []).map((option, optionIndex) => {
                    const selected = isSelected(question.id, optionIndex);
                    return (
                      <Label
                        key={optionIndex}
                        htmlFor={`opt-${question.id}-${optionIndex}`}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm font-normal transition-all",
                          "hover:border-primary/50 hover:bg-accent/50",
                          selected && "border-primary bg-primary/[0.07] shadow-sm"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-5 shrink-0 items-center justify-center border-2 transition-colors",
                            isMulti ? "rounded-[5px]" : "rounded-full",
                            selected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/40"
                          )}
                        >
                          {selected && (
                            <span className="text-[10px] font-black leading-none">
                              {isMulti ? "✓" : "●"}
                            </span>
                          )}
                        </span>
                        <input
                          type={isMulti ? "checkbox" : "radio"}
                          id={`opt-${question.id}-${optionIndex}`}
                          name={`answer_${question.id}`}
                          value={optionIndex}
                          checked={selected}
                          onChange={() => toggle(question.id, optionIndex, isMulti)}
                          className="sr-only"
                        />
                        {option}
                      </Label>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      {state.status === "error" && (
        <p className="text-sm font-medium text-destructive">{state.message}</p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" onClick={() => setStarted(false)}>
          Back to briefing
        </Button>
        <Button
          type="submit"
          disabled={pending || answeredCount < questions.length}
          className="bg-brand-gradient border-transparent text-white shadow-lg shadow-primary/30 transition-transform hover:scale-[1.02] disabled:hover:scale-100"
        >
          {pending ? (
            <>
              <Loader2 className="animate-spin" /> Scoring…
            </>
          ) : (
            <>
              <Send /> Submit & get scored
            </>
          )}
        </Button>
      </div>

      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer select-none font-medium">
          <ChevronDown className="mr-1 inline size-3" />
          How scoring works
        </summary>
        <p className="mt-2 max-w-2xl">
          Single-choice: full points for the right pick, zero otherwise. Multi-select: each
          correct checkbox earns a share and each wrong one cancels one. Scores are instant
          and final.
        </p>
      </details>
    </form>
  );
}
