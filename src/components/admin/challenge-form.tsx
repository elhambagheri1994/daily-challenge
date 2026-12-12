"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { saveChallengeAction, type ChallengeFormState } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type FormQuestion = {
  type: string;
  format: "multiple_choice" | "multi_select" | "short_answer";
  text: string;
  maxScore: number;
  criteria: string;
  expectedConcepts: string[];
  referenceAnswer: string | null;
  options: string[] | null;
  correctIndices: number[] | null;
};

export type FormValues = {
  id?: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  readingMinutes: number;
  publishDate: string;
  contentMd: string;
  keyLearningPoints: string;
  questions: FormQuestion[];
};

const initialState: ChallengeFormState = { status: "idle" };

const EMPTY_QUESTION: FormQuestion = {
  type: "conceptual",
  format: "multiple_choice",
  text: "",
  maxScore: 10,
  criteria: "",
  expectedConcepts: [],
  referenceAnswer: null,
  options: ["", "", "", ""],
  correctIndices: [0],
};

export function ChallengeForm({ initialValues }: { initialValues: FormValues }) {
  const [state, formAction, pending] = useActionState(saveChallengeAction, initialState);
  const [questions, setQuestions] = useState<FormQuestion[]>(initialValues.questions);

  function updateQuestion(index: number, patch: Partial<FormQuestion>) {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }

  function updateOption(questionIndex: number, optionIndex: number, value: string) {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === questionIndex
          ? { ...q, options: (q.options ?? []).map((o, j) => (j === optionIndex ? value : o)) }
          : q
      )
    );
  }

  function toggleCorrect(questionIndex: number, optionIndex: number) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== questionIndex) return q;
        const current = q.correctIndices ?? [];
        const next = current.includes(optionIndex)
          ? current.filter((o) => o !== optionIndex)
          : [...current, optionIndex].sort((a, b) => a - b);
        // Single-choice keeps exactly one.
        return {
          ...q,
          correctIndices: q.format === "multiple_choice" ? [optionIndex] : next,
        };
      })
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      {initialValues.id && <input type="hidden" name="id" value={initialValues.id} />}
      <input
        type="hidden"
        name="questionsJson"
        value={JSON.stringify(
          questions.map((q) => ({
            ...q,
            expectedConcepts: q.expectedConcepts.filter(Boolean),
            options: q.format === "short_answer" ? null : (q.options ?? []).filter((o) => o.trim()),
            correctIndices:
              q.format === "short_answer" ? null : (q.correctIndices ?? []).filter(() => true),
          }))
        )}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Briefing</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" defaultValue={initialValues.title} required />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="description">Description (subtitle)</Label>
            <Textarea
              id="description"
              name="description"
              rows={2}
              defaultValue={initialValues.description}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="category">Deep-dive topic / category</Label>
            <Input id="category" name="category" defaultValue={initialValues.category} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="difficulty">Difficulty</Label>
            <Select name="difficulty" defaultValue={initialValues.difficulty}>
              <SelectTrigger className="w-full" id="difficulty">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="easy">easy</SelectItem>
                <SelectItem value="medium">medium</SelectItem>
                <SelectItem value="hard">hard</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="readingMinutes">Reading time (minutes)</Label>
            <Input
              id="readingMinutes"
              name="readingMinutes"
              type="number"
              min={1}
              max={60}
              defaultValue={initialValues.readingMinutes}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="publishDate">Publish date (UTC)</Label>
            <Input
              id="publishDate"
              name="publishDate"
              type="date"
              defaultValue={initialValues.publishDate}
              required
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="contentMd">Briefing content (raw Markdown)</Label>
            <Textarea
              id="contentMd"
              name="contentMd"
              rows={16}
              className="font-mono text-[13px]"
              defaultValue={initialValues.contentMd}
              required
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="keyLearningPoints">Key learning points (one per line)</Label>
            <Textarea
              id="keyLearningPoints"
              name="keyLearningPoints"
              rows={3}
              defaultValue={initialValues.keyLearningPoints}
              required
            />
          </div>
        </CardContent>
      </Card>

      {questions.map((question, index) => {
        const isObjective = question.format !== "short_answer";
        const options = question.options ?? [];
        const correct = question.correctIndices ?? [];
        return (
          <Card key={index}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span>Question {index + 1}</span>
                {questions.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== index))}
                  >
                    <Trash2 />
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Format</Label>
                <Select
                  value={question.format}
                  onValueChange={(format) =>
                    updateQuestion(index, {
                      format: format as FormQuestion["format"],
                      correctIndices: format === "short_answer" ? null : correct.length ? correct : [0],
                      options: format === "short_answer" ? null : options.length ? options : ["", "", "", ""],
                    })
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="multiple_choice">single choice</SelectItem>
                    <SelectItem value="multi_select">multi-select (checkboxes)</SelectItem>
                    <SelectItem value="short_answer">short answer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Skill</Label>
                <Select
                  value={question.type}
                  onValueChange={(type) => type && updateQuestion(index, { type })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="conceptual">conceptual</SelectItem>
                    <SelectItem value="application">application</SelectItem>
                    <SelectItem value="critical_thinking">critical thinking</SelectItem>
                    <SelectItem value="problem_solving">problem solving</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Question text</Label>
                <Textarea
                  rows={2}
                  value={question.text}
                  onChange={(e) => updateQuestion(index, { text: e.target.value })}
                />
              </div>

              {isObjective ? (
                <div className="space-y-2 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <Label>
                      Options{" "}
                      <span className="font-normal text-muted-foreground">
                        (tick = correct{question.format === "multiple_choice" ? ", pick exactly one" : ""})
                      </span>
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        updateQuestion(index, { options: [...options, ""] })
                      }
                    >
                      <Plus /> option
                    </Button>
                  </div>
                  {options.map((option, optionIndex) => (
                    <div key={optionIndex} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCorrect(index, optionIndex)}
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-md border-2 text-xs font-black transition-colors",
                          correct.includes(optionIndex)
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40 hover:border-primary/60"
                        )}
                        aria-label={`Mark option ${optionIndex + 1} correct`}
                        aria-pressed={correct.includes(optionIndex)}
                      >
                        {correct.includes(optionIndex) ? "✓" : optionIndex + 1}
                      </button>
                      <Input
                        value={option}
                        placeholder={`Option ${optionIndex + 1}`}
                        onChange={(e) => updateOption(index, optionIndex, e.target.value)}
                      />
                      {options.length > 2 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() =>
                            updateQuestion(index, {
                              options: options.filter((_, j) => j !== optionIndex),
                              correctIndices: correct
                                .filter((c) => c !== optionIndex)
                                .map((c) => (c > optionIndex ? c - 1 : c)),
                            })
                          }
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  ))}
                  <div className="space-y-1.5 pt-1">
                    <Label>Explanation (shown as feedback)</Label>
                    <Textarea
                      rows={2}
                      value={question.referenceAnswer ?? ""}
                      placeholder="Why the correct option(s) are right…"
                      onChange={(e) => updateQuestion(index, { referenceAnswer: e.target.value || null })}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Reference answer (drives AI evaluation)</Label>
                  <Textarea
                    rows={3}
                    value={question.referenceAnswer ?? ""}
                    onChange={(e) => updateQuestion(index, { referenceAnswer: e.target.value || null })}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Max score</Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={question.maxScore}
                  onChange={(e) => updateQuestion(index, { maxScore: Number(e.target.value) || 10 })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Expected concepts (comma-separated)</Label>
                <Input
                  value={question.expectedConcepts.join(", ")}
                  onChange={(e) =>
                    updateQuestion(index, {
                      expectedConcepts: e.target.value.split(",").map((s) => s.trim()),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>
                  Criteria {isObjective ? "(what each distractor encodes)" : "(what a complete answer must address)"}
                </Label>
                <Textarea
                  rows={2}
                  value={question.criteria}
                  onChange={(e) => updateQuestion(index, { criteria: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setQuestions((prev) => [...prev, { ...EMPTY_QUESTION, options: ["", "", "", ""], correctIndices: [0] }])}
        >
          <Plus /> Add question
        </Button>
        <div className="flex items-center gap-2">
          <Button type="submit" variant="outline" disabled={pending} name="publish" value="false">
            Save draft
          </Button>
          <Button type="submit" disabled={pending} name="publish" value="true">
            Save & publish
          </Button>
        </div>
      </div>

      {state.status === "error" && (
        <p className="text-sm font-medium text-destructive">{state.message}</p>
      )}
    </form>
  );
}
