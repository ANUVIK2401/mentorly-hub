import type { ReactNode } from "react";

export function ResponsiveCell({ label, className, children }: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <td role="cell" className={className}>
      <span className="table-cell-label" aria-hidden="true">{label}</span>
      <div className="min-w-0">{children}</div>
    </td>
  );
}
