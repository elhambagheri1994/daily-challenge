import { Auth } from "@/components/auth/auth";

/**
 * Better Auth UI catch-all: renders sign-in, sign-up, forgot-password, etc.
 * for any path under /auth (valid paths are Object.values(viewPaths.auth)).
 */
export default async function AuthPage({
  params,
}: {
  params: Promise<{ path: string }>;
}) {
  const { path } = await params;
  return <Auth path={path} />;
}
