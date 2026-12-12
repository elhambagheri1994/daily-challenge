import Link from "next/link";
import { Award, CalendarDays, Flame, Sparkles, Target } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { requireUser } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import {
  getMaxScoresForChallenges,
  getUserAllTimeRank,
  getProfileHistory,
  getProfileStats,
} from "@/lib/submissions/service";

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;


export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const [stats, history, rank] = await Promise.all([
    getProfileStats(user.userId),
    getProfileHistory(user.userId),
    getUserAllTimeRank(user.userId),
  ]);
  const maxScores = await getMaxScoresForChallenges(history.map((h) => h.challenge.id));

  const statCards = [
    { icon: Award, label: "All-time rank", value: rank > 0 ? `#${rank}` : "—" },
    { icon: Target, label: "Total points", value: stats.totalScore },
    { icon: CalendarDays, label: "Completed", value: stats.completed },
    { icon: Flame, label: "Current streak", value: `${stats.currentStreak}d` },
  ];

  return (
    <div className="space-y-8">
      <header className="bg-hero animate-fade-up -mx-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-4 py-6">
        <div className="flex items-center gap-4">
          <Avatar name={user.displayName} className="size-14 text-lg" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{user.displayName}</h1>
            <p className="text-sm text-muted-foreground">
              Average score: {stats.averageScore} pts · Longest streak: {stats.longestStreak}{" "}
              days
            </p>
          </div>
        </div>
        {stats.currentStreak > 1 && (
          <Badge className="gap-1.5 border-transparent bg-brand-gradient px-3 py-1.5 text-sm text-white">
            <Flame className="animate-flicker" /> {stats.currentStreak}-day streak
          </Badge>
        )}
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statCards.map(({ icon: Icon, label, value }, index) => (
          <Card
            key={label}
            className="card-hover animate-fade-up gap-2 py-5"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <CardContent className="flex flex-col items-center gap-1 px-4 text-center">
              <span className="bg-accent flex size-8 items-center justify-center rounded-lg">
                <Icon className="size-4 text-primary" />
              </span>
              <span className="text-2xl font-bold tabular-nums">
                {typeof value === "number" ? <CountUp value={value} /> : value}
              </span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Participation history</h2>
        {history.length === 0 ? (
          <Card className="bg-hero">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
              <Sparkles className="size-8 text-primary" />
              No submissions yet — today&apos;s challenge is waiting for you.
              <Button
                render={<Link href="/" />}
                size="sm"
                className="bg-brand-gradient border-transparent text-white"
              >
                Take today&apos;s challenge
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {history.map(({ submission, challenge }) => (
              <Card key={submission.id} className="card-hover py-0">
                <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5">
                  <span className="w-24 text-sm text-muted-foreground">
                    {formatDate(challenge.publishDate)}
                  </span>
                  <a
                    href={`/challenges/${challenge.publishDate}`}
                    className="min-w-0 flex-1 truncate text-sm font-medium underline-offset-4 hover:underline"
                  >
                    {challenge.title}
                  </a>
                  {submission.status === "evaluated" ? (
                    <Badge className="tabular-nums">
                      {submission.totalScore} / {maxScores.get(challenge.id) ?? "?"}
                    </Badge>
                  ) : submission.status === "failed" ? (
                    <Badge variant="outline">grading failed</Badge>
                  ) : (
                    <Badge variant="secondary">grading…</Badge>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
