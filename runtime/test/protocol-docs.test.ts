// Guards the split protocol (PROTOCOL.md core + protocol/*.md): every
// pointer resolves, every moved section's stub names a file that carries
// the heading, and the always-read documents stay inside a size budget so
// a Loop Session's fixed context cost cannot creep back up unnoticed.
import { expect, test } from "bun:test";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

function markdownFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(ROOT, dir))) {
    // docs/specs holds dated design records that quote the protocol as it
    // stood when each was written; they are history, not live pointers.
    if (name === ".git" || name === "node_modules" || name === "specs") continue;
    const p = join(dir, name);
    if (statSync(join(ROOT, p)).isDirectory()) out.push(...markdownFiles(p));
    else if (name.endsWith(".md") || name.endsWith(".ts") || name.endsWith(".sh")) out.push(p);
  }
  return out;
}

// Bytes, not tokens: about four bytes a token. Raise a budget only on purpose.
const BUDGETS: [string, number][] = [
  ["PROTOCOL.md", 36_000],
  ["skills/factory/SKILL.md", 4_500],
  ["templates/stamp/docs/agents/issue-tracker-github.md", 18_500],
];

for (const [file, max] of BUDGETS) {
  test(`${file} stays within its ${max}-byte budget`, () => {
    expect(Buffer.byteLength(read(file))).toBeLessThanOrEqual(max);
  });
}

test("every protocol/*.md pointer names a file that exists", () => {
  const missing: string[] = [];
  for (const f of markdownFiles(".")) {
    for (const m of read(f).matchAll(/protocol\/([a-z-]+)\.md/g)) {
      if (!existsSync(join(ROOT, "protocol", `${m[1]}.md`))) missing.push(`${f}: protocol/${m[1]}.md`);
    }
  }
  expect(missing).toEqual([]);
});

test("every moved section's stub points at a file carrying the same heading", () => {
  const core = read("PROTOCOL.md");
  const stubs = [...core.matchAll(/^(## .+)\n\nMoved to `\$\{CLAUDE_PLUGIN_ROOT\}\/(protocol\/[a-z-]+\.md)`/gm)];
  expect(stubs.length).toBeGreaterThan(0);
  for (const [, heading, file] of stubs) {
    expect(read(file).split("\n")).toContain(heading);
  }
});

test("every PROTOCOL.md \"## heading\" reference elsewhere names a heading the core still carries", () => {
  const headings = read("PROTOCOL.md")
    .split("\n")
    .filter((l) => l.startsWith("## "));
  const broken: string[] = [];
  for (const f of markdownFiles(".")) {
    // Join wrapped lines, dropping a code comment's leader so a reference
    // split across two comment lines still reads as one.
    const leader = f.endsWith(".sh") ? /\s*\n\s*(#\s*)?/g : /\s*\n\s*(\/\/\s*|\*\s*)?/g;
    const text = read(f).replace(leader, " ");
    for (const m of text.matchAll(/PROTOCOL\.md`?(?:'s)? "(## [^"]+?)"/g)) {
      const ref = m[1].trim();
      if (!headings.some((h) => h.startsWith(ref))) broken.push(`${relative(ROOT, join(ROOT, f))}: ${ref}`);
    }
  }
  expect(broken).toEqual([]);
});
