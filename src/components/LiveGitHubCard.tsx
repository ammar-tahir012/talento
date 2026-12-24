import { GitBranch } from 'lucide-react';
import type { GitHubLookup } from '@/lib/github/facts';

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="p-2.5 rounded-lg bg-white/3 border border-white/5">
      <div className="text-[9px] font-bold text-white/40 uppercase tracking-widest">{label}</div>
      <div className="text-xs font-semibold text-white/90 mt-0.5">{value}</div>
    </div>
  );
}

/** What GitHub says about the account a CV links, read live. It shows counts and dates, and gives no score. */
export function LiveGitHubCard({ lookup }: { lookup: GitHubLookup }) {
  if (lookup.status !== 'found') {
    return (
      <div className="p-4 rounded-xl border border-dashed border-white/10 text-xs text-white/60">
        {lookup.status === 'not_found'
          ? `GitHub has no account named ${lookup.username}. The link on the CV may be old or mistyped.`
          : `The GitHub account ${lookup.username} was not checked: ${lookup.reason}.`}
      </div>
    );
  }
  return (
    <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
        <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
          <GitBranch size={13} className="text-purple-400" />
          Live from GitHub
        </h4>
        <span className="text-[10px] text-white/50 font-mono">{lookup.username}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Fact label="Member since" value={lookup.memberSince} />
        <Fact label="Last push" value={lookup.lastPush ?? 'None'} />
        <Fact label="Own public repos" value={lookup.ownRepos} />
        <Fact label="Pushed in 12 months" value={`${lookup.reposPushedLastYear} of ${lookup.ownRepos}`} />
      </div>
      {lookup.languages.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {lookup.languages.map(({ name, repos }) => (
            <span key={name} className="text-[10px] px-2 py-0.5 rounded bg-purple-950/30 text-purple-200 border border-purple-500/20 font-mono">
              {name} ({repos})
            </span>
          ))}
        </div>
      )}
      {lookup.recentRepos.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {lookup.recentRepos.map((repo) => (
            <li key={repo.name} className="text-xs text-white/80 p-2.5 rounded-lg bg-white/3 border border-white/5">
              <a href={repo.url} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">{repo.name}</a>
              <span className="text-white/40"> {repo.language ?? 'No main language'}, pushed {repo.pushedAt}</span>
              {repo.description && <p className="text-white/60 mt-0.5">{repo.description}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="text-[10px] text-white/40">Public data of the account the CV links. It does not prove who owns the account.</p>
    </div>
  );
}
