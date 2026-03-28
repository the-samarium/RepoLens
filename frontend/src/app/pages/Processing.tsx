import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useAnalysis } from '../context/AnalysisContext';

const STEP_MS = 6500;
const TICK_MS = 120;

export function Processing() {
  const [progress, setProgress] = useState(0);
  const navigate = useNavigate();
  const { setAnalysisData, setError, setAnalysisDuration } = useAnalysis();
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const repoUrl = sessionStorage.getItem('pendingRepoUrl');
    let isFetchComplete = false;
    let isAnimationFinished = false;
    let hasRequestError = false;
    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
    const startTime = Date.now();

    // Live elapsed-seconds ticker
    const ticker = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    function checkCompletion() {
      if (!isAnimationFinished || !isFetchComplete) return;
      if (hasRequestError) {
        sessionStorage.removeItem('pendingRepoUrl');
        navigate('/');
        return;
      }
      setProgress(100);
      setTimeout(() => navigate('/results'), 200);
    }

    if (!repoUrl) {
      setError('No repository URL provided.');
      navigate('/');
      return;
    }

    fetch(`${API_BASE_URL}/analyse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ github_url: repoUrl }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('analyse failed (server)');
        return res.json();
      })
      .then((data) => {
        setAnalysisData(data);
        setAnalysisDuration(Date.now() - startTime);
        clearInterval(ticker);
        isFetchComplete = true;
        checkCompletion();
      })
      .catch((err) => {
        hasRequestError = true;
        setError(err.message || 'request failed');
        clearInterval(ticker);
        isFetchComplete = true;
        isAnimationFinished = true;
        checkCompletion();
      });

    let elapsed = 0;
    const interval = setInterval(() => {
      if (hasRequestError) {
        clearInterval(interval);
        return;
      }
      elapsed += TICK_MS;
      let pct = (elapsed / STEP_MS) * 100;
      if (pct >= 100 && !isFetchComplete) pct = 99;
      if (pct >= 100 && isFetchComplete) pct = 100;
      setProgress(pct);

      if (elapsed >= STEP_MS) {
        isAnimationFinished = true;
        clearInterval(interval);
        checkCompletion();
      }
    }, TICK_MS);

    return () => { clearInterval(interval); clearInterval(ticker); };
  }, [navigate, setAnalysisData, setError, setAnalysisDuration]);

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-10 max-w-2xl mx-auto font-mono text-sm">
      <pre className="text-muted-foreground mb-4">status: analysing…</pre>
      <div className="border border-border p-4 space-y-3">
        <div className="flex justify-between text-muted-foreground text-xs">
          <span>fetch → graph → entry → summary</span>
          <span className="text-primary tabular-nums">{elapsedSec}s</span>
        </div>
        <div className="h-1 w-full bg-muted overflow-hidden">
          <div
            className="h-full bg-primary transition-[width] duration-150 ease-linear"
            style={{ width: `${Math.min(100, progress)}%` }}
          />
        </div>
        <div className="text-primary">{Math.round(progress)}%</div>
      </div>
    </div>
  );
}
