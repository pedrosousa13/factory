import { test, expect } from "bun:test";
import {
  pendingSteps,
  repoVersionOf,
  v1ToV2Questions,
  planMigration,
  renderV1ToV2Config,
  renderStampBump,
  type MigrationStep,
} from "../src/migrate";
import { LOOP_SECTION_HEADING } from "../src/stamp";
import { compareStamp } from "../src/preflight";
import { STAMP_VERSION } from "../src/version";
import { parseConfig } from "../src/config";

const LINEAR_V1_DOC = `# Issue tracker: Linear

Some prose.

## Conventions

Conventions body.

${LOOP_SECTION_HEADING}

How the loop talks to this tracker.
`;

const LINEAR_V1_DOC_MISSING_CONVENTIONS = `# Issue tracker: Linear

Some prose.

${LOOP_SECTION_HEADING}

How the loop talks to this tracker.
`;

const GITHUB_V1_DOC = `# Issue tracker: GitHub

Some prose.

${LOOP_SECTION_HEADING}

How the loop talks to this tracker.
`;

const UNRECOGNISED_V1_DOC = `# Issue tracker: Jira

Some prose.

${LOOP_SECTION_HEADING}

How the loop talks to this tracker.
`;

// ───── pendingSteps

test("pendingSteps returns v1-to-v2 AND v2-to-v3 when the repo is at v1 — one combined chain, not just the first step", () => {
  // Every step target is literal (2.0.0, 3.0.0, 3.1.0), a fixed historical
  // fact — not STAMP_VERSION, even though STAMP_VERSION happens to equal the
  // last one today.
  expect(pendingSteps("1.0.0", STAMP_VERSION)).toEqual([
    { k: "v1-to-v2", version: "2.0.0" },
    { k: "v2-to-v3", version: "3.0.0" },
    { k: "v3-to-v3.1", version: "3.1.0" },
  ]);
});

test("pendingSteps offers a 2.0.0 repo the v2-to-v3 and v3-to-v3.1 steps against the current plugin", () => {
  expect(pendingSteps("2.0.0", STAMP_VERSION)).toEqual([
    { k: "v2-to-v3", version: "3.0.0" },
    { k: "v3-to-v3.1", version: "3.1.0" },
  ]);
});

test("pendingSteps offers a 3.0.0 repo exactly the v3-to-v3.1 step against the current plugin", () => {
  expect(pendingSteps("3.0.0", STAMP_VERSION)).toEqual([{ k: "v3-to-v3.1", version: "3.1.0" }]);
});

test("pendingSteps offers a 2.0.0 repo nothing against a plugin older than v2-to-v3's target", () => {
  // The step's target (3.0.0) is a historical fact fixed when it shipped —
  // a plugin that predates it must not offer it early.
  expect(pendingSteps("2.0.0", "2.5.0")).toEqual([]);
});

test("pendingSteps returns steps in version order, not declaration order", () => {
  // Bites when a step is declared out of order: the sort, not declaration
  // order, is what pendingSteps promises.
  const chain = pendingSteps("0.0.0", "99.0.0");
  expect(chain.length).toBeGreaterThan(1);
  for (let i = 1; i < chain.length; i++) {
    expect(compareStamp(chain[i - 1].version, chain[i].version)).toBeLessThan(0);
  }
});

test("pendingSteps returns none when the repo is already at the plugin's version", () => {
  expect(pendingSteps(STAMP_VERSION, STAMP_VERSION)).toEqual([]);
});

test("pendingSteps returns none when the repo is newer than the plugin — the block, not a downgrade", () => {
  expect(pendingSteps("99.0.0", STAMP_VERSION)).toEqual([]);
});

// ───── repoVersion

test("repoVersion reads a v2 stamp's own version", () => {
  expect(repoVersionOf({ k: "v2", version: "1.5.0" })).toBe("1.5.0");
});

test("repoVersion treats a legacy v1 stamp as version 1.0.0, the chain's starting point", () => {
  expect(repoVersionOf({ k: "legacy-v1" })).toBe("1.0.0");
});

test("repoVersion returns null for an unstamped repo — it needs adopt, not migration", () => {
  expect(repoVersionOf({ k: "unstamped" })).toBeNull();
});

// ───── v1ToV2Questions: tracker detection

test("a Linear H1 is detected", () => {
  expect(v1ToV2Questions(LINEAR_V1_DOC).detectedTracker).toBe("linear");
});

test("a GitHub H1 is detected", () => {
  expect(v1ToV2Questions(GITHUB_V1_DOC).detectedTracker).toBe("github");
});

test("detection is case-insensitive", () => {
  const doc = `# issue tracker: LINEAR\n\nprose\n`;
  expect(v1ToV2Questions(doc).detectedTracker).toBe("linear");
});

test("an unrecognised H1 yields no detection, and the step asks cold", () => {
  const q = v1ToV2Questions(UNRECOGNISED_V1_DOC);
  expect(q.detectedTracker).toBeNull();
  expect(q.questions).toEqual([{ k: "tracker" }, { k: "merge-policy" }, { k: "attack-surface" }]);
});

// ───── v1ToV2Questions: exactly two questions, no defaults

test("a detected tracker is offered for confirmation, not folded into the two fresh questions", () => {
  const q = v1ToV2Questions(LINEAR_V1_DOC);
  expect(q.questions).toEqual([{ k: "merge-policy" }, { k: "attack-surface" }]);
});

test("neither the merge-policy nor the attack-surface question carries a default", () => {
  const q = v1ToV2Questions(LINEAR_V1_DOC);
  for (const question of q.questions) {
    expect("default" in question).toBe(false);
  }
});

// ───── planMigration: idempotency

test("planMigration against an already-migrated repo (no pending steps) has no file changes and no questions", () => {
  const plan = planMigration(pendingSteps(STAMP_VERSION, STAMP_VERSION), {
    adapterDoc: LINEAR_V1_DOC,
    renderedAdapterDoc: LINEAR_V1_DOC,
  });
  expect(plan.docDiff).toEqual({ k: "matches" });
  expect(plan.retrofittedDoc).toBeNull();
  expect(plan.questions).toEqual([]);
  expect(plan.writesConfig).toBe(false);
});

// ───── planMigration: wires sections.ts's diff and apply

test("planMigration retrofits a doc missing a whole section, using sections.ts's diff and apply", () => {
  const plan = planMigration(pendingSteps("1.0.0", STAMP_VERSION), {
    adapterDoc: LINEAR_V1_DOC_MISSING_CONVENTIONS,
    renderedAdapterDoc: LINEAR_V1_DOC,
  });
  expect(plan.docDiff.k).toBe("missing-sections");
  expect(plan.retrofittedDoc).toBe(LINEAR_V1_DOC);
  expect(plan.writesConfig).toBe(true);
  expect(plan.detectedTracker).toBe("linear");
  expect(plan.questions).toEqual([{ k: "merge-policy" }, { k: "attack-surface" }]);
});

// ───── planMigration: the other-difference branch

test("planMigration on a drifted doc: no retrofit offered, config still written, questions still asked", () => {
  // The branch the only real-world input in existence takes — this repo's own
  // v1 adapter doc has drifted from its template (see conformance/v1repo.ts).
  const drifted = LINEAR_V1_DOC.replace("Conventions body.", "The maintainer rewrote this section.");
  const plan = planMigration(pendingSteps("1.0.0", STAMP_VERSION), {
    adapterDoc: drifted,
    renderedAdapterDoc: LINEAR_V1_DOC,
  });
  expect(plan.docDiff.k).toBe("other-difference");
  expect(plan.retrofittedDoc).toBeNull();
  expect(plan.writesConfig).toBe(true);
  expect(plan.detectedTracker).toBe("linear");
  expect(plan.questions).toEqual([{ k: "merge-policy" }, { k: "attack-surface" }]);
});

// ───── planMigration: one combined plan for several pending steps

test("a combined plan over several pending steps still returns one plan, not one per step", () => {
  const steps: MigrationStep[] = [
    { k: "v1-to-v2", version: STAMP_VERSION },
    { k: "v1-to-v2", version: STAMP_VERSION },
  ];
  const plan = planMigration(steps, {
    adapterDoc: LINEAR_V1_DOC_MISSING_CONVENTIONS,
    renderedAdapterDoc: LINEAR_V1_DOC,
  });
  expect(Array.isArray(plan)).toBe(false);
  expect(plan.questions).toEqual([{ k: "merge-policy" }, { k: "attack-surface" }]);
});

// ───── planMigration: v2-to-v3's glossary rename

const V2_TO_V3: MigrationStep[] = [{ k: "v2-to-v3", version: "3.0.0" }];

// v2-to-v3 touches no template section in these tests, so the adapter doc
// and its rendered template are identical — the only thing under test is
// `renames`/`glossaryBlocks`.
const V2_INPUT = { adapterDoc: LINEAR_V1_DOC, renderedAdapterDoc: LINEAR_V1_DOC };

test("v2-to-v3 asks no new questions, and still writes config", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: false, contextMapMd: false, glossaryMd: false, glossaryMapMd: false },
  });
  expect(plan.questions).toEqual([]);
  expect(plan.detectedTracker).toBeNull();
  expect(plan.writesConfig).toBe(true);
});

// ───── the root pair: CONTEXT.md / GLOSSARY.md

test("CONTEXT.md present, GLOSSARY.md absent: plans the rename", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: true, contextMapMd: false, glossaryMd: false, glossaryMapMd: false },
  });
  expect(plan.renames).toEqual([{ from: "CONTEXT.md", to: "GLOSSARY.md" }]);
  expect(plan.glossaryBlocks).toEqual([]);
});

test("GLOSSARY.md already present, CONTEXT.md absent: idempotent, no rename", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: false, contextMapMd: false, glossaryMd: true, glossaryMapMd: false },
  });
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([]);
});

test("neither CONTEXT.md nor GLOSSARY.md present: no rename — the glossary is created lazily", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: false, contextMapMd: false, glossaryMd: false, glossaryMapMd: false },
  });
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([]);
});

test("both CONTEXT.md and GLOSSARY.md present: a conflict block, never overwritten, never renamed, config not written", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: true, contextMapMd: false, glossaryMd: true, glossaryMapMd: false },
  });
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([{ k: "conflict", from: "CONTEXT.md", to: "GLOSSARY.md" }]);
  expect(plan.writesConfig).toBe(false);
});

// ───── the map pair: a multi-context repo is never auto-migrated

test("CONTEXT-MAP.md present: a multi-context block, nothing renamed for the map pair, config not written", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: false, contextMapMd: true, glossaryMd: false, glossaryMapMd: false },
  });
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([{ k: "multi-context" }]);
  expect(plan.writesConfig).toBe(false);
});

test("CONTEXT-MAP.md present alongside GLOSSARY-MAP.md: still a multi-context block, not a conflict", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: false, contextMapMd: true, glossaryMd: false, glossaryMapMd: true },
  });
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([{ k: "multi-context" }]);
});

test("only GLOSSARY-MAP.md present, no CONTEXT-MAP.md: nothing to do", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: false, contextMapMd: false, glossaryMd: false, glossaryMapMd: true },
  });
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([]);
});

// ───── the two pairs combine: the map's block withholds the root rename too

test("CONTEXT.md alone (root renamable) plus CONTEXT-MAP.md (multi-context): the root rename is withheld, not applied on its own", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: true, contextMapMd: true, glossaryMd: false, glossaryMapMd: false },
  });
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([{ k: "multi-context" }]);
  expect(plan.writesConfig).toBe(false);
});

test("both pairs blocked at once: a root conflict and a multi-context repo, both reported, nothing renamed", () => {
  const plan = planMigration(V2_TO_V3, {
    ...V2_INPUT,
    glossaryFiles: { contextMd: true, contextMapMd: true, glossaryMd: true, glossaryMapMd: false },
  });
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([
    { k: "conflict", from: "CONTEXT.md", to: "GLOSSARY.md" },
    { k: "multi-context" },
  ]);
  expect(plan.writesConfig).toBe(false);
});

test("omitting glossaryFiles entirely reads as neither name existing — harmless when no rename is wanted", () => {
  const plan = planMigration(V2_TO_V3, V2_INPUT);
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([]);
});

test("a v1 repo's combined chain plans the glossary rename alongside the v1-to-v2 retrofit — one plan, one diff, one approval", () => {
  const plan = planMigration(pendingSteps("1.0.0", STAMP_VERSION), {
    adapterDoc: LINEAR_V1_DOC_MISSING_CONVENTIONS,
    renderedAdapterDoc: LINEAR_V1_DOC,
    glossaryFiles: { contextMd: true, contextMapMd: false, glossaryMd: false, glossaryMapMd: false },
  });
  // v1-to-v2's own work is unaffected by v2-to-v3 riding along.
  expect(plan.docDiff.k).toBe("missing-sections");
  expect(plan.retrofittedDoc).toBe(LINEAR_V1_DOC);
  expect(plan.detectedTracker).toBe("linear");
  expect(plan.questions).toEqual([{ k: "merge-policy" }, { k: "attack-surface" }]);
  // v2-to-v3's rename rides along in the same plan.
  expect(plan.renames).toEqual([{ from: "CONTEXT.md", to: "GLOSSARY.md" }]);
  expect(plan.writesConfig).toBe(true);
});

test("a v1 repo whose glossary is blocked writes no config at all, even though v1-to-v2 has its own work ready", () => {
  const plan = planMigration(pendingSteps("1.0.0", STAMP_VERSION), {
    adapterDoc: LINEAR_V1_DOC_MISSING_CONVENTIONS,
    renderedAdapterDoc: LINEAR_V1_DOC,
    glossaryFiles: { contextMd: true, contextMapMd: false, glossaryMd: true, glossaryMapMd: false },
  });
  expect(plan.renames).toEqual([]);
  expect(plan.glossaryBlocks).toEqual([{ k: "conflict", from: "CONTEXT.md", to: "GLOSSARY.md" }]);
  expect(plan.writesConfig).toBe(false);
});

// ───── renderV1ToV2Config

test("renderV1ToV2Config writes exactly the four fields a v1 repo can answer, stampVersion from STAMP_VERSION", () => {
  const content = renderV1ToV2Config({ tracker: "linear", merge: "squash", attackSurface: true });
  const parsed = JSON.parse(content);
  expect(Object.keys(parsed).sort()).toEqual(["attackSurface", "merge", "stampVersion", "tracker"]);
  expect(parsed.stampVersion).toBe(STAMP_VERSION);
});

test("renderV1ToV2Config's output parses as a valid config", () => {
  const content = renderV1ToV2Config({
    tracker: "github",
    repo: "owner/name",
    merge: "human",
    attackSurface: false,
  });
  const result = parseConfig(content);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("unreachable");
  expect(result.config).toEqual({
    stampVersion: STAMP_VERSION,
    tracker: { kind: "github", repo: "owner/name" },
    merge: { policy: "human" },
    attackSurface: false,
  });
});

// A GitHub config with no `tracker.repo` names no repo to run `gh` against.
// The adopt skill has always written it; migration wrote a config that
// silently omitted it.
test("renderV1ToV2Config writes tracker.repo when the tracker is github", () => {
  const parsed = JSON.parse(
    renderV1ToV2Config({ tracker: "github", repo: "pedrosousa13/factory", merge: "squash", attackSurface: false }),
  );
  expect(parsed.tracker).toEqual({ kind: "github", repo: "pedrosousa13/factory" });
  // Still four top-level keys — repo is nested, not a fifth field.
  expect(Object.keys(parsed).sort()).toEqual(["attackSurface", "merge", "stampVersion", "tracker"]);
});

// Linear scopes issues by project and team, not by a GitHub slug, so a repo
// answer that arrives anyway is dropped rather than written into a config
// where nothing would read it.
test("renderV1ToV2Config never writes tracker.repo on linear", () => {
  const parsed = JSON.parse(
    renderV1ToV2Config({ tracker: "linear", repo: "owner/name", merge: "squash", attackSurface: false }),
  );
  expect(parsed.tracker).toEqual({ kind: "linear" });
});

// ───── renderStampBump

test("renderStampBump bumps stampVersion to STAMP_VERSION and preserves every other known field", () => {
  const existing = JSON.stringify(
    {
      stampVersion: "2.0.0",
      tracker: { kind: "github", repo: "owner/name" },
      merge: { policy: "human", method: "rebase" },
      attackSurface: true,
    },
    null,
    2,
  );
  const content = renderStampBump(existing);
  const parsed = JSON.parse(content);
  expect(parsed.stampVersion).toBe(STAMP_VERSION);
  expect(parsed.tracker).toEqual({ kind: "github", repo: "owner/name" });
  expect(parsed.merge).toEqual({ policy: "human", method: "rebase" });
  expect(parsed.attackSurface).toBe(true);
});

test("renderStampBump preserves keys it doesn't itself know about", () => {
  const existing = JSON.stringify({
    stampVersion: "2.0.0",
    tracker: { kind: "linear" },
    merge: { policy: "squash" },
    attackSurface: false,
    somethingFutureFactoryAddedLater: 42,
  });
  const parsed = JSON.parse(renderStampBump(existing));
  expect(parsed.stampVersion).toBe(STAMP_VERSION);
  expect(parsed.somethingFutureFactoryAddedLater).toBe(42);
});

test("renderStampBump throws a clear error when the parsed JSON is not a plain object", () => {
  expect(() => renderStampBump("[1, 2, 3]")).toThrow(/not a JSON object/);
  expect(() => renderStampBump("null")).toThrow(/not a JSON object/);
  expect(() => renderStampBump('"a string"')).toThrow(/not a JSON object/);
  expect(() => renderStampBump("42")).toThrow(/not a JSON object/);
});

test("renderStampBump's output parses as a valid config", () => {
  const existing = JSON.stringify({
    stampVersion: "2.0.0",
    tracker: { kind: "github", repo: "owner/name" },
    merge: { policy: "human" },
    attackSurface: false,
  });
  const result = parseConfig(renderStampBump(existing));
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("unreachable");
  expect(result.config.stampVersion).toBe(STAMP_VERSION);
});

// ───── planMigration: v3-to-v3.1's adapter template update

const V3_TO_V31: MigrationStep[] = [{ k: "v3-to-v3.1", version: "3.1.0" }];
const OLD_TEMPLATE = LINEAR_V1_DOC;
const NEW_TEMPLATE = LINEAR_V1_DOC.replace("How the loop talks to this tracker.", "How the loop talks to this tracker, in one listing.");

test("v3-to-v3.1 replaces an adapter doc that is the unedited previous template, asking nothing", () => {
  const plan = planMigration(V3_TO_V31, {
    adapterDoc: OLD_TEMPLATE,
    renderedAdapterDoc: NEW_TEMPLATE,
    previousRenderedAdapterDoc: OLD_TEMPLATE,
  });
  expect(plan.templateUpdate).toBe(NEW_TEMPLATE);
  expect(plan.questions).toEqual([]);
  expect(plan.writesConfig).toBe(true);
});

test("v3-to-v3.1 leaves an edited adapter doc to the maintainer's three-way choice", () => {
  const edited = OLD_TEMPLATE + "\nA line the maintainer added.\n";
  const plan = planMigration(V3_TO_V31, {
    adapterDoc: edited,
    renderedAdapterDoc: NEW_TEMPLATE,
    previousRenderedAdapterDoc: OLD_TEMPLATE,
  });
  expect(plan.templateUpdate).toBeNull();
  expect(plan.docDiff.k).toBe("other-difference");
  expect(plan.writesConfig).toBe(true);
});

test("v3-to-v3.1 is idempotent: a doc already at the new template needs nothing", () => {
  const plan = planMigration(V3_TO_V31, {
    adapterDoc: NEW_TEMPLATE,
    renderedAdapterDoc: NEW_TEMPLATE,
    previousRenderedAdapterDoc: OLD_TEMPLATE,
  });
  expect(plan.templateUpdate).toBeNull();
  expect(plan.docDiff).toEqual({ k: "matches" });
});

test("v3-to-v3.1 without a previous template falls back to the section rules", () => {
  const plan = planMigration(V3_TO_V31, { adapterDoc: OLD_TEMPLATE, renderedAdapterDoc: NEW_TEMPLATE });
  expect(plan.templateUpdate).toBeNull();
  expect(plan.docDiff.k).toBe("other-difference");
});

test("templateUpdate is null when no v3-to-v3.1 step is pending, even if the doc equals the previous template", () => {
  const plan = planMigration([{ k: "v2-to-v3", version: "3.0.0" }], {
    adapterDoc: OLD_TEMPLATE,
    renderedAdapterDoc: NEW_TEMPLATE,
    previousRenderedAdapterDoc: OLD_TEMPLATE,
  });
  expect(plan.templateUpdate).toBeNull();
});
