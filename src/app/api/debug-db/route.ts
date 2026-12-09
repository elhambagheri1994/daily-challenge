import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";

import { db } from "@/db";
import { todayUTC } from "@/lib/dates";
import {
  ensurePublishedChallenges,
  getChallengeQuestions,
  getPublishedChallengeByDate,
} from "@/lib/challenges/service";

/**
 * TEMPORARY diagnostic endpoint — remove once the production render error is
 * identified. Runs the exact DB steps the home page's dynamic render performs
 * and reports each step's outcome, so the real error behind the React #441
 * crash is visible without Vercel log access. Never returns credentials:
 * only the connection host/database (password masked).
 */
export async function GET() {
  const steps: Record<string, unknown> = {};

  // 0. Which database is configured (host + db name only).
  try {
    const raw = process.env.DATABASE_URL ?? "(not set)";
    const url = new URL(raw);
    steps.database = {
      host: url.hostname,
      database: url.pathname.replace("/", ""),
      hasPassword: Boolean(url.password),
    };
  } catch {
    steps.database = { error: "DATABASE_URL is not a valid URL", raw: process.env.DATABASE_URL };
  }

  // 1. Raw connectivity.
  try {
    await db.execute(sql`select 1`);
    steps.select1 = "ok";
  } catch (error) {
    steps.select1 = { error: String(error), cause: String((error as Error).cause ?? "") };
  }

  // 2. Same promotion write the home render performs.
  try {
    await ensurePublishedChallenges();
    steps.ensurePublishedChallenges = "ok";
  } catch (error) {
    steps.ensurePublishedChallenges = { error: String(error), cause: String((error as Error).cause ?? "") };
  }

  // 3. Today's challenge fetch.
  try {
    const challenge = await getPublishedChallengeByDate(todayUTC());
    steps.getPublishedChallengeByDate = challenge
      ? { ok: true, id: challenge.id, title: challenge.title }
      : { ok: true, found: false };
  } catch (error) {
    steps.getPublishedChallengeByDate = { error: String(error), cause: String((error as Error).cause ?? "") };
  }

  // 4. Questions fetch.
  try {
    const challenge = await getPublishedChallengeByDate(todayUTC());
    if (challenge) {
      const questions = await getChallengeQuestions(challenge.id);
      steps.getChallengeQuestions = { ok: true, count: questions.length };
    } else {
      steps.getChallengeQuestions = { skipped: "no challenge today" };
    }
  } catch (error) {
    steps.getChallengeQuestions = { error: String(error), cause: String((error as Error).cause ?? "") };
  }

  return NextResponse.json(steps);
}
