import type { Metadata } from "next";
import { NavLink } from "@/components/nav-link";
import { requireAdmin } from "@/lib/auth";
import { signOut } from "./actions";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin · Mentorly Hub" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Every admin page and action also calls requireAdmin() itself.
  await requireAdmin();
  return (
    <div className="admin-shell space-y-6">
      <div className="section-panel flex flex-wrap items-center justify-between gap-2 p-2">
        <nav aria-label="Admin" className="admin-nav">
          <NavLink href="/admin" exact>Overview</NavLink>
          <NavLink href="/admin/applications">Applications</NavLink>
          <NavLink href="/admin/cohorts">Cohorts</NavLink>
          <NavLink href="/admin/projects">Projects</NavLink>
          <NavLink href="/admin/instructors">Instructors</NavLink>
          <a href="/admin/export" className="nav-link">Export to Excel</a>
        </nav>
        <form action={signOut}>
          <button type="submit" className="nav-link">Sign out</button>
        </form>
      </div>
      {children}
    </div>
  );
}
