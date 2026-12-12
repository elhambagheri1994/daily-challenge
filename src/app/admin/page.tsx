import Link from "next/link";
import { connection } from "next/server";
import { CalendarPlus, Pencil, Sparkles } from "lucide-react";

import {
  generateChallengeAction,
  retryEvaluationAction,
  setChallengeStatusAction,
} from "@/app/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { addDaysUTC, formatDate, todayUTC } from "@/lib/dates";
import { listAllChallengesForAdmin, getAdminStats } from "@/lib/challenges/service";
import { db } from "@/db";
import { eq } from "drizzle-orm";
import { submissions } from "@/db/schema";

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;


export const metadata = { title: "Admin" };

const STATUS_BADGES: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  scheduled: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  published: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  unpublished: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
};

export default async function AdminPage() {
  await connection();
  const [stats, challenges, failed] = await Promise.all([
    getAdminStats(),
    listAllChallengesForAdmin(),
    db
      .select({ id: submissions.id, challengeId: submissions.challengeId })
      .from(submissions)
      .where(eq(submissions.status, "failed"))
      .limit(20),
  ]);

  const failedWithInfo = failed;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Admin</h1>
        <div className="flex items-center gap-2">
          <form action={generateChallengeAction}>
            <input type="hidden" name="date" value={addDaysUTC(todayUTC(), 1)} />
            <Button type="submit" variant="secondary">
              <Sparkles /> Generate tomorrow&apos;s challenge
            </Button>
          </form>
          <Button render={<Link href="/admin/challenges/new" />}>
            <CalendarPlus /> New challenge
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Published", value: stats.publishedCount },
          { label: "Scheduled", value: stats.scheduledCount },
          { label: "Drafts", value: stats.draftCount },
          { label: "Submissions", value: stats.submissionCount },
        ].map(({ label, value }) => (
          <Card key={label} className="gap-1 py-4">
            <CardContent className="flex flex-col items-center gap-1 px-4 text-center">
              <span className="text-2xl font-bold tabular-nums">{value}</span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      {stats.failedCount > 0 && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-base text-destructive">
              {stats.failedCount} failed evaluation{stats.failedCount === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {failedWithInfo.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">
                  Submission {s.id.slice(0, 8)} on challenge {s.challengeId.slice(0, 8)}
                </span>
                <form action={retryEvaluationAction}>
                  <input type="hidden" name="submissionId" value={s.id} />
                  <Button type="submit" size="sm" variant="outline">
                    Retry evaluation
                  </Button>
                </form>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Challenges · avg score{" "}
            {stats.averageScorePercent != null ? `${stats.averageScorePercent}%` : "—"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Participants</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {challenges.map((challenge) => (
                <TableRow key={challenge.id}>
                  <TableCell>{formatDate(challenge.publishDate)}</TableCell>
                  <TableCell className="max-w-xs truncate font-medium">
                    {challenge.title}
                    {challenge.source === "ai" && (
                      <Badge variant="secondary" className="ml-2">
                        AI
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-medium capitalize ${STATUS_BADGES[challenge.status]}`}
                    >
                      {challenge.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {challenge.participantCount}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {challenge.status !== "published" && challenge.status !== "scheduled" && (
                        <form action={setChallengeStatusAction}>
                          <input type="hidden" name="id" value={challenge.id} />
                          <input type="hidden" name="status" value="published" />
                          <Button size="xs" variant="ghost" type="submit">
                            Publish
                          </Button>
                        </form>
                      )}
                      {challenge.status === "scheduled" && (
                        <form action={setChallengeStatusAction}>
                          <input type="hidden" name="id" value={challenge.id} />
                          <input type="hidden" name="status" value="unpublished" />
                          <Button size="xs" variant="ghost" type="submit">
                            Unpublish
                          </Button>
                        </form>
                      )}
                      {challenge.status === "published" && (
                        <form action={setChallengeStatusAction}>
                          <input type="hidden" name="id" value={challenge.id} />
                          <input type="hidden" name="status" value="unpublished" />
                          <Button size="xs" variant="ghost" type="submit">
                            Unpublish
                          </Button>
                        </form>
                      )}
                      <Button
                        render={<Link href={`/admin/challenges/${challenge.id}/edit`} />}
                        size="icon-xs"
                        variant="ghost"
                      >
                        <Pencil />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
