import Link from "next/link";

import { ChallengeForm, type FormValues } from "@/components/admin/challenge-form";
import { Button } from "@/components/ui/button";
import { addDaysUTC, todayUTC } from "@/lib/dates";

export const metadata = { title: "New Challenge · Admin" };

const EMPTY_QUESTION: FormValues["questions"][number] = {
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

const EMPTY_FORM: FormValues = {
  title: "",
  description: "",
  category: "",
  difficulty: "medium",
  readingMinutes: 6,
  publishDate: addDaysUTC(todayUTC(), 1),
  contentMd: "",
  keyLearningPoints: "",
  questions: [{ ...EMPTY_QUESTION }],
};

export default function NewChallengePage() {
  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">New challenge</h1>
        <Button asChild variant="ghost">
          <Link href="/admin">Back to admin</Link>
        </Button>
      </header>
      <ChallengeForm initialValues={EMPTY_FORM} />
    </div>
  );
}
