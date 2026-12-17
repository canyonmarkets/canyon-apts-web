'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, Play, Clock, BookOpen, X, Sparkles, Loader2 } from 'lucide-react';
import PillSwitch from '@/app/staff/_components/PillSwitch';
import { CATEGORIES, DEMOS, categoryOf, type CategoryKey, type Demo } from '@/lib/howto/catalog';
import { SCRIPTS } from '@/lib/howto/scripts';
import { DemoIcon } from './icons';

const FEATURED = 'log-rent';

function fmtLen(s: number) { return `0:${String(s).padStart(2, '0')}`; }

export default function HowToPage() {
  const [cat, setCat] = useState<'all' | CategoryKey>('all');
  const [q, setQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  // Ask a question: a written answer from the guide (see /api/staff/howto/ask)
  const [asking, setAsking] = useState(false);
  const [askErr, setAskErr] = useState('');
  const [reply, setReply] = useState<{ q: string; answer: string; steps: string[]; demos: string[] } | null>(null);

  const ask = async () => {
    const question = q.trim();
    if (question.length < 3 || asking) return;
    setAsking(true); setAskErr(''); setReply(null);
    try {
      const res = await fetch('/api/staff/howto/ask', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setAskErr(d.error || 'Could not get an answer just now. Try again.');
      else setReply({ q: question, answer: d.answer ?? '', steps: d.steps ?? [], demos: d.demos ?? [] });
    } catch {
      setAskErr('Could not get an answer just now. Check your connection and try again.');
    }
    setAsking(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchRef.current) { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const ready = (d: Demo) => !!SCRIPTS[d.slug];

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return DEMOS.filter(d => (cat === 'all' || d.category === cat) &&
      words.every(w => `${d.title} ${d.learn} ${categoryOf(d.category).label}`.toLowerCase().includes(w)));
  }, [q, cat]);

  const featured = DEMOS.find(d => d.slug === FEATURED)!;
  const searching = q.trim().length > 0;

  return (
    <div className="min-h-dvh pb-20">
      {/* Top bar */}
      <header className="cg-topbar sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/staff" className="cg-link-pill inline-flex items-center gap-1.5"><ArrowLeft size={14} /> Staff app</Link>
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/Canyon_Logo-removebg-preview.png" alt="" className="h-8 w-auto" />
            <span className="font-display text-sm uppercase tracking-widest text-white">How-To</span>
          </div>
          <Link href="/staff/guide" className="cg-link-pill hidden sm:inline-flex items-center gap-1.5"><BookOpen size={13} /> Written guide</Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-8 space-y-8">
        {/* Title */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div>
            <h1 className="font-display text-3xl md:text-[34px] uppercase tracking-wide text-white">How do I…?</h1>
            <p className="mt-2 text-iron-800 text-[15px] max-w-xl">
              Pick a task and walk through it yourself on the real screens. The glowing ring shows you where to tap. Then tap <b className="text-white">Do it for real</b> and you&apos;re on the right page.
            </p>
          </div>
        </section>

        {/* Search */}
        <section className="space-y-3">
          <form className="relative" onSubmit={e => { e.preventDefault(); ask(); }}>
            <Search size={19} className="absolute left-[18px] top-1/2 -translate-y-1/2 text-iron-400 pointer-events-none" />
            <input ref={searchRef} value={q} onChange={e => setQ(e.target.value)}
              placeholder="Search, or ask: “How do I open my calendar back up?”"
              className="ht-search" style={{ paddingRight: 50 }} aria-label="Search tasks or ask a question" maxLength={500} enterKeyHint="go" />
            {q && (
              <button type="button" onClick={() => { setQ(''); setReply(null); setAskErr(''); }} aria-label="Clear search" className="cg-icon-btn absolute right-2.5 top-1/2 -translate-y-1/2"><X size={14} /></button>
            )}
          </form>

          {searching && !asking && reply?.q !== q.trim() && (
            <button type="button" onClick={ask} disabled={q.trim().length < 3} className="ht-btn ht-btn-primary disabled:opacity-40">
              <Sparkles size={15} /> Ask this question
            </button>
          )}

          {asking && (
            <div className="ht-card px-5 py-4 flex items-center gap-3 text-iron-800 text-[15px]">
              <Loader2 size={17} className="animate-spin text-[#F7A874]" /> Looking that up…
            </div>
          )}

          {askErr && !asking && (
            <div className="ht-card px-5 py-4 text-[15px] text-white" role="alert">{askErr}</div>
          )}

          {reply && !asking && (
            <div className="ht-card p-5 md:p-6 space-y-4" style={{ borderLeft: '4px solid #F7A874' }} aria-live="polite">
              <div>
                <span className="ht-label text-[#F7A874]">Answer</span>
                <p className="mt-1 text-iron-500 text-[13px]">{reply.q}</p>
              </div>
              {reply.answer && <p className="text-white text-[16px] leading-relaxed">{reply.answer}</p>}
              {reply.steps.length > 0 && (
                <ol className="space-y-2.5">
                  {reply.steps.map((s, i) => (
                    <li key={i} className="flex gap-3 text-iron-800 text-[15px] leading-snug">
                      <span className="shrink-0 w-6 h-6 rounded-full grid place-items-center text-xs font-semibold text-white" style={{ background: 'linear-gradient(180deg,#F6804A,#C94B0C)' }}>{i + 1}</span>
                      <span className="pt-0.5">{s}</span>
                    </li>
                  ))}
                </ol>
              )}
              {reply.demos.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {reply.demos.map(slug => {
                    const d = DEMOS.find(x => x.slug === slug);
                    if (!d) return null;
                    return ready(d)
                      ? <Link key={slug} href={`/staff/howto/${slug}`} className="cg-link-pill inline-flex items-center gap-1.5"><Play size={12} fill="currentColor" /> {d.title}</Link>
                      : <Link key={slug} href={d.realPath} className="cg-link-pill inline-flex items-center gap-1.5">{d.title}</Link>;
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Start here */}
        {!searching && cat === 'all' && (
          <section className="ht-card ht-hero p-6 md:p-7 flex items-center gap-7">
            <div className="ht-hero-glow" />
            <div className="relative flex-1 min-w-0">
              <span className="ht-label text-[#F7A874]">Start here · every Monday</span>
              <h2 className="mt-2 font-mono text-2xl md:text-[28px] text-white normal-case tracking-normal">{featured.title}</h2>
              <p className="mt-2 text-iron-800 text-[15px] max-w-lg">
                The task you&apos;ll do most. Do it once and you&apos;ve got the pattern for every payment: find the person, tap Record, check the amount, save.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link href={`/staff/howto/${featured.slug}`} className="ht-btn ht-btn-primary ht-btn-lg"><Play size={17} fill="currentColor" /> Try it</Link>
                <span className="inline-flex items-center gap-1.5 text-sm text-iron-500"><Clock size={14} /> {fmtLen(featured.seconds)}</span>
              </div>
            </div>
            <div className="relative hidden sm:block shrink-0" aria-hidden>
              <div className="ht-mini-phone">
                <div className="ht-mini-row" style={{ top: 22 }} />
                <div className="ht-mini-row" style={{ top: 56 }}><i /></div>
                <div className="ht-mini-row" style={{ top: 90 }} />
                <div className="ht-mini-row paid" style={{ top: 124 }}><i /></div>
                <div className="ht-mini-row" style={{ top: 158, background: 'linear-gradient(180deg,#F6804A,#C94B0C)', border: 'none' }} />
                <div className="ht-mini-cursor" />
              </div>
            </div>
          </section>
        )}

        {/* Category switch */}
        <section className="overflow-x-auto -mx-4 px-4 pb-1">
          <PillSwitch<'all' | CategoryKey>
            size="sm"
            ariaLabel="Task group"
            value={cat}
            onChange={setCat}
            options={[{ value: 'all', label: 'All' }, ...CATEGORIES.map(c => ({ value: c.key, label: c.label }))]}
          />
        </section>

        {/* Tasks */}
        {filtered.length === 0 && !reply && !asking && (
          <div className="ht-card px-6 py-10 text-center">
            <p className="text-white font-semibold">No task has those exact words.</p>
            <p className="text-iron-500 text-sm mt-1">Tap <b className="text-white">Ask this question</b> for a written answer, or try one word, like “rent”, “deposit” or “photos”.</p>
          </div>
        )}

        {CATEGORIES.filter(c => filtered.some(d => d.category === c.key)).map(c => {
          const list = filtered.filter(d => d.category === c.key);
          return (
            <section key={c.key} style={{ ['--tone' as string]: c.tone }}>
              <div className="flex items-baseline gap-3 mb-3">
                <span className="w-2.5 h-2.5 rounded-full shrink-0 self-center" style={{ background: c.tone, boxShadow: `0 0 12px ${c.tone}` }} />
                <h3 className="font-mono text-base text-white">{c.label}</h3>
                <span className="text-sm text-iron-500 truncate">{c.blurb}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map(d => <TaskCard key={d.slug} d={d} ready={ready(d)} />)}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}

function TaskCard({ d, ready }: { d: Demo; ready: boolean }) {
  const tone = categoryOf(d.category).tone;
  const body = (
    <>
      <div className="flex items-start gap-3">
        <span className="ht-ico"><DemoIcon name={d.icon} /></span>
        <div className="flex-1 min-w-0">
          <p className="text-white font-semibold text-[15px] leading-snug">{d.title}</p>
          <p className="text-iron-500 text-[13px] mt-1 leading-snug">{d.learn}</p>
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        <span className="inline-flex items-center gap-1.5 text-xs text-iron-500"><Clock size={12} /> {fmtLen(d.seconds)}</span>
        {ready
          ? <span className="ht-play-dot"><Play size={13} fill="currentColor" /></span>
          : <span className="cg-tag cg-tag-quiet">Coming soon</span>}
      </div>
    </>
  );
  const style = { ['--tone' as string]: tone };
  return ready
    ? <Link href={`/staff/howto/${d.slug}`} className="ht-card ht-task" style={style}>{body}</Link>
    : <div className="ht-card ht-task is-soon" style={style}>{body}</div>;
}
