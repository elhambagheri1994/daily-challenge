/** Canonical analytics event names. Payloads must never contain answer text, emails, or names. */
export const analyticsEvents = {
  userSignedUp: "user_signed_up",
  challengeViewed: "challenge_viewed",
  challengeCompleted: "challenge_completed",
  answerSubmitted: "answer_submitted",
  evaluationCompleted: "evaluation_completed",
  leaderboardViewed: "leaderboard_viewed",
  evaluationFailed: "evaluation_failed",
  challengeSaved: "challenge_saved",
  challengeGenerated: "challenge_generated",
  challengeStatusChanged: "challenge_status_changed",
} as const;

export type AnalyticsEvent = (typeof analyticsEvents)[keyof typeof analyticsEvents];
