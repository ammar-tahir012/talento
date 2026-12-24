// What GitHub's public API says about an account. Nothing here is estimated: a lookup that fails says so, and is
// never reported as an account with no activity.

export interface GitHubRepo {
  name: string;
  url: string;
  description: string;
  language: string | null;
  stars: number;
  pushedAt: string;
}

export interface GitHubFacts {
  status: 'found';
  username: string;
  url: string;
  memberSince: string;
  publicRepos: number;
  // The counts below read the account's own repositories, without forks, among the 100 pushed most recently.
  ownRepos: number;
  forkedRepos: number;
  stars: number;
  languages: { name: string; repos: number }[];
  reposPushedLastYear: number;
  lastPush: string | null;
  recentRepos: GitHubRepo[];
}

export type GitHubLookup =
  | GitHubFacts
  | { status: 'not_found'; username: string }
  | { status: 'unavailable'; username: string; reason: string };

interface ApiUser {
  login: string;
  html_url: string;
  created_at: string;
  public_repos: number;
}

interface ApiRepo {
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  pushed_at: string | null;
  fork: boolean;
}

const API = 'https://api.github.com';
const TIMEOUT_MS = 8_000;
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const MAX_DESCRIPTION = 160;

export function factsOf(user: ApiUser, repos: ApiRepo[], now: Date): GitHubFacts {
  const own = repos.filter((repo) => !repo.fork);
  const pushed = own
    .filter((repo): repo is ApiRepo & { pushed_at: string } => repo.pushed_at !== null)
    .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at));
  const languages = new Map<string, number>();
  for (const { language } of own) {
    if (language) {
      languages.set(language, (languages.get(language) ?? 0) + 1);
    }
  }
  return {
    status: 'found',
    username: user.login,
    url: user.html_url,
    memberSince: user.created_at.slice(0, 10),
    publicRepos: user.public_repos,
    ownRepos: own.length,
    forkedRepos: repos.length - own.length,
    stars: own.reduce((total, repo) => total + repo.stargazers_count, 0),
    languages: [...languages]
      .map(([name, count]) => ({ name, repos: count }))
      .sort((a, b) => b.repos - a.repos || a.name.localeCompare(b.name))
      .slice(0, 6),
    reposPushedLastYear: pushed.filter((repo) => now.getTime() - Date.parse(repo.pushed_at) <= YEAR_MS).length,
    lastPush: pushed[0]?.pushed_at.slice(0, 10) ?? null,
    recentRepos: pushed.slice(0, 5).map((repo) => ({
      name: repo.name,
      url: repo.html_url,
      description: (repo.description ?? '').slice(0, MAX_DESCRIPTION),
      language: repo.language,
      stars: repo.stargazers_count,
      pushedAt: repo.pushed_at.slice(0, 10),
    })),
  };
}

export interface GitHubClientOptions {
  fetch?: typeof fetch;
  // A token raises GitHub's limit from 60 to 5,000 requests an hour. It needs no scope.
  token?: string;
  now?: () => Date;
}

export async function lookUpGitHub(username: string, options: GitHubClientOptions = {}): Promise<GitHubLookup> {
  const { fetch: request = fetch, token, now = () => new Date() } = options;
  const get = (path: string) => request(`${API}${path}`, {
    headers: {
      accept: 'application/vnd.github+json',
      'user-agent': 'talento-ats',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const account = `/users/${encodeURIComponent(username)}`;
  try {
    const [user, repos] = await Promise.all([get(account), get(`${account}/repos?per_page=100&sort=pushed`)]);
    if (user.status === 404) {
      return { status: 'not_found', username };
    }
    for (const response of [user, repos]) {
      if (!response.ok) {
        const limited = response.status === 429
          || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0');
        return {
          status: 'unavailable',
          username,
          reason: limited ? 'GitHub rate limit reached, try again later' : `GitHub answered ${response.status}`,
        };
      }
    }
    return factsOf(await user.json() as ApiUser, await repos.json() as ApiRepo[], now());
  } catch {
    return { status: 'unavailable', username, reason: 'GitHub could not be reached' };
  }
}
