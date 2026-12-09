/** Canonical analytics event names. Payloads must never contain answer text, emails, or names. */
export const analyticsEvents = {
  userSignedUp: "user_signed_up",
  challengeViewed: "challenge_viewed",
  challengeCompleted: "challenge_completed",
  answerSubmitted: "answer_submitted",
  evaluationCompleted: "evaluation_completed",
  leaderboardViewed: "leaderboard_viewed",
} as const;

export type AnalyticsEvent = (typeof analyticsEvents)[keyof typeof analyticsEvents];
