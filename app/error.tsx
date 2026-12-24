"use client";

import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-bold text-[var(--ink)]">
        Something went wrong.
      </h1>
      <p className="mt-2 text-sm text-[var(--ink-muted)]">
        No order or cart changes were lost. Please try again.
      </p>
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--brand)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
        >
          Try again
        </button>
        <Link
          href="/home"
          className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[var(--line)] px-5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
        >
          Home
        </Link>
      </div>
    </div>
  );
}
