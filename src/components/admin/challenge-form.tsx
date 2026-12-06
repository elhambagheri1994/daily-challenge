"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import {
  saveChallengeAction,
  type ChallengeFormState,
} from "@/app/actions/admin";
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

export type FormQuestion = {
  type: string;
  text: string;
  maxScore: number;
  criteria: string;
  expectedConcepts: string[];
  referenceAnswer: string | null;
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
  text: "",
  maxScore: 10,
  criteria: "",
  expectedConcepts: [],
  referenceAnswer: null,
};

export function ChallengeForm({ initialValues }: { initialValues: FormValues }) {
  const [state, formAction, pending] = useActionState(saveChallengeAction, initialState);
  const [questions, setQuestions] = useState<FormQuestion[]>(initialValues.questions);

  function updateQuestion(index: number, patch: Partial<FormQuestion>) {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }

  return (
    <form action={formAction} className="space-y-6">
      {initialValues.id && <input type="hidden" name="id" value={initialValues.id} />}
      <input
        type="hidden"
        name="questionsJson"
        value={JSON.stringify(questions.map((q) => ({ ...q, expectedConcepts: q.expectedConcepts.filter(Boolean) })))}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Challenge</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" defaultValue={initialValues.title} required />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              rows={2}
              defaultValue={initialValues.description}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="category">Category</Label>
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
            <Label htmlFor="contentMd">Educational content (Markdown)</Label>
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

      {questions.map((question, index) => (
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
              <Label>Type</Label>
              <Select
                value={question.type}
                onValueChange={(type) => updateQuestion(index, { type })}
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
            <div className="space-y-1.5">
              <Label>Max score</Label>
              <Input
                type="number"
                min={1}
                max={50}
                value={question.maxScore}
                onChange={(e) =>
                  updateQuestion(index, { maxScore: Number(e.target.value) || 10 })
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Question text</Label>
              <Textarea
                rows={2}
                value={question.text}
                onChange={(e) => updateQuestion(index, { text: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Evaluation criteria (what a complete answer must address)</Label>
              <Textarea
                rows={2}
                value={question.criteria}
                onChange={(e) => updateQuestion(index, { criteria: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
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
              <Label>Reference answer (optional)</Label>
              <Textarea
                rows={3}
                value={question.referenceAnswer ?? ""}
                onChange={(e) =>
                  updateQuestion(index, { referenceAnswer: e.target.value || null })
                }
              />
            </div>
          </CardContent>
        </Card>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setQuestions((prev) => [...prev, { ...EMPTY_QUESTION }])}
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
