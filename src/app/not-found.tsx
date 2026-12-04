import Link from "next/link";

export default function NotFound() {
  return (
    <div className="section-panel mx-auto max-w-xl space-y-4 px-6 py-12 text-center">
      <h1 className="text-4xl">Page not found</h1>
      <p className="text-muted">That page does not exist, or the project is no longer listed.</p>
      <Link href="/projects" className="button btn-primary">
        Browse projects
      </Link>
    </div>
  );
}
