import { after, connection } from "next/server";
import { CalendarOff } from "lucide-react";

import { ChallengeView } from "@/components/challenge/challenge-view";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/current-user";
import { capture } from "@/lib/analytics/server";
import { analyticsEvents } from "@/lib/analytics/events";
import { isBriefingDay } from "@/lib/ai/radar";
import {
  getChallengeQuestions,
  getLatestPublishedChallenge,
  getPublishedChallengeByDate,
} from "@/lib/challenges/service";
import { todayUTC } from "@/lib/dates";
import { getUserSubmission } from "@/lib/submissions/service";

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;

export default async function HomePage() {
  await connection();
  const today = todayUTC();
  const challenge = (await getPublishedChallengeByDate(today)) ?? null;

  if (!challenge) {
    const latest = await getLatestPublishedChallenge();

    if (!latest) {
      return (
        <Card className="bg-hero animate-fade-up">
          <CardContent className="flex flex-col items-center gap-3 py-20 text-center">
            <CalendarOff className="text-gradient size-12" />
            <p className="text-xl font-bold">No briefing yet</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Engineering Intelligence publishes Saturday–Wednesday. The first briefing is
              generated automatically — check back soon.
            </p>
          </CardContent>
        </Card>
      );
    }

    // No briefing today (Thursday/Friday break) — show the latest one.
    const [questions, user] = await Promise.all([
      getChallengeQuestions(latest.id),
      getCurrentUser(),
    ]);
    const submission = user ? await getUserSubmission(latest.id, user.userId) : null;

    const notice = isBriefingDay(todayUTC())
      ? "Today's briefing hasn't been generated yet — here is the latest one. Check back shortly."
      : "No briefing today — Engineering Intelligence takes a Thursday/Friday break. Here's the latest briefing; the next one lands Saturday.";

    return <ChallengeView data={{ challenge: latest, questions, submission }} notice={notice} />;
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
