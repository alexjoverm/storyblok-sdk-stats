import npm from "npm-stats-api";
import { readFileSync, writeFileSync } from "node:fs";

const sdks = [
  "storyblok",
  "storyblok-js-client",
  "@storyblok/js",
  "@storyblok/react",
  "@storyblok/vue",
  "@storyblok/nuxt",
  "@storyblok/svelte",
  "@storyblok/astro",
  "@storyblok/angular",
  "@storyblok/richtext",
  "@storyblok/api-client",
  "@storyblok/management-api-client",
  "@storyblok/live-preview",
];

// ANSI color helpers
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  magenta: "\x1b[35m",
  white: "\x1b[37m",
  gray: "\x1b[90m",
};

const createDateString = (offset, initDate) => {
  const date = new Date(initDate);
  date.setDate(initDate.getDate() - offset);
  return date.toLocaleDateString("fr-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
};

const createPeriod = (offset, initDate) => ({
  d0: createDateString(0, initDate),
  d1: createDateString(offset, initDate),
});

// Simple file-based cache keyed by "pkg:d1:d0"
const CACHE_FILE = new URL(".stats-cache.json", import.meta.url).pathname;

const loadCache = () => {
  try {
    return JSON.parse(readFileSync(CACHE_FILE, "utf-8"));
  } catch {
    return {};
  }
};

const saveCache = (cache) =>
  writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));

const cache = loadCache();
let cacheHits = 0;

const fetchStat = async (pkg, d1, d0) => {
  const key = `${pkg}:${d1}:${d0}`;
  if (cache[key] !== undefined) {
    cacheHits++;
    return cache[key];
  }
  const { body } = await npm.stat(pkg, d1, d0);
  cache[key] = body.downloads;
  return body.downloads;
};

const fmt = (n) => n.toLocaleString("en-US");

const calculateDelta = (a, b) =>
  a === 0 ? "new" : `${(((b - a) / a) * 100).toFixed(2)}%`;

const colorGrowth = (val) => {
  if (val === "new") return `${c.yellow}${val}${c.reset}`;
  const num = parseFloat(val);
  if (num > 0) return `${c.green}${val}${c.reset}`;
  if (num < 0) return `${c.red}${val}${c.reset}`;
  return val;
};

const stripAnsi = (str) => str.replace(/\x1b\[[0-9;]*m/g, "");

const dimColumns = new Set(["Avg/mo (cur)", "Avg/mo (prev)"]);

const printTable = (rows, columns) => {
  const widths = columns.map((col) =>
    Math.max(
      col.length,
      ...rows.map((r) => stripAnsi(String(r[col])).length),
    ),
  );

  const line = (left, mid, right, fill = "─") =>
    `${c.gray}${left}${widths.map((w) => fill.repeat(w + 2)).join(mid)}${right}${c.reset}`;

  const header = columns
    .map((col, i) => ` ${c.bold}${c.cyan}${col.padEnd(widths[i])}${c.reset} `)
    .join(`${c.gray}│${c.reset}`);

  console.log(line("┌", "┬", "┐"));
  console.log(`${c.gray}│${c.reset}${header}${c.gray}│${c.reset}`);
  console.log(line("├", "┼", "┤"));

  for (const row of rows) {
    const cells = columns
      .map((col, i) => {
        const raw = String(row[col]);
        const visible = stripAnsi(raw);
        const pad = widths[i] - visible.length;
        if (col === "SDK")
          return ` ${c.cyan}${raw}${c.reset}${" ".repeat(pad)} `;
        const dim = dimColumns.has(col) ? c.dim : "";
        return ` ${" ".repeat(pad)}${dim}${raw}${c.reset} `;
      })
      .join(`${c.gray}│${c.reset}`);
    console.log(`${c.gray}│${c.reset}${cells}${c.gray}│${c.reset}`);
  }

  console.log(line("└", "┴", "┘"));
};

const generateResults = async ({ label1, label2, days, p1, p2 }) => {
  const months = Math.round(days / 30);
  const showMonthly = months > 1;

  let result = [];
  console.log(`  ${c.dim}Periods:${c.reset}
    ${c.cyan}${label1}:${c.reset} ${p1.d1} ${c.dim}→${c.reset} ${p1.d0}
    ${c.cyan}${label2}:${c.reset} ${p2.d1} ${c.dim}→${c.reset} ${p2.d0}
`);

  for (const sdk of sdks) {
    const firstDl = await fetchStat(sdk, p1.d1, p1.d0);
    const secondDl = await fetchStat(sdk, p2.d1, p2.d0);

    const row = {
      SDK: sdk,
      [label1]: fmt(firstDl),
      [label2]: fmt(secondDl),
      Growth: colorGrowth(calculateDelta(secondDl, firstDl)),
    };

    if (showMonthly) {
      row["Avg/mo (cur)"] = fmt(Math.round(firstDl / months));
      row["Avg/mo (prev)"] = fmt(Math.round(secondDl / months));
    }

    result.push(row);
  }

  result.sort(
    (a, b) =>
      Number(b[label1].replaceAll(",", "")) -
      Number(a[label1].replaceAll(",", "")),
  );

  const columns = showMonthly
    ? ["SDK", label1, "Avg/mo (cur)", label2, "Avg/mo (prev)", "Growth"]
    : ["SDK", label1, label2, "Growth"];

  printTable(result, columns);
  console.log();
};

const makePeriod = (label1, label2, days, now) => ({
  label1,
  label2,
  days,
  p1: createPeriod(days, now),
  p2: createPeriod(days, new Date(createDateString(days, now))),
});

const allPeriods = {
  month: (now) => makePeriod("This month", "Last month", 30, now),
  semester: (now) => makePeriod("This semester", "Last semester", 180, now),
  year: (now) => makePeriod("This year", "Last year", 365, now),
};

const arg = process.argv[2];

if (arg === "--help" || arg === "-h") {
  console.log(`Usage: node storyblok-sdk-stats.mjs [period]

Periods:
  month      Last 30 days vs previous 30 days (default)
  semester   Last 180 days vs previous 180 days
  year       Last 365 days vs previous 365 days
  all        Run all periods`);
  process.exit(0);
}

const selected = arg || "month";
const keys = selected === "all" ? Object.keys(allPeriods) : [selected];

if (keys.some((k) => !allPeriods[k])) {
  console.error(`Unknown period: "${selected}". Use --help for options.`);
  process.exit(1);
}

(async () => {
  const now = new Date();
  const periods = keys.map((k) => allPeriods[k](now));

  console.log(`
${c.bold}${c.cyan}-----------------------------
---- Storyblok SDK Stats ----
-----------------------------${c.reset}
`);
  try {
    for (const period of periods) await generateResults(period);
    saveCache(cache);
    if (cacheHits > 0) {
      console.log(`${c.dim}(${cacheHits} results served from cache — delete .stats-cache.json to refresh)${c.reset}`);
    }
  } catch (e) {
    saveCache(cache);
    console.error(e);
  }
})();
