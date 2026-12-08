import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { ClerkProvider } from "@clerk/nextjs";

import { PostHogIdentity, SiteHeader } from "@/components/site-header";
import { config } from "@/lib/env";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Daily Challenge",
    template: "%s | Daily Challenge",
  },
  description:
    "A daily learning challenge for engineers: read, answer, get evaluated, and climb the leaderboard.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const content = (
    <>
      <Suspense fallback={<div className="h-14 border-b" />}>
        <SiteHeader />
      </Suspense>
      <Suspense fallback={null}>
        <PostHogIdentity />
      </Suspense>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t py-6">
        <p className="mx-auto max-w-4xl px-4 text-xs text-muted-foreground">
          Daily Challenge — an internal learning competition. Content and results are public;
          submissions require sign-in.
        </p>
      </footer>
    </>
  );

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {config.clerkEnabled ? <ClerkProvider>{content}</ClerkProvider> : content}
      </body>
    </html>
  );
}
