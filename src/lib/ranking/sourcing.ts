// What a ranking shows besides the model's judgement: how to reach a candidate, and what GitHub says about the account
// the CV links. Both come from the text of the CV and from GitHub, so no ranking shows an address or an account a
// model made up.

import type { GitHubLookup } from '../github/facts';
import type { LookUp } from '../github/cachedLookUp';
import { contactDetailsOf } from './contactDetails';
import type { Candidate, Resume } from './types';

export type Sourcing = Pick<Candidate, 'email' | 'socialLinks' | 'gitHub'>;

export function sourcingOf(text: string, lookups: ReadonlyMap<string, GitHubLookup>): Sourcing {
  const { email, gitHubUsername, github, linkedin, portfolio, kaggle } = contactDetailsOf(text);
  return {
    email,
    socialLinks: { github, linkedin, portfolio, kaggle },
    ...(gitHubUsername
      ? {
        gitHub: lookups.get(gitHubUsername.toLowerCase())
          ?? { status: 'unavailable', username: gitHubUsername, reason: 'The lookup did not run' },
      }
      : {}),
  };
}

/** The sourcing of every CV by its id, with each linked account looked up once. */
export async function sourcingById(resumes: Pick<Resume, 'id' | 'rawText'>[], lookUp: LookUp): Promise<Map<string, Sourcing>> {
  const usernames = new Set(resumes.flatMap(({ rawText }) => (
    contactDetailsOf(rawText).gitHubUsername?.toLowerCase() ?? []
  )));
  const lookups = new Map(await Promise.all(
    [...usernames].map(async (username) => [username, await lookUp(username)] as const),
  ));
  return new Map(resumes.map(({ id, rawText }) => [id, sourcingOf(rawText, lookups)]));
}
