import Link from "next/link";
import { connection } from "next/server";
import { History as HistoryIcon, Sparkles, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { listChallengeHistory } from "@/lib/challenges/service";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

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
      <Card className="bg-hero">
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <span className="bg-brand-gradient flex size-14 items-center justify-center rounded-2xl text-white">
            <HistoryIcon className="size-7" />
          </span>
          <p className="text-lg font-semibold">The course is just getting started</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Every completed lesson and its results will be archived here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <header className="bg-hero animate-fade-up -mx-4 rounded-2xl px-4 py-6">
        <h1 className="text-gradient text-3xl font-bold tracking-tight">Course history</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {challenges.length} completed lesson{challenges.length === 1 ? "" : "s"} — every
          article, and everyone&apos;s results.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {challenges.map((challenge, index) => (
          <Card
            key={challenge.id}
            className={cn(
              "card-hover animate-fade-up delay-4 group relative flex-col justify-between gap-4 py-0"
            )}
            style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
          >
            <CardContent className="space-y-3 px-5 py-5">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="font-medium">{formatDate(challenge.publishDate)}</span>
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 font-medium capitalize",
                    DIFFICULTY_COLORS[challenge.difficulty]
                  )}
                >
                  {challenge.difficulty}
                </span>
              </div>

              <div className="space-y-1.5">
                <Link
                  href={`/challenges/${challenge.publishDate}`}
                  className="line-clamp-2 font-semibold leading-snug underline-offset-4 group-hover:underline"
                >
                  {challenge.title}
                </Link>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {challenge.description}
                </p>
              </div>

              <Badge variant="secondary" className="gap-1">
                <Sparkles className="size-3 text-primary" />
                {challenge.category}
              </Badge>

              <div className="flex items-center justify-between border-t pt-3">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="size-3.5" />
                  {challenge.participantCount} competed
                </span>
                <Button
                  asChild
                  size="xs"
                  variant="ghost"
                  className="text-primary transition-transform group-hover:translate-x-0.5"
                >
                  <Link href={`/challenges/${challenge.publishDate}/results`}>Results →</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
