import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Award, Medal, Users } from "lucide-react";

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
import {
  getChallengeQuestions,
  getPublishedChallengeByDate,
} from "@/lib/challenges/service";
import { formatDate, isDayEnded, isValidDateParam } from "@/lib/dates";
import { getChallengeResults } from "@/lib/submissions/service";

const MEDAL_COLORS = ["text-amber-500", "text-slate-400", "text-amber-700"];

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;


export default async function ChallengeResultsPage({
  params,
}: PageProps<"/challenges/[date]/results">) {
  await connection();
  const { date } = await params;
  if (!isValidDateParam(date)) notFound();

  const challenge = await getPublishedChallengeByDate(date);
  if (!challenge) notFound();

  const [questions, results] = await Promise.all([
    getChallengeQuestions(challenge.id),
    getChallengeResults(challenge.id),
  ]);

  const maxTotal = questions.reduce((sum, q) => sum + q.maxScore, 0);
  const evaluated = results.filter((r) => r.status === "evaluated");
  const pending = results.length - evaluated.length;

  return (
    <div className="space-y-8">
      <header className="bg-hero animate-fade-up -mx-4 space-y-3 rounded-2xl px-4 py-6">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link
            href={`/challenges/${challenge.publishDate}`}
            className="font-medium text-primary underline underline-offset-4"
          >
            {formatDate(challenge.publishDate)}
          </Link>
          <Badge variant="secondary">{challenge.category}</Badge>
        </div>
        <h1 className="text-gradient max-w-3xl text-3xl font-bold tracking-tight">
          {challenge.title}
        </h1>
        <p className="text-muted-foreground">
          {evaluated.length} participant{evaluated.length === 1 ? "" : "s"} evaluated
          {pending > 0 ? ` · ${pending} grading…` : ""}
        </p>
      </header>

      {evaluated.length > 1 && (
        <Podium
          entries={evaluated.slice(0, 3).map((r) => ({
            rank: r.rank,
            displayName: r.displayName,
            totalScore: r.totalScore,
            subtitle: `${maxTotal > 0 ? Math.round((r.totalScore / maxTotal) * 100) : 0}% of points`,
          }))}
        />
      )}

      <Card className="animate-fade-up delay-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="size-4 text-primary" /> Rankings
          </CardTitle>
        </CardHeader>
        <CardContent>
          {results.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No submissions for this challenge.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-14">Rank</TableHead>
                  <TableHead>Participant</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead className="w-24 text-right">%</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((row) => (
                  <TableRow key={row.userId} className="transition-colors">
                    <TableCell>
                      {row.status === "evaluated" && row.rank <= 3 ? (
                        <Medal className={`size-5 ${MEDAL_COLORS[row.rank - 1]}`} />
                      ) : (
                        <span className="text-muted-foreground">
                          {row.status === "evaluated" ? row.rank : "…"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <Avatar name={row.displayName} className="size-7" />
                        <span className="font-medium">{row.displayName}</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.status === "evaluated" ? `${row.totalScore} / ${maxTotal}` : "grading…"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.status === "evaluated" && maxTotal > 0
                        ? `${Math.round((row.totalScore / maxTotal) * 100)}%`
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {isDayEnded(challenge.publishDate) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="size-4 text-primary" /> Key learning points
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-foreground/90">
              {challenge.keyLearningPoints.map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
