const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.error("Missing GITHUB_TOKEN env var. Set it in .env or export it.");
  process.exit(1);
}

// List of repositories in {owner}/{repo} format
const repos = [
  "storyblok/storyblok-js-client",
  "storyblok/storyblok-php-client",
  "storyblok/storyblok-cli",
  "storyblok/storyblok-js",
  "storyblok/storyblok-astro",
  "storyblok/storyblok-vue",
  "storyblok/storyblok-vue-2",
  "storyblok/storyblok-nuxt-2",
  "storyblok/storyblok-svelte",
  "storyblok/storyblok-nuxt",
  "storyblok/storyblok-react",
  "storyblok/richtext",
  "storyblok/gatsby-source-storyblok",
];

// GitHub API endpoint for repositories
const apiUrl = "https://api.github.com/repos/";

// Headers with token for authorization
const headers = {
  Authorization: `token ${token}`,
  "User-Agent": "GitHub-Repo-Issues-PRs-Script",
};

// Function to get open issues and PRs
async function getRepoData(repo) {
  try {
    // Fetch repo data from GitHub API
    const response = await fetch(`${apiUrl}${repo}`, { headers });
    const repoData = await response.json();

    // Fetch PRs separately
    const prsResponse = await fetch(`${apiUrl}${repo}/pulls`, { headers });
    const prsData = await prsResponse.json();

    const openPRs = prsData.length; // Number of open PRs
    const openIssues = repoData.open_issues_count - openPRs; // Open issues excluding PRs

    return {
      repo: `https://github.com/${repo}`,
      issues: openIssues,
      pr: openPRs,
    };
  } catch (error) {
    console.error(`Failed to fetch data for ${repo}:`, error.message);
    return { repo: `https://github.com/${repo}`, issues: 0, pr: 0 };
  }
}

// Main function to fetch data for all repos and calculate total
async function fetchAllData() {
  const promises = repos.map((repo) => getRepoData(repo));
  let results = await Promise.all(promises);

  let totalIssues = 0;
  let totalPR = 0;
  results.forEach(({ issues, pr }) => {
    totalIssues += issues;
    totalPR += pr;
  });

  results = results.sort((a, b) => b.issues + b.pr - (a.issues + a.pr));
  let tableResults = results.map((r) => ({
    Repo: r.repo.split("/").slice(-1).join(""),
    Issues: r.issues,
    PRs: r.pr,
  }));
  tableResults = tableResults.reduce((acc, { Repo, ...x }) => {
    acc[Repo] = x;
    return acc;
  }, {});

  const finalResult = {
    totalIssues,
    totalPR,
    results,
  };

  console.log(`
Total issues: ${totalIssues}
Total PRs: ${totalPR}    

By repo:
`);

  console.table(tableResults, ["Issues", "PRs"]);

  // console.log(JSON.stringify(finalResult, null, 2));
}

// Run the script
fetchAllData();
