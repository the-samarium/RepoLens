import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';

export function Landing() {
  const [repoUrl, setRepoUrl] = useState('');
  const { isAuthenticated, signIn, signOut } = useAuth();
  const navigate = useNavigate();

  const handleAnalyze = () => {
    sessionStorage.setItem('pendingRepoUrl', repoUrl);
    if (!isAuthenticated) {
      signIn();
      setTimeout(() => navigate('/processing'), 400);
    } else {
      navigate('/processing');
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-10 max-w-3xl mx-auto">
      <pre className="text-muted-foreground text-sm whitespace-pre-wrap mb-8">
        {`repolens — repo analyzer
`}
      </pre>

      <div className="space-y-4 border border-border p-4 bg-black/40">
        <div>
          <span className="text-primary">$</span>{' '}
          <span className="text-muted-foreground">target</span>
        </div>
        <input
          type="text"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          placeholder="https://github.com/owner/repo"
          className="w-full bg-input-background border border-border px-3 py-2 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-ring font-mono text-sm"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && repoUrl.trim()) handleAnalyze();
          }}
        />
        <div className="flex flex-wrap gap-2 items-center pt-2">
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={!repoUrl.trim()}
            className="border border-primary bg-primary/10 text-primary px-3 py-1.5 text-sm uppercase tracking-wide disabled:opacity-40 disabled:cursor-not-allowed hover:bg-primary/20"
          >
            run_analyse
          </button>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={signOut}
              className="text-muted-foreground text-sm underline-offset-2 hover:underline"
            >
              sign_out
            </button>
          ) : (
            <button
              type="button"
              onClick={signIn}
              className="text-muted-foreground text-sm underline-offset-2 hover:underline"
            >
              sign_in
            </button>
          )}
        </div>
      </div>

      <p className="text-muted-foreground text-xs mt-8 font-mono">
        static graph + capped llm · results open in terminal view
      </p>
    </div>
  );
}
