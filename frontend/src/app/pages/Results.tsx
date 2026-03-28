import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAnalysis } from '../context/AnalysisContext';
import { formatFolderStructureTree } from '../lib/folderTree';
import { DependencyGraph } from '../components/DependencyGraph';

const TABS = [
  { id: 'b3', label: 'summary',  accent: 'cyan'   },
  { id: 'm1', label: 'tree',     accent: 'amber'  },
  { id: 'm2', label: 'entry',    accent: 'violet' },
  { id: 'm3', label: 'graph',    accent: 'green'  },
  { id: 'b1', label: 'hubs',     accent: 'rose'   },
  { id: 'b2', label: 'flow',     accent: 'sky'    },
] as const;

type Accent = typeof TABS[number]['accent'];

/** Returns inline-style objects so we stay CSS-variable-safe with Tailwind */
function accentStyles(accent: Accent) {
  const map: Record<Accent, { border: string; label: string; bg: string; tag: string }> = {
    cyan:   { border: '#164e63', label: '#22d3ee', bg: '#164e6318', tag: '#67e8f9' },
    amber:  { border: '#78350f', label: '#fbbf24', bg: '#78350f18', tag: '#fcd34d' },
    violet: { border: '#3b0764', label: '#a78bfa', bg: '#3b076418', tag: '#c4b5fd' },
    green:  { border: '#14532d', label: '#22c55e', bg: '#14532d18', tag: '#86efac' },
    rose:   { border: '#881337', label: '#fb7185', bg: '#88133718', tag: '#fda4af' },
    sky:    { border: '#0c4a6e', label: '#38bdf8', bg: '#0c4a6e18', tag: '#7dd3fc' },
  };
  return map[accent];
}

export function Results() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<string>('b3');
  const { analysisData, analysisDuration } = useAnalysis();

  /** Format ms -> "3.2s" or "45s" */
  const formatDuration = (ms: number): string => {
    if (ms < 10_000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.round(ms / 1000)}s`;
  };

  useEffect(() => {
    if (!analysisData) navigate('/');
  }, [analysisData, navigate]);

  if (!analysisData) return null;

  const { repository, b3, m1, m2, m3, pdf_base64 } = analysisData;
  const repoName = repository.url.split('/').pop() || 'repo';
  const treeText = formatFolderStructureTree(m1.folder_tree);

  const downloadPdf = () => {
    if (!pdf_base64) return;
    const link = document.createElement('a');
    link.href = `data:application/pdf;base64,${pdf_base64}`;
    link.download = `${repoName}_analysis.pdf`;
    link.click();
  };

  const activeAccent = TABS.find(t => t.id === activeTab)?.accent ?? 'green';
  const ac = accentStyles(activeAccent);

  return (
    <div className="min-h-screen bg-background text-foreground font-mono text-sm">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="border-b border-border px-4 py-3 flex flex-wrap gap-3 items-center justify-between bg-black/60">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-muted-foreground hover:text-primary shrink-0 transition-colors"
          >
            ←
          </button>
          <span className="truncate text-muted-foreground text-xs" title={repository.url}>
            {repository.url}
          </span>
        </div>
        <div className="flex gap-3 items-center text-xs">
          {/* badges */}
          <span className="px-2 py-0.5 rounded-sm" style={{ background: '#14532d33', color: '#86efac', border: '1px solid #14532d' }}>
            {repository.language}
          </span>
          <span className="text-muted-foreground">{repository.total_files} files</span>
          {analysisDuration != null && (
            <span
              className="px-2 py-0.5 tabular-nums"
              style={{ background: '#1e3a5f33', color: '#60a5fa', border: '1px solid #1e3a5f' }}
              title="Wall-clock time for the full analysis"
            >
              ⏱ {formatDuration(analysisDuration)}
            </span>
          )}
          {pdf_base64 && (
            <button
              type="button"
              onClick={downloadPdf}
              className="px-2 py-0.5 uppercase tracking-wide transition-colors"
              style={{ background: '#14532d22', color: '#22c55e', border: '1px solid #14532d' }}
            >
              ↓ pdf
            </button>
          )}
        </div>
      </header>

      {/* ── Tab bar ────────────────────────────────────────────────────────── */}
      <nav className="flex flex-wrap gap-1 px-3 py-2 border-b border-border bg-black/40">
        {TABS.map((t) => {
          const a = accentStyles(t.accent);
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className="px-3 py-1 uppercase text-xs tracking-widest transition-all"
              style={isActive
                ? { borderBottom: `2px solid ${a.label}`, color: a.label, background: a.bg }
                : { borderBottom: '2px solid transparent', color: '#4b5563' }
              }
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* ── Panel strip ────────────────────────────────────────────────────── */}
      <div className="h-0.5 transition-all duration-300" style={{ background: ac.label, opacity: 0.4 }} />

      {/* ── Content ────────────────────────────────────────────────────────── */}
      <main className="p-4 max-w-5xl mx-auto space-y-4 mt-2">

        {/* B3 — summary (cyan) */}
        {activeTab === 'b3' && (
          <section className="p-5 space-y-4" style={{ border: `1px solid ${ac.border}`, background: ac.bg }}>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-widest font-bold" style={{ color: ac.label }}>
                ◆ executive summary
              </span>
              <span className="text-xs px-1.5 py-0.5" style={{ color: ac.tag, background: '#164e6322', border: `1px solid ${ac.border}` }}>
                b3
              </span>
            </div>

            <p className="text-foreground/90 whitespace-pre-wrap leading-7 text-sm">
              {b3.summary}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t" style={{ borderColor: ac.border }}>
              {[
                { key: 'lang',         val: repository.language },
                { key: 'architecture', val: m1.architecture_hint },
                { key: 'entry',        val: m2.entry_file ?? '—' },
              ].map(({ key, val }) => (
                <div key={key} className="flex flex-col gap-0.5">
                  <span className="text-xs uppercase tracking-wider" style={{ color: ac.label }}>{key}</span>
                  <code className="text-xs text-foreground/80">{val}</code>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* M1 — folder tree (amber) */}
        {activeTab === 'm1' && (
          <div className="space-y-4">
            <section className="p-5 space-y-3" style={{ border: `1px solid ${ac.border}`, background: ac.bg }}>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-widest font-bold" style={{ color: ac.label }}>
                  ◆ folder structure
                </span>
                <span className="text-xs px-1.5 py-0.5" style={{ color: ac.tag, background: '#78350f22', border: `1px solid ${ac.border}` }}>
                  {m1.total_folders} dirs
                </span>
              </div>
              <pre className="text-xs leading-relaxed overflow-x-auto p-3 rounded-sm"
                style={{ background: '#0a0a0a', color: ac.tag, border: `1px solid ${ac.border}` }}>
                {treeText}
              </pre>
            </section>

            {/* Unknown folders */}
            {m1.unknown_folders && m1.unknown_folders.length > 0 && (() => {
              const oa = accentStyles('rose');
              return (
                <section className="p-5 space-y-3" style={{ border: `1px solid ${oa.border}`, background: oa.bg }}>
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase tracking-widest font-bold" style={{ color: oa.label }}>
                      ◆ unknown folders
                    </span>
                    <span className="text-xs px-1.5 py-0.5" style={{ color: oa.tag, background: '#88133722', border: `1px solid ${oa.border}` }}>
                      {m1.unknown_folders.length} unrecognised
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {m1.unknown_folders.map((f: string) => (
                      <code key={f} className="text-xs px-2 py-0.5 rounded-sm"
                        style={{ background: '#88133722', color: oa.tag, border: `1px solid ${oa.border}` }}>
                        {f}/
                      </code>
                    ))}
                  </div>

                  {m1.unknown_explanation && (
                    <div className="pt-3" style={{ borderTop: `1px solid ${oa.border}` }}>
                      <p className="text-xs uppercase tracking-wider mb-2" style={{ color: oa.label }}>llm analysis</p>
                      <pre className="text-xs whitespace-pre-wrap leading-6" style={{ color: '#d1d5db' }}>
                        {m1.unknown_explanation}
                      </pre>
                    </div>
                  )}
                </section>
              );
            })()}
          </div>
        )}

        {/* M2 — entry point (violet) */}
        {activeTab === 'm2' && (
          <section className="p-5 space-y-4" style={{ border: `1px solid ${ac.border}`, background: ac.bg }}>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-widest font-bold" style={{ color: ac.label }}>
                ◆ entry point
              </span>
              <span className="text-xs px-1.5 py-0.5" style={{ color: ac.tag, background: '#3b076422', border: `1px solid ${ac.border}` }}>
                m2
              </span>
            </div>

            {/* File + confidence */}
            <div className="flex flex-wrap gap-4 items-start">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs uppercase tracking-wider" style={{ color: ac.label }}>file</span>
                <code className="text-sm" style={{ color: ac.tag }}>{m2.entry_file ?? '—'}</code>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs uppercase tracking-wider" style={{ color: ac.label }}>confidence</span>
                <code className="text-sm text-foreground/80">{m2.confidence}</code>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs uppercase tracking-wider" style={{ color: ac.label }}>direct deps</span>
                <code className="text-sm text-foreground/80">{m2.first_level_deps?.length ?? 0}</code>
              </div>
            </div>

            {/* Dependency list */}
            {m2.first_level_deps?.length > 0 && (
              <div className="pt-3" style={{ borderTop: `1px solid ${ac.border}` }}>
                <p className="text-xs uppercase tracking-wider mb-2" style={{ color: ac.label }}>imports</p>
                <ul className="space-y-1">
                  {m2.first_level_deps.map((d: string) => (
                    <li key={d} className="flex items-center gap-2 text-xs">
                      <span style={{ color: ac.label }}>›</span>
                      <code style={{ color: ac.tag }}>{d}</code>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* M3 — graph (green) */}
        {activeTab === 'm3' && (
          <section className="overflow-hidden" style={{ border: `1px solid ${ac.border}` }}>
            <div className="flex items-center gap-2 p-4 pb-2" style={{ background: ac.bg }}>
              <span className="text-xs uppercase tracking-widest font-bold" style={{ color: ac.label }}>
                ◆ dependency graph
              </span>
              <span className="text-xs px-1.5 py-0.5" style={{ color: ac.tag, background: '#14532d22', border: `1px solid ${ac.border}` }}>
                {m3.graph_stats?.total_files ?? '?'} nodes
              </span>
            </div>
            {m3.react_flow_data ? (
              <DependencyGraph reactFlowData={m3.react_flow_data} />
            ) : (
              <div className="p-8 text-muted-foreground text-xs">no graph data</div>
            )}
          </section>
        )}

        {/* B1 — hubs (rose) */}
        {activeTab === 'b1' && (
          <section className="p-5 space-y-4" style={{ border: `1px solid ${ac.border}`, background: ac.bg }}>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-widest font-bold" style={{ color: ac.label }}>
                ◆ high-import files
              </span>
              <span className="text-xs px-1.5 py-0.5" style={{ color: ac.tag, background: '#88133722', border: `1px solid ${ac.border}` }}>
                b1
              </span>
            </div>

            {m3.graph_stats?.critical_files?.length > 0 ? (
              <ul className="space-y-2">
                {m3.graph_stats.critical_files.map(
                  (row: string | [string, number], i: number) => {
                    const path = Array.isArray(row) ? row[0] : row;
                    const deg  = Array.isArray(row) ? row[1] : undefined;
                    const width = deg ? Math.min(100, (deg / 10) * 100) : 0;
                    return (
                      <li key={i} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <code style={{ color: ac.tag }}>{path}</code>
                          {deg != null && (
                            <span style={{ color: ac.label }}>
                              ← {deg} import{deg !== 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        {/* tiny heat bar */}
                        <div className="h-0.5 rounded-full" style={{ background: '#1a1a1a' }}>
                          <div className="h-0.5 rounded-full transition-all" style={{ width: `${width}%`, background: ac.label }} />
                        </div>
                      </li>
                    );
                  }
                )}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">none highlighted</p>
            )}

            {/* cycles */}
            {m3.graph_stats?.cycles?.length > 0 && (
              <div className="pt-3" style={{ borderTop: `1px solid ${ac.border}` }}>
                <p className="text-xs uppercase tracking-wider mb-2" style={{ color: '#f87171' }}>
                  ⚠ circular dependencies: {m3.graph_stats.cycles.length}
                </p>
              </div>
            )}
          </section>
        )}

        {/* B2 — flow (sky) */}
        {activeTab === 'b2' && (
          <section className="p-5 space-y-4" style={{ border: `1px solid ${ac.border}`, background: ac.bg }}>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-widest font-bold" style={{ color: ac.label }}>
                ◆ execution flow
              </span>
              <span className="text-xs px-1.5 py-0.5" style={{ color: ac.tag, background: '#0c4a6e22', border: `1px solid ${ac.border}` }}>
                b2
              </span>
            </div>
            <pre className="text-xs whitespace-pre-wrap leading-7" style={{ color: '#d1d5db' }}>
              {m2.explanation}
            </pre>
          </section>
        )}

      </main>
    </div>
  );
}
