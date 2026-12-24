// The tool through which the model hands its ranking to the page. A tool call works as a structured answer on every
// provider a recruiter may connect, and a ranking that breaks a rule goes back to the model with the reason.

import { toolError } from '@tensorpass/aiconnect';
import type { ToolDefinition, ToolSource } from '@tensorpass/aiconnect';
import { z } from 'zod';
import { quoteIsIn } from './evidence';
import type { Resume } from './types';

export const SUBMIT_TOOL = 'submit_ranking';

const text = (max: number, description: string) => z.string().trim().min(1).max(max).describe(description);

const rankedResume = z.object({
  id: text(64, 'The id of the CV, copied exactly'),
  name: text(120, "The candidate's full name as the CV writes it"),
  score: z.int().min(0).max(100).describe('How much of the job description the CV gives evidence for'),
  yearsOfExperience: z.int().min(0).max(60)
    .describe('Whole years of professional work, counted from the dates of the roles, with overlaps counted once'),
  summary: text(500, 'One or two sentences on how the candidate fits this job'),
  strengths: z.array(z.object({
    claim: text(300, 'A strength that matters for this job'),
    quote: text(300, 'The words of the CV that show it, copied exactly, 3 to 25 words'),
  })).min(1).max(4),
  gaps: z.array(text(300, 'A requirement the CV gives no evidence for')).max(4),
  topSkills: z.array(text(60, 'A skill')).min(1).max(6),
  interviewQuestions: z.array(text(400, 'A question about this candidate\'s own work or gaps')).length(5),
});

const ranking = z.object({ candidates: z.array(rankedResume).min(1) });

export type RankedResume = z.infer<typeof rankedResume>;

function submitDefinition(): ToolDefinition {
  const inputSchema: Record<string, unknown> = z.toJSONSchema(ranking, { target: 'draft-7' });
  delete inputSchema.$schema;
  return {
    name: SUBMIT_TOOL,
    title: 'Saving the ranking',
    description: 'Saves the ranking of every CV of this conversation, in one call. Talento orders the candidates by '
      + 'score. When the result is an error, correct what it names and send the whole ranking again.',
    inputSchema,
  };
}

function problemOf(candidates: RankedResume[], resumes: Resume[]): string | null {
  const sent = candidates.map(({ id }) => id);
  const known = new Set(resumes.map(({ id }) => id));
  const unknown = sent.filter((id) => !known.has(id));
  const missing = [...known].filter((id) => !sent.includes(id));
  const repeated = sent.filter((id, index) => sent.indexOf(id) !== index);
  const parts = [
    unknown.length ? `no CV has the id ${unknown.join(', ')}` : '',
    missing.length ? `the ranking leaves out ${missing.join(', ')}` : '',
    repeated.length ? `the ranking repeats ${repeated.join(', ')}` : '',
  ].filter(Boolean);
  return parts.length ? parts.join('; ') : null;
}

function missingQuotes(candidates: RankedResume[], resumes: Resume[]): string[] {
  const texts = new Map(resumes.map(({ id, rawText }) => [id, rawText]));
  return candidates.flatMap(({ id, strengths }) => strengths
    .filter(({ quote }) => !quoteIsIn(texts.get(id) ?? '', quote))
    .map(({ quote }) => `${id}: "${quote}"`));
}

export interface RankingTools extends ToolSource {
  // The last ranking the page accepted.
  readonly accepted: RankedResume[] | null;
}

export function createRankingTools(resumes: Resume[]): RankingTools {
  let accepted: RankedResume[] | null = null;
  let askedForQuotes = false;
  return {
    get accepted() {
      return accepted;
    },
    async listTools() {
      return [submitDefinition()];
    },
    async callTool(name, args) {
      if (name !== SUBMIT_TOOL) {
        return toolError(`unknown tool ${name}`);
      }
      const read = ranking.safeParse(args);
      if (!read.success) {
        return toolError(z.prettifyError(read.error).slice(0, 1500));
      }
      const { candidates } = read.data;
      const problem = problemOf(candidates, resumes);
      if (problem) {
        return toolError(problem);
      }
      // The model gets one chance to correct its quotes. After it, the page shows the strengths whose words the CV
      // does not hold as unconfirmed.
      const missing = missingQuotes(candidates, resumes);
      if (missing.length && !askedForQuotes) {
        askedForQuotes = true;
        return toolError('these quotes are not in the CV. Copy words of the CV exactly or drop the strength: '
          + missing.join('; ').slice(0, 1500));
      }
      accepted = candidates;
      return 'Saved. Now write the spoken summary.';
    },
  };
}
