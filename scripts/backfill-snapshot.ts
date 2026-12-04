import { execFileSync } from "node:child_process";
import { open, realpath, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { SnapshotError, type ContentSnapshot } from "@/db/backfill-content";

async function directoryIdentity(path: string) {
  const { dev, ino } = await stat(path, { bigint: true });
  return `${dev}:${ino}`;
}

async function isInWorktree(directory: string) {
  const worktrees = execFileSync("git", ["-C", __dirname, "worktree", "list", "--porcelain", "-z"], {
    encoding: "utf8",
  }).split("\0").filter((entry) => entry.startsWith("worktree ")).map((entry) => entry.slice(9));
  const roots = new Set(await Promise.all(worktrees.map(async (root) => {
    try {
      return await directoryIdentity(root);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  })));
  // Directory identities also detect aliases on case-insensitive volumes.
  for (let path = directory; ; path = dirname(path)) {
    if (roots.has(await directoryIdentity(path))) return true;
    if (dirname(path) === path) return false;
  }
}

export async function resolveSnapshotPath(input: string, creating: boolean) {
  const path = resolve(input);
  const resolved = creating ? join(await realpath(dirname(path)), basename(path)) : await realpath(path);
  if (await isInWorktree(dirname(resolved))) {
    throw new SnapshotError("The snapshot path must be outside all repository worktrees.");
  }
  return resolved;
}

export async function writeSnapshot(path: string, snapshot: ContentSnapshot) {
  const file = await open(path, "wx", 0o600);
  try {
    await file.writeFile(JSON.stringify(snapshot, null, 2) + "\n");
    await file.sync();
  } finally {
    await file.close();
  }
}
