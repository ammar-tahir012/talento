// GitHub usernames as a CV links them. Only a real github.com or github.io address counts: a CV that lists
// "GitHub Actions" as a skill must never be matched to the account of a stranger called "Actions".

const USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const PROFILE_LINK = /(?<![\w.-])(?:https?:\/\/)?(?:www\.)?github\.com\/([a-z\d-]+)/gi;
const PAGES_LINK = /(?<![\w.-])(?:https?:\/\/)?([a-z\d-]+)\.github\.io\b/gi;

// The first path segments of github.com that are pages of GitHub, not accounts.
const NOT_ACCOUNTS = new Set([
  'about', 'apps', 'collections', 'enterprise', 'explore', 'features', 'login', 'marketplace', 'orgs', 'pricing',
  'search', 'settings', 'signup', 'sponsors', 'topics', 'trending',
]);

export function isGitHubUsername(value: string): boolean {
  return USERNAME.test(value) && !NOT_ACCOUNTS.has(value.toLowerCase());
}

/** The username of the first GitHub link in the text, or null when the text links none. */
export function gitHubUsernameIn(text: string): string | null {
  for (const pattern of [PROFILE_LINK, PAGES_LINK]) {
    for (const match of text.matchAll(pattern)) {
      if (isGitHubUsername(match[1])) {
        return match[1];
      }
    }
  }
  return null;
}
