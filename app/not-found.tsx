import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-semibold text-[var(--brand)]">404</p>
      <h1 className="mt-2 text-2xl font-bold text-[var(--ink)]">
        We could not find this page.
      </h1>
      <p className="mt-2 text-sm text-[var(--ink-muted)]">
        The link may be old or belong to another account.
      </p>
      <Link
        href="/home"
        className="mt-6 inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--brand)] px-6 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
      >
        Go to Home
      </Link>
    </div>
  );
}
