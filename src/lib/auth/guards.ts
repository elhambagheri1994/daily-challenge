import { redirect } from "next/navigation";

import { getCurrentUser, type SessionUser } from "./current-user";

/** For pages: signed-in user or redirect to home (which surfaces sign-in). */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  return user;
}

/** For admin pages and admin server actions. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (!user.isAdmin) redirect("/");
  return user;
}
