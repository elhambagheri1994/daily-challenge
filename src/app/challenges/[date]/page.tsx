import { after, connection } from "next/server";
import { notFound } from "next/navigation";

import { ChallengeView } from "@/components/challenge/challenge-view";
import { getCurrentUser } from "@/lib/auth/current-user";
import { capture } from "@/lib/analytics/server";
import { analyticsEvents } from "@/lib/analytics/events";
import {
  getChallengeQuestions,
  getPublishedChallengeByDate,
} from "@/lib/challenges/service";
import { isValidDateParam } from "@/lib/dates";
import { getUserSubmission } from "@/lib/submissions/service";

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;


export default async function ChallengePage({ params }: PageProps<"/challenges/[date]">) {
  await connection();
  const { date } = await params;
  if (!isValidDateParam(date)) notFound();

  const challenge = await getPublishedChallengeByDate(date);
  if (!challenge) notFound();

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
