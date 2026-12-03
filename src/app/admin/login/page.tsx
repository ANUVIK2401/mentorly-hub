import { privatePageMetadata } from "@/components/page-metadata";
import { redirect } from "next/navigation";
import { adminEnabled, isAdmin } from "@/lib/auth";
import { first, type SearchParams } from "@/lib/query";
import { signIn } from "./actions";

export const metadata = privatePageMetadata("Admin sign in", "Sign in to the Mentorly Hub administration panel.");

export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  if (await isAdmin()) redirect("/admin");
  const error = first((await searchParams).error);
  const enabled = adminEnabled();

  return (
    <div className="section-panel mx-auto max-w-md space-y-6 p-5 sm:p-8">
      <header className="space-y-3 border-b border-line pb-5">
        <span className="brand-mark" aria-hidden="true" />
        <h1 className="text-4xl">Admin sign in</h1>
        <p className="text-sm text-muted">Review applications and manage projects and cohorts.</p>
      </header>

      {!enabled ? (
        <div className="space-y-2 rounded-md border border-line bg-warn-soft p-4 text-sm text-warn">
          <p className="font-medium">Admin is disabled on this deployment.</p>
          <p>
            Set the <code>ADMIN_PASSWORD</code> environment variable (and redeploy) to enable it. There is intentionally no
            default password in production.
          </p>
        </div>
      ) : (
        <form action={signIn} className="space-y-4">
          {error === "wrong" ? (
            <p role="alert" className="rounded-md border border-bad bg-bad-soft p-3 text-sm text-bad">
              Incorrect password.
            </p>
          ) : null}
          {error === "rate" ? (
            <p role="alert" className="rounded-md border border-bad bg-bad-soft p-3 text-sm text-bad">
              Too many attempts. Wait a minute and try again.
            </p>
          ) : null}
          <label className="block space-y-1 text-sm font-medium">
            Password
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-sm"
            />
          </label>
          <button type="submit" className="button btn-primary w-full">
            Sign in
          </button>
        </form>
      )}
    </div>
  );
}
