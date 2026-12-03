"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto max-w-md space-y-3 py-16 text-center">
      <h1 className="text-3xl font-semibold">This page couldn’t load</h1>
      <p className="text-muted">Please try again in a moment.</p>
      <button type="button" onClick={retry} className="btn-primary h-10 rounded-lg px-4 text-sm font-semibold">
        Try again
      </button>
    </div>
  );
}
