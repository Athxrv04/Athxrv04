import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_DIR = path.join(ROOT, 'profile', 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    followers {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            contributionCount
            contributionLevel
            date
          }
        }
      }
    }
  }
}
`;

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4
};

function computeStreaks(weeks) {
  const days = weeks
    .flatMap((w) => w.contributionDays)
    .sort((a, b) => a.date.localeCompare(b.date));

  let longest = { count: 0, start: null, end: null };
  let run = { count: 0, start: null, end: null };

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (run.count === 0) run.start = day.date;
      run.count += 1;
      run.end = day.date;
      if (run.count > longest.count) {
        longest = { ...run };
      }
    } else {
      run = { count: 0, start: null, end: null };
    }
  }

  let current = { count: 0, start: null, end: null };
  if (days.length > 0) {
    let idx = days.length - 1;
    // Allow today to have 0 contributions if yesterday had contributions
    if (days[idx].contributionCount === 0 && idx > 0 && days[idx - 1].contributionCount > 0) {
      idx -= 1;
    }
    while (idx >= 0 && days[idx].contributionCount > 0) {
      if (current.count === 0) current.end = days[idx].date;
      current.start = days[idx].date;
      current.count += 1;
      idx -= 1;
    }
  }

  return { current, longest };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set; skipping GitHub API fetch.');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const username = config.username;
  if (!username) {
    throw new Error('Missing "username" in profile/config.json');
  }

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: username }
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub GraphQL API failed (${response.status}): ${text}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found`);
  }

  const repos = user.repositories.nodes || [];
  const stars = repos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

  const langTotals = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = langTotals.get(name) || { name, color: edge.node.color || '#888888', size: 0 };
      prev.size += edge.size || 0;
      langTotals.set(name, prev);
    }
  }

  const totalLangBytes = Array.from(langTotals.values()).reduce((s, l) => s + l.size, 0);
  const languages = Array.from(langTotals.values())
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      name: l.name,
      color: l.color,
      size: l.size,
      percentage: totalLangBytes > 0 ? (l.size / totalLangBytes) * 100 : 0
    }));

  const cc = user.contributionsCollection;
  const calendarWeeks = (cc.contributionCalendar?.weeks || []).map((w) => ({
    days: w.contributionDays.map((d) => ({
      date: d.date,
      count: d.contributionCount,
      level: LEVEL_MAP[d.contributionLevel] ?? 0
    }))
  }));

  const streaks = computeStreaks(cc.contributionCalendar?.weeks || []);

  const output = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits: (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0),
      prs: user.pullRequests?.totalCount ?? cc.totalPullRequestContributions ?? 0,
      issues: user.issues?.totalCount ?? cc.totalIssueContributions ?? 0,
      stars,
      repos: user.repositories?.totalCount ?? repos.length,
      followers: user.followers?.totalCount ?? 0
    },
    languages,
    calendar: {
      totalContributions: cc.contributionCalendar?.totalContributions ?? 0,
      weeks: calendarWeeks,
      streaks
    }
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for ${user.login} to ${path.relative(ROOT, OUTPUT_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
