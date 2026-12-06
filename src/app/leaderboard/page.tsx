import Link from "next/link";
import { after, connection } from "next/server";
import { Medal, Trophy } from "lucide-react";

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
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Trophy className="size-6 text-primary" /> Leaderboard
          </h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <nav className="flex gap-1 rounded-lg bg-muted p-1">
          {RANGES.map((r) => (
            <Link
              key={r.key}
              href={`/leaderboard?range=${r.key}${r.key === "daily" ? `&date=${date}` : ""}`}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                range === r.key
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {r.label}
            </Link>
          ))}
        </nav>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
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
                {entries.map((entry) => (
                  <TableRow
                    key={entry.userId}
                    className={cn(user?.userId === entry.userId && "bg-primary/[0.04]")}
                  >
                    <TableCell>
                      {entry.rank <= 3 ? (
                        <Medal className={`size-5 ${MEDAL_COLORS[entry.rank - 1]}`} />
                      ) : (
                        <span className="text-muted-foreground">{entry.rank}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{entry.displayName}</span>
                      {user?.userId === entry.userId && (
                        <Badge variant="secondary" className="ml-2">
                          you
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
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
