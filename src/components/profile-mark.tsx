export function ProfileMark({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("");
  return <span className="profile-mark" aria-hidden="true">{initials}</span>;
}
