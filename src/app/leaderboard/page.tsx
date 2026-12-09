import Link from "next/link";
import { after, connection } from "next/server";
import { Medal, Trophy } from "lucide-react";

import { Podium } from "@/components/podium";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getCurrentUser } from "@/lib/auth/current-user";
import { capture } from "@/lib/analytics/server";
import { analyticsEvents } from "@/lib/analytics/events";
import { formatDate, isValidDateParam, todayUTC } from "@/lib/dates";
import { getLeaderboard, type LeaderboardRange } from "@/lib/leaderboard/queries";
import { cn } from "@/lib/utils";

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;


export const metadata = { title: "Leaderboard" };

const RANGES: { key: LeaderboardRange; label: string }[] = [
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "all-time", label: "All-time" },
];

const MEDAL_COLORS = ["text-amber-500", "text-slate-400", "text-amber-700"];

export default async function LeaderboardPage({
  searchParams,
}: PageProps<"/leaderboard">) {
  await connection();
  const { range: rangeParam, date: dateParam } = await searchParams;
  const range: LeaderboardRange =
    rangeParam === "daily" || rangeParam === "weekly" || rangeParam === "all-time"
      ? rangeParam
      : "daily";
  const date = typeof dateParam === "string" && isValidDateParam(dateParam) ? dateParam : todayUTC();

  const [entries, user] = await Promise.all([getLeaderboard(range, date), getCurrentUser()]);

  after(async () => {
    if (user) {
      capture({
        event: analyticsEvents.leaderboardViewed,
        distinctId: user.userId,
        properties: { range },
      });
    }
  });

  const subtitle =
    range === "daily"
      ? formatDate(date)
      : range === "weekly"
        ? `ISO week of ${formatDate(date)}`
        : "Since the beginning";

  return (
    <div className="space-y-6">
      <header className="bg-hero animate-fade-up -mx-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-4 py-6">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <span className="bg-brand-gradient flex size-10 items-center justify-center rounded-xl text-white shadow-lg shadow-primary/30">
              <Trophy className="size-5" />
            </span>
            <span className="text-gradient">Leaderboard</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <nav className="flex gap-1 rounded-lg bg-muted p-1">
          {RANGES.map((r) => (
            <Link
              key={r.key}
              href={`/leaderboard?range=${r.key}${r.key === "daily" ? `&date=${date}` : ""}`}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-all",
                range === r.key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {r.label}
            </Link>
          ))}
        </nav>
      </header>

      {entries.length > 1 && (
        <Podium
          entries={entries.slice(0, 3).map((e) => ({
            rank: e.rank,
            displayName: e.displayName,
            totalScore: e.totalScore,
            subtitle: `${e.completed} completed · avg ${e.averageScore}`,
          }))}
        />
      )}

      <Card className="animate-fade-up delay-2">
        <CardHeader>
          <CardTitle className="text-sm font-normal text-muted-foreground">
            Ranked by total score, then completed challenges, then earliest submission
          </CardTitle>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No evaluated submissions in this range yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-14">Rank</TableHead>
                  <TableHead>Participant</TableHead>
                  <TableHead className="text-right">Points</TableHead>
                  <TableHead className="text-right">Completed</TableHead>
                  <TableHead className="text-right">Avg</TableHead>
                </TableRow>
              </TableHeader>
                <TableBody>
                {entries.map((entry, index) => (
                  <TableRow
                    key={entry.userId}
                    className={cn(
                      "animate-fade-up transition-colors",
                      user?.userId === entry.userId &&
                        "bg-primary/[0.06] hover:bg-primary/[0.08]"
                    )}
                    style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
                  >
                    <TableCell>
                      {entry.rank <= 3 ? (
                        <Medal className={`size-5 ${MEDAL_COLORS[entry.rank - 1]}`} />
                      ) : (
                        <span className="text-sm text-muted-foreground">{entry.rank}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <Avatar name={entry.displayName} className="size-7" />
                        <span className="font-medium">{entry.displayName}</span>
                        {user?.userId === entry.userId && (
                          <Badge className="animate-pulse-soft bg-brand-gradient border-transparent text-[10px]">
                            you
                          </Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">
                      {entry.totalScore}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{entry.completed}</TableCell>
                    <TableCell className="text-right tabular-nums">{entry.averageScore}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
