import { Award, CalendarDays, Flame, Target } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{user.displayName}</h1>
        <p className="text-sm text-muted-foreground">
          Average score: {stats.averageScore} pts · Longest streak: {stats.longestStreak} days
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statCards.map(({ icon: Icon, label, value }) => (
          <Card key={label} className="gap-2 py-4">
            <CardContent className="flex flex-col items-center gap-1 px-4 text-center">
              <Icon className="size-4 text-muted-foreground" />
              <span className="text-2xl font-bold tabular-nums">{value}</span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Participation history</h2>
        {history.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No submissions yet — today&apos;s challenge is waiting for you.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {history.map(({ submission, challenge }) => (
              <Card key={submission.id} className="py-0">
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
                    <Badge>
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
