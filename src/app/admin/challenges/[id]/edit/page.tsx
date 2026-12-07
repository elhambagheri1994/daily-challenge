import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { ChallengeForm, type FormValues } from "@/components/admin/challenge-form";
import { Button } from "@/components/ui/button";
import { getChallengeById, getChallengeQuestions } from "@/lib/challenges/service";

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;


export const metadata = { title: "Edit Challenge · Admin" };

export default async function EditChallengePage({
  params,
}: PageProps<"/admin/challenges/[id]/edit">) {
  await connection();
  const { id } = await params;
  const challenge = await getChallengeById(id);
  if (!challenge) notFound();
  const questions = await getChallengeQuestions(challenge.id);

  const initialValues: FormValues = {
    id: challenge.id,
    title: challenge.title,
    description: challenge.description,
    category: challenge.category,
    difficulty: challenge.difficulty,
    readingMinutes: challenge.readingMinutes,
    publishDate: challenge.publishDate,
    contentMd: challenge.contentMd,
    keyLearningPoints: challenge.keyLearningPoints.join("\n"),
    questions: questions.map((q) => ({
      type: q.type,
      format: q.format,
      text: q.text,
      maxScore: q.maxScore,
      criteria: q.criteria,
      expectedConcepts: q.expectedConcepts,
      referenceAnswer: q.referenceAnswer,
      options: q.options,
      correctIndices: q.correctIndices,
    })),
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Edit challenge</h1>
          <p className="text-sm text-muted-foreground">
            {challenge.publishDate} · status: {challenge.status}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="ghost">
            <Link href={`/challenges/${challenge.publishDate}`}>View public page</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/admin">Back to admin</Link>
          </Button>
        </div>
      </header>
      <ChallengeForm initialValues={initialValues} />
    </div>
  );
}
