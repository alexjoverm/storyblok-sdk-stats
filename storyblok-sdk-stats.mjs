import npm from "npm-stats-api";

const sdks = [
  "@storyblok/js",
  "@storyblok/astro",
  "@storyblok/vue",
  "@storyblok/vue-2",
  "storyblok-js-client",
  "@storyblok/nuxt-2",
  "@storyblok/svelte",
  "@storyblok/nuxt",
  "@storyblok/react",
  "gatsby-source-storyblok",
];

const createDateString = (offset, initDate) => {
  const date = new Date(initDate);
  date.setDate(initDate.getDate() - offset);
  return date.toLocaleDateString("en-CA");
};

const createPeriod = (offset, initDate) => ({
  d0: createDateString(0, initDate),
  d1: createDateString(offset, initDate),
});

const calculateDelta = (a, b) => (((b - a) / a) * 100).toFixed(2);

const generateResults = async ({ label1, label2, p1, p2 }) => {
  let result = [];
  console.log(`
  Getting sorted stats...
  Periods:
    ${label1}: ${p1.d1} - ${p1.d0}
    ${label2}: ${p2.d1} - ${p2.d0}
`);

  for (const sdk of sdks) {
    const { body: first } = await npm.stat(sdk, p1.d1, p1.d0);
    const { body: second } = await npm.stat(sdk, p2.d1, p2.d0);
    const growth = calculateDelta(second.downloads, first.downloads);

    result.push({
      SDK: sdk,
      [label1]: first.downloads,
      [label2]: second.downloads,
      "Growth %": growth,
    });
  }

  let resSorted = result.sort((a, b) => b[label1] - a[label1]);

  console.table(resSorted, ["SDK", label1, label2, "Growth %"]);
};

(async () => {
  const now = new Date();

  const periods = [
    {
      label1: "This month",
      label2: "Last month",
      p1: createPeriod(30, now),
      p2: createPeriod(30, new Date(createDateString(30, now))),
    },
    {
      label1: "This semester",
      label2: "Last semester",
      p1: createPeriod(180, now),
      p2: createPeriod(180 * 2, new Date(createDateString(180, now))),
    },
    {
      label1: "This year",
      label2: "Last year",
      p1: createPeriod(365, now),
      p2: createPeriod(365 * 2, new Date(createDateString(365, now))),
    },
  ];

  const specDates = [
    {
      label1: "July 2023",
      label2: "Dec 2022",
      p1: { d0: "2023-08-01", d1: "2023-07-01" },
      p2: { d0: "2023-01-01", d1: "2022-12-01" },
    },
  ];

  console.log(`

-----------------------------
---- Storyblok SDK Stats ----
-----------------------------

`);

  // for (let period of periods) await generateResults(period);
  for (let period of specDates) await generateResults(period);
})();
