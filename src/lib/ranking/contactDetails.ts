// The contact details of a CV, read from its text by rule, so no model can invent an address or a profile.

import { gitHubUsernameIn } from '../github/username';

export interface ContactDetails {
  email: string;
  gitHubUsername: string | null;
  github: string;
  linkedin: string;
  portfolio: string;
  kaggle: string;
}

const EMAIL = /[a-z\d._%+-]+@(?:[a-z\d-]+\.)+[a-z]{2,}/i;
const LINKEDIN = /(?<![\w.-])(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|pub)\/([\w%-]+)/i;
const KAGGLE = /(?<![\w.-])(?:https?:\/\/)?(?:www\.)?kaggle\.com\/([\w-]+)/i;
// Not after an @, which would read the domain of an email address as a site.
const PORTFOLIO = /(?<![\w.@-])(?:https?:\/\/)?((?:[a-z\d-]+\.)+(?:vercel\.app|netlify\.app|dev|me|io|site|portfolio))(?![\w.-]*@)\b/gi;

export function contactDetailsOf(text: string): ContactDetails {
  const gitHubUsername = gitHubUsernameIn(text);
  const linkedin = LINKEDIN.exec(text);
  const kaggle = KAGGLE.exec(text);
  const portfolio = [...text.matchAll(PORTFOLIO)].find(([, host]) => !host.toLowerCase().endsWith('github.io'));
  return {
    email: EMAIL.exec(text)?.[0] ?? '',
    gitHubUsername,
    github: gitHubUsername ? `https://github.com/${gitHubUsername}` : '',
    linkedin: linkedin ? `https://www.linkedin.com/in/${linkedin[1]}` : '',
    portfolio: portfolio ? `https://${portfolio[1]}` : '',
    kaggle: kaggle ? `https://www.kaggle.com/${kaggle[1]}` : '',
  };
}
