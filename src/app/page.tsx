import { after, connection } from "next/server";
import Link from "next/link";
import { CalendarOff } from "lucide-react";

import { ChallengeView } from "@/components/challenge/challenge-view";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/current-user";
import { capture } from "@/lib/analytics/server";
import { analyticsEvents } from "@/lib/analytics/events";
import {
  getChallengeQuestions,
  getPublishedChallengeByDate,
} from "@/lib/challenges/service";
import { todayUTC } from "@/lib/dates";
import { getUserSubmission } from "@/lib/submissions/service";

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;


export default async function HomePage() {
  await connection();
  const today = todayUTC();
  const challenge = await getPublishedChallengeByDate(today);

  if (!challenge) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <CalendarOff className="size-10 text-muted-foreground" />
          <p className="text-lg font-semibold">No challenge today</p>
          <p className="max-w-md text-sm text-muted-foreground">
            The next challenge is generated automatically every night. Browse the{" "}
            <Link href="/history" className="font-medium text-primary underline underline-offset-4">
              challenge history
            </Link>{" "}
            in the meantime.
          </p>
        </CardContent>
      </Card>
    );
  }

  const [questions, user] = await Promise.all([
    getChallengeQuestions(challenge.id),
    getCurrentUser(),
  ]);
  const submission = user ? await getUserSubmission(challenge.id, user.userId) : null;

  after(async () => {
    if (user) {
      capture({
        event: analyticsEvents.challengeViewed,
        distinctId: user.userId,
        properties: { challengeId: challenge.id, isAuthenticated: true },
      });
    }
  });

  return <ChallengeView data={{ challenge, questions, submission }} />;
}
