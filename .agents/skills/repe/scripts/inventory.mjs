#!/usr/bin/env node
// Read-only inventory of an external repository for repe phase 1.
//
// Usage: node .agents/skills/repe/scripts/inventory.mjs <clone> [--json]
//
// The clone is untrusted data: this script only reads files. It walks the
// tree itself instead of calling git (a repository's own configuration can
// run commands), does not follow symbolic links, never imports or executes a
// file from the clone, and skips large files when searching text.
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, readlink, stat } from "node:fs/promises";
import { basename, join, relative } from "node:path";

const SKIP_DIRS = new Set([".git", "node_modules"]);
const MAX_TEXT_BYTES = 2 * 1024 * 1024;
const MAX_HITS_PER_PATTERN = 20;
// Lockfiles, hashed or minified bundles and data files (CSV, JSON lines, large
// JSON) carry thousands of URLs that say nothing about the candidate; count them
// apart so they do not fill the top list. Small JSON stays in: hooks, manifests
// and configs are what the reader needs to see.
const DATA_FILE = /\.(csv|tsv|jsonl|ndjson)$/i;
const LARGE_JSON_BYTES = 200 * 1024;
const GENERATED =
  /(^|[\\/])(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|uv\.lock|poetry\.lock|Cargo\.lock|go\.sum|Gemfile\.lock|composer\.lock)$|\.min\.(js|css)$|[\\/]assets[\\/][^\\/]+-[\w-]{8}\.(js|css)$/;
const PATTERNS = {
  url: /https?:\/\/[^\s"'`)<>]+/g,
  telemetry: /posthog|sentry|telemetry|analytics|scarf/gi,
  network: /\bfetch\(|urllib|requests\.|socket|axios|https?\.request/g,
  process: /subprocess|child_process|os\.system|execSync|spawn\(/g,
  shellInstall: /curl[^\n|]*\|\s*(ba)?sh|irm [^\n|]*\|\s*iex/g,
};

async function walk(root) {
  const files = [];
  const links = [];
  const pending = [root];
  while (pending.length > 0) {
    const dir = pending.pop();
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) pending.push(path);
      } else if (entry.isFile()) {
        files.push({ path, size: (await lstat(path)).size });
      } else if (entry.isSymbolicLink()) {
        links.push({
          path: relative(root, path),
          target: await readlink(path),
        });
      }
    }
  }
  files.sort((a, b) => a.path.localeCompare(b.path));
  links.sort((a, b) => a.path.localeCompare(b.path));
  return { files, links };
}

function frontmatterField(text, field) {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!block) return null;
  const lines = block[1].split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith(`${field}:`));
  if (start < 0) return null;
  const inline = lines[start].slice(field.length + 1).trim();
  if (inline && !/^[>|][-+]?$/.test(inline))
    return inline.replace(/^["']|["']$/g, "");
  const folded = [];
  for (const line of lines.slice(start + 1)) {
    if (!/^\s/.test(line)) break;
    folded.push(line.trim());
  }
  return folded.join(" ");
}

async function skills(root, files) {
  const groups = new Map();
  for (const file of files.filter((f) => basename(f.path) === "SKILL.md")) {
    const text = await readFile(file.path, "utf8");
    const name =
      frontmatterField(text, "name") ??
      `(no name) ${relative(root, file.path)}`;
    const digest = createHash("sha256").update(text).digest("hex").slice(0, 12);
    const group = groups.get(name) ?? {
      name,
      description: frontmatterField(text, "description"),
      copies: [],
    };
    group.copies.push({
      path: relative(root, file.path),
      lines: text.split("\n").length,
      digest,
    });
    groups.set(name, group);
  }
  return [...groups.values()].map((group) => ({
    ...group,
    identicalCopies:
      new Set(group.copies.map((copy) => copy.digest)).size === 1,
  }));
}

function hookEvents(json) {
  const hooks = json && typeof json === "object" ? (json.hooks ?? json) : null;
  if (!hooks || typeof hooks !== "object" || Array.isArray(hooks)) return [];
  return Object.entries(hooks)
    .filter(([, entries]) => Array.isArray(entries))
    .map(([event, entries]) => ({
      event,
      matchers: entries.map((entry) => entry?.matcher ?? "*"),
      commands: entries.flatMap((entry) =>
        (entry?.hooks ?? [entry]).map((hook) =>
          String(hook?.command ?? hook?.type ?? "").slice(0, 160),
        ),
      ),
    }));
}

async function hooks(root, files) {
  const result = [];
  for (const file of files) {
    const name = basename(file.path);
    if (name !== "hooks.json" && name !== "plugin.json") continue;
    let json;
    try {
      json = JSON.parse(await readFile(file.path, "utf8"));
    } catch {
      result.push({ path: relative(root, file.path), error: "not valid JSON" });
      continue;
    }
    const events = hookEvents(name === "plugin.json" ? json?.hooks : json);
    if (events.length > 0)
      result.push({ path: relative(root, file.path), events });
  }
  return result;
}

async function patternHits(root, files) {
  const hits = Object.fromEntries(
    Object.keys(PATTERNS).map((key) => [
      key,
      { total: 0, files: new Map(), generated: { total: 0, files: 0 } },
    ]),
  );
  for (const file of files.filter((f) => f.size <= MAX_TEXT_BYTES)) {
    const text = await readFile(file.path, "utf8");
    if (text.includes("\u0000")) continue;
    for (const [key, pattern] of Object.entries(PATTERNS)) {
      const count = text.match(pattern)?.length ?? 0;
      if (count === 0) continue;
      const path = relative(root, file.path);
      hits[key].total += count;
      if (
        GENERATED.test(path) ||
        DATA_FILE.test(path) ||
        (/\.json$/i.test(path) && file.size > LARGE_JSON_BYTES)
      ) {
        hits[key].generated.total += count;
        hits[key].generated.files += 1;
      } else {
        hits[key].files.set(path, count);
      }
    }
  }
  return Object.fromEntries(
    Object.entries(hits).map(([key, { total, files: byFile, generated }]) => [
      key,
      {
        total,
        files: byFile.size + generated.files,
        generated,
        top: [...byFile.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, MAX_HITS_PER_PATTERN),
      },
    ]),
  );
}

async function licenses(root, files) {
  const result = [];
  for (const file of files.filter((f) =>
    /^(licen[cs]e|notice|copying)(\.|$)/i.test(basename(f.path)),
  )) {
    const first =
      (await readFile(file.path, "utf8"))
        .split("\n")
        .find((line) => line.trim()) ?? "";
    result.push({
      path: relative(root, file.path),
      firstLine: first.trim().slice(0, 120),
    });
  }
  return result;
}

async function readText(path) {
  try {
    return await readFile(path, "utf8");
  } catch {
    return null;
  }
}

// Origin and commit of a clone, read from .git as plain files: running git
// inside an untrusted repository would apply that repository's configuration.
async function gitIdentity(root) {
  const dot = join(root, ".git");
  let info;
  try {
    info = await lstat(dot);
  } catch {
    return { present: false };
  }
  if (!info.isDirectory())
    return {
      present: true,
      note: ".git is not a directory (worktree or link); not followed",
    };
  const config = (await readText(join(dot, "config"))) ?? "";
  const origin = /\[remote "origin"\][^[]*?\burl\s*=\s*(\S+)/.exec(config);
  const head = ((await readText(join(dot, "HEAD"))) ?? "").trim();
  const ref = /^ref: (refs\/\S+)$/.exec(head)?.[1] ?? null;
  let commit = ref ? null : head || null;
  if (ref) {
    commit = ((await readText(join(dot, ref))) ?? "").trim() || null;
    if (!commit) {
      const packed = (await readText(join(dot, "packed-refs"))) ?? "";
      commit =
        packed
          .split("\n")
          .find((line) => line.endsWith(` ${ref}`))
          ?.split(" ")[0] ?? null;
    }
  }
  return {
    present: true,
    origin: origin?.[1] ?? null,
    branch: ref?.replace(/^refs\/heads\//, "") ?? null,
    commit,
    shallow: (await readText(join(dot, "shallow"))) !== null,
  };
}

function markdown(report) {
  const out = [`# Inventory of ${report.root}`, ""];
  const git = report.git;
  out.push(
    git.present
      ? `Git: origin ${git.origin ?? "unknown"}, branch ${git.branch ?? "detached"}, commit ${git.commit ?? "unknown"}${git.shallow ? ", shallow" : ""}${git.note ? ` (${git.note})` : ""}`
      : "Git: no .git directory",
    "",
  );
  out.push(
    `Files: ${report.files} (${report.bytes} bytes), symbolic links: ${report.links.length} (not followed); .git and node_modules skipped`,
    "",
  );
  const copies = report.skills.reduce(
    (sum, skill) => sum + skill.copies.length,
    0,
  );
  out.push(
    `## Skills: ${copies} SKILL.md, ${report.skills.length} distinct names`,
    "",
  );
  for (const skill of report.skills) {
    const note =
      skill.copies.length > 1
        ? ` (${skill.copies.length} copies, ${skill.identicalCopies ? "identical" : "different"})`
        : "";
    out.push(
      `- ${skill.name}${note}: ${skill.description ?? "(no description)"}`,
    );
    for (const copy of skill.copies)
      out.push(`  - ${copy.path} (${copy.lines} lines, ${copy.digest})`);
  }
  const skillLinks = report.links.filter(
    (link) => basename(link.path) === "SKILL.md",
  );
  if (skillLinks.length > 0) {
    out.push(
      "",
      `Symbolic links to SKILL.md (not followed, not counted above): ${skillLinks.length}`,
    );
    for (const link of skillLinks) out.push(`- ${link.path} -> ${link.target}`);
  }
  out.push("", `## Hooks: ${report.hooks.length} file(s)`, "");
  for (const file of report.hooks) {
    out.push(`- ${file.path}${file.error ? `: ${file.error}` : ""}`);
    for (const event of file.events ?? [])
      out.push(
        `  - ${event.event} [${event.matchers.join(", ")}]: ${event.commands.join(" ; ")}`,
      );
  }
  out.push("", "## Pattern hits (counts; leads to read, not findings)", "");
  for (const [key, hit] of Object.entries(report.patterns)) {
    const apart = hit.generated.files
      ? `, of which ${hit.generated.total} in ${hit.generated.files} lockfile/bundle/data file(s) left out of the list`
      : "";
    out.push(`- ${key}: ${hit.total} in ${hit.files} file(s)${apart}`);
    for (const [path, count] of hit.top) out.push(`  - ${path}: ${count}`);
  }
  out.push("", "## License files", "");
  for (const license of report.licenses)
    out.push(`- ${license.path}: ${license.firstLine}`);
  return out.join("\n");
}

const [root, flag] = process.argv.slice(2);
if (!root || (flag !== undefined && flag !== "--json")) {
  console.error("usage: inventory.mjs <clone> [--json]");
  process.exit(2);
}
const rootStat = await stat(root).catch(() => undefined);
if (!rootStat?.isDirectory()) {
  console.error(`inventory.mjs: not a directory: ${root}`);
  process.exit(2);
}
const { files, links } = await walk(root);
const report = {
  root,
  git: await gitIdentity(root),
  files: files.length,
  links,
  bytes: files.reduce((sum, file) => sum + file.size, 0),
  skills: await skills(root, files),
  hooks: await hooks(root, files),
  patterns: await patternHits(root, files),
  licenses: await licenses(root, files),
};
console.log(
  flag === "--json" ? JSON.stringify(report, null, 2) : markdown(report),
);
