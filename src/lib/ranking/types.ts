import type { GitHubLookup } from '../github/facts';

export interface Resume {
  id: string;
  fileName: string;
  rawText: string;
}

// A strength the model claims, with the words of the CV it rests on. `found` says whether the CV holds those words.
export interface Evidence {
  claim: string;
  quote: string;
  found: boolean;
}

export interface Candidate {
  id: string;
  name: string;
  email?: string;
  rank: number;
  atsScore: number;
  yearsOfExperience: number;
  pros: string[];
  cons: string[];
  topSkills: string[];
  summary: string;
  interviewQuestions?: string[];
  socialLinks?: {
    github?: string;
    linkedin?: string;
    portfolio?: string;
    kaggle?: string;
  };
  // What GitHub says about the account the CV links. Absent when it links none.
  gitHub?: GitHubLookup;
  // Set by a ranking the recruiter's own AI made (rankWithOwnAi.ts).
  evidence?: Evidence[];
}
