// The ranking on Talento's own Gemini keys: whatever the model returns, contact details come from the CV and GitHub
// data from GitHub.

import { beforeEach, expect, test, vi } from 'vitest';

const generateContent = vi.hoisted(() => vi.fn());
const lookUpGitHub = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', () => ({ GoogleGenAI: class { models = { generateContent }; } }));
vi.mock('@/lib/github/facts', () => ({ lookUpGitHub }));

const ranked = (id: string, rank: number, atsScore: number, more: object = {}) => ({
  id, name: id, rank, atsScore, yearsOfExperience: 3, pros: ['x'], cons: [], topSkills: ['React'], summary: 's',
  interviewQuestions: [], ...more,
});
const resumes = [
  { id: 'hina', fileName: 'h.pdf', rawText: 'Hina Malik hina@mail.example [Embedded Links: https://github.com/octocat]' },
  { id: 'bilal', fileName: 'b.pdf', rawText: 'Bilal Ahmed. Skills: Git, GitHub Actions' },
];

async function rank(candidates: object[]) {
  generateContent.mockResolvedValue({ text: JSON.stringify({ summaryResponse: 'Hina leads.', candidates }) });
  const { POST } = await import('@/app/api/rank-resumes/route');
  const response = await POST(new Request('http://talento.test/api/rank-resumes', {
    method: 'POST', body: JSON.stringify({ jobDescription: 'React developer', resumes }),
  }));
  expect(response.status).toBe(200);
  return (await response.json()).candidates;
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('GEMINI_API_KEY', 'test-key');
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  lookUpGitHub.mockReset().mockImplementation(async (username: string) => ({ status: 'found', username, ownRepos: 6 }));
});

test('reads contact details from the CV and account data from GitHub', async () => {
  const [hina] = await rank([ranked('hina', 1, 90), ranked('bilal', 2, 50)]);
  expect(hina).toMatchObject({
    email: 'hina@mail.example',
    socialLinks: { github: 'https://github.com/octocat' },
    gitHub: { status: 'found', username: 'octocat', ownRepos: 6 },
  });
});

test('gives no account and no address to a CV that has neither, even when the model makes them up', async () => {
  const invented = {
    email: 'bilal.ahmed@gmail.com',
    socialLinks: { github: 'https://github.com/Actions' },
    gitHub: { status: 'found', username: 'Actions' },
  };
  const [, bilal] = await rank([ranked('hina', 1, 90), ranked('bilal', 2, 50, invented)]);
  expect(bilal.email).toBe('');
  expect(bilal.socialLinks).toEqual({ github: '', linkedin: '', portfolio: '', kaggle: '' });
  expect(bilal.gitHub).toBeUndefined();
  expect(lookUpGitHub.mock.calls.map(([username]) => username)).toEqual(['octocat']);
});

test('ranks the CVs when GitHub does not answer, and says so', async () => {
  lookUpGitHub.mockImplementation(async (username: string) => ({ status: 'unavailable', username, reason: 'GitHub could not be reached' }));
  const candidates = await rank([ranked('hina', 1, 90), ranked('bilal', 2, 50)]);
  expect(candidates).toHaveLength(2);
  expect(candidates[0].gitHub).toMatchObject({ status: 'unavailable' });
});
