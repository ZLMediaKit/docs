// Every page must exist in both English and Chinese.
// Pass a git ref to also warn about pages changed in only one language since then.
import { execFileSync } from "node:child_process";
import { globSync } from "node:fs";

const root = "src/content/docs/";
const pagePattern = /\.mdx?$/;

// English pages sit at the top level, Chinese ones under zh/.
function group(files) {
  const pages = { en: new Set(), zh: new Set() };
  for (const file of files.filter((name) => pagePattern.test(name))) {
    const path = file.replaceAll("\\", "/").replace(pagePattern, "");
    if (path.startsWith("zh/")) pages.zh.add(path.slice(3));
    else pages.en.add(path);
  }
  return pages;
}

const only = (a, b) => [...a].filter((page) => !b.has(page)).sort();

const pages = group(globSync("**/*.{md,mdx}", { cwd: root }));
const missing = [
  ...only(pages.en, pages.zh).map((page) => `zh/${page}`),
  ...only(pages.zh, pages.en),
];
for (const page of missing) {
  console.log(`::error::Missing translation: ${root}${page}.md`);
}

const base = process.argv[2];
if (base) {
  const diff = ["-c", "core.quotePath=false", "diff", "--name-only"];
  const changed = group(
    execFileSync("git", [...diff, `--relative=${root}`, base, "HEAD"], {
      encoding: "utf8",
    }).split("\n"),
  );
  for (const page of [
    ...only(changed.en, changed.zh).map((page) => `zh/${page}`),
    ...only(changed.zh, changed.en),
  ]) {
    if (missing.includes(page)) continue;
    console.log(
      `::warning::Only one language changed, check whether this page needs the same update: ${root}${page}.md`,
    );
  }
}

console.log(
  `${pages.en.size} English and ${pages.zh.size} Chinese pages, ${missing.length} missing`,
);
process.exitCode = missing.length ? 1 : 0;
