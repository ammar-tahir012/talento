import { describe, expect, test } from 'vitest';
import { gitHubUsernameIn } from '@/lib/github/username';
import { contactDetailsOf } from '@/lib/ranking/contactDetails';

describe('GitHub usernames', () => {
  test.each([
    ['https://github.com/octo-cat', 'octo-cat'],
    ['www.github.com/Octocat/some-repo', 'Octocat'],
    ['Portfolio: octocat.github.io', 'octocat'],
    ['[Embedded Links: https://www.linkedin.com/in/x https://github.com/octocat]', 'octocat'],
  ])('reads the link in %s', (text, username) => {
    expect(gitHubUsernameIn(text)).toBe(username);
  });

  test.each([
    'Skills: Git, GitHub Actions, Docker',
    'GitHub: see my portfolio',
    'https://github.com/features/copilot',
    'https://notgithub.com/octocat',
    'https://github.com/-bad',
  ])('finds no account in %s', (text) => {
    expect(gitHubUsernameIn(text)).toBeNull();
  });

  test('skips a page of GitHub and reads the account after it', () => {
    expect(gitHubUsernameIn('github.com/topics/react and github.com/octocat')).toBe('octocat');
  });
});

describe('contact details', () => {
  test('reads each address once, in one form', () => {
    expect(contactDetailsOf('Sara Khan sara.khan@mail.example.com linkedin.com/in/sara-khan sara.dev github.com/sarak kaggle.com/sarak'))
      .toEqual({
        email: 'sara.khan@mail.example.com',
        gitHubUsername: 'sarak',
        github: 'https://github.com/sarak',
        linkedin: 'https://www.linkedin.com/in/sara-khan',
        portfolio: 'https://sara.dev',
        kaggle: 'https://www.kaggle.com/sarak',
      });
  });

  test('leaves empty what the CV does not give', () => {
    expect(contactDetailsOf('Ali Raza, Lahore')).toEqual({
      email: '', gitHubUsername: null, github: '', linkedin: '', portfolio: '', kaggle: '',
    });
  });

  test('does not read the domain of an email address, or a github.io page, as a portfolio', () => {
    expect(contactDetailsOf('me@studio.dev octocat.github.io').portfolio).toBe('');
    expect(contactDetailsOf('first.last@studio.dev').portfolio).toBe('');
  });
});
