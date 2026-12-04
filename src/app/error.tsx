"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="section-panel mx-auto max-w-xl space-y-4 px-6 py-12 text-center">
      <h1 className="text-4xl">This page couldn’t load</h1>
      <p className="text-muted">Please try again in a moment.</p>
      <button type="button" onClick={retry} className="button btn-primary">
        Try again
      </button>
    </div>
  );
}
