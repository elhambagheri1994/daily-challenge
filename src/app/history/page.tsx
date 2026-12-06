import Link from "next/link";
import { connection } from "next/server";
import { History as HistoryIcon, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { listChallengeHistory } from "@/lib/challenges/service";
import { formatDate } from "@/lib/dates";

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;


export const metadata = { title: "Challenge History" };

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  medium: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  hard: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
};

export default async function HistoryPage() {
  await connection();
  const challenges = await listChallengeHistory();

  if (challenges.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <HistoryIcon className="size-10 text-muted-foreground" />
          <p className="text-lg font-semibold">No past challenges yet</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Completed challenges and their published results will appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Challenge History</h1>
        <p className="text-sm text-muted-foreground">
          Every past challenge, with participation and published results.
        </p>
      </header>

      <div className="space-y-3">
        {challenges.map((challenge) => (
          <Card key={challenge.id} className="py-0">
            <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
              <div className="min-w-0 flex-1">
                <Link
                  href={`/challenges/${challenge.publishDate}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {challenge.title}
                </Link>
                <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                  {challenge.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>{formatDate(challenge.publishDate)}</span>
                <Badge variant="secondary">{challenge.category}</Badge>
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-medium capitalize ${DIFFICULTY_COLORS[challenge.difficulty]}`}
                >
                  {challenge.difficulty}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="size-3.5" />
                  {challenge.participantCount}
                </span>
                <Link
                  href={`/challenges/${challenge.publishDate}/results`}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Results
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
