'use client';

import { use, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw, Check, Clock, AlertTriangle, FileText, ImageIcon, Mail, PenLine, Phone, Download, Info } from 'lucide-react';
import PillSwitch from '@/app/staff/_components/PillSwitch';
import { categoryOf, demoBySlug, DEMOS } from '@/lib/howto/catalog';
import { SCRIPTS } from '@/lib/howto/scripts';
import type { Action, Finder, NoteIcon } from '@/lib/howto/engine';
import { DEMO_FRAME_NAME } from '@/lib/howto/demo-frame';
import { markWatched } from '@/lib/howto/watched';
import { DemoIcon } from '../icons';

// The phone the demo plays on: the real staff app at iPhone size, inside an iframe
// whose window name switches on demo mode (sample data, no real saves).
const W = 390;
const H = 844;
const BEZEL = 12;

type Speed = '0.75' | '1' | '1.5';
type Mode = 'try' | 'watch';
type Turn = { kind: 'tap' | 'type' | 'point' | 'pick' | 'note'; expect?: string; matched?: boolean };
type Note = { title: string; body: string; icon: NoteIcon };
const NOTE_ICONS: Record<NoteIcon, typeof Info> = { file: FileText, photo: ImageIcon, mail: Mail, sign: PenLine, phone: Phone, download: Download, info: Info };
const MODE_KEY = 'howto-mode';
type Phase = 'loading' | 'playing' | 'paused' | 'done' | 'lost';
type Pt = { x: number; y: number };

class Stop extends Error {}

export default function HowToPlayer({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const demo = demoBySlug(slug);
  const script = SCRIPTS[slug];

  const [phase, setPhase] = useState<Phase>('loading');
  const [stepIdx, setStepIdx] = useState(-1);
  const [speed, setSpeed] = useState<Speed>('1');
  const [scale, setScale] = useState(0.8);
  const [frameKey, setFrameKey] = useState(0);
  const [cursor, setCursor] = useState<Pt & { ms: number; on: boolean; down: boolean }>({ x: W - 40, y: H + 40, ms: 0, on: false, down: false });
  const [spot, setSpot] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [ripples, setRipples] = useState<(Pt & { id: number })[]>([]);
  const [lostMsg, setLostMsg] = useState('');
  const [mode, setMode] = useState<Mode>('try');
  const [turn, setTurn] = useState<Turn | null>(null); // Try-it mode: what we're waiting for the person to do
  const [nudge, setNudge] = useState(0);                // wrong clicks on this step
  const [noteCard, setNoteCard] = useState<Note | null>(null);

  const frameRef = useRef<HTMLIFrameElement>(null);
  const colRef = useRef<HTMLDivElement>(null);
  const runId = useRef(0);
  const pausedRef = useRef(false);
  const speedRef = useRef(1);
  const cursorRef = useRef<Pt>({ x: W - 40, y: H + 40 });
  const loadedRef = useRef<() => void>(() => {});
  const startedFor = useRef(-1); // the run a frame load already started (one play per run)
  const modeRef = useRef<Mode>('try');
  const nextRef = useRef<(() => void) | null>(null); // the Next / Got it button in Try-it mode

  useEffect(() => {
    const saved = localStorage.getItem(MODE_KEY);
    if (saved === 'watch') { modeRef.current = 'watch'; setMode('watch'); } // eslint-disable-line react-hooks/set-state-in-effect -- localStorage only after mount
  }, []);

  useEffect(() => { speedRef.current = Number(speed); }, [speed]);

  // Fit the phone to the space available
  useLayoutEffect(() => {
    const el = colRef.current;
    if (!el) return;
    const fit = () => {
      const byW = (el.clientWidth - BEZEL * 2) / W;
      const byH = (window.innerHeight - (window.innerWidth < 1024 ? 250 : 140)) / H;
      setScale(Math.max(0.5, Math.min(1, byW, byH)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  }, []);

  // ── timing helpers that respect pause, speed and restart ──
  const sleep = useCallback(async (ms: number, id: number) => {
    let left = ms / speedRef.current;
    while (left > 0) {
      if (runId.current !== id) throw new Stop();
      await new Promise(r => setTimeout(r, 40));
      if (!pausedRef.current) left -= 40;
    }
    if (runId.current !== id) throw new Stop();
  }, []);

  const frameDoc = () => frameRef.current?.contentDocument ?? null;

  const resolve = useCallback(async (f: Finder, id: number, timeout = 8000): Promise<HTMLElement> => {
    let waited = 0;
    for (;;) {
      if (runId.current !== id) throw new Stop();
      const doc = frameDoc();
      const el = doc ? (f(doc) as HTMLElement | null) : null;
      if (el) return el;
      if (waited >= timeout) throw new Error('not-found');
      await new Promise(r => setTimeout(r, 100));
      if (!pausedRef.current) waited += 100;
    }
  }, []);

  const rectOf = (el: HTMLElement) => el.getBoundingClientRect();

  const moveTo = useCallback(async (el: HTMLElement, id: number) => {
    const win = frameRef.current?.contentWindow;
    let r = rectOf(el);
    if (win && (r.top < 70 || r.bottom > H - 90)) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await sleep(550, id);
      r = rectOf(el);
    }
    const target = { x: r.left + Math.min(r.width / 2, 60 + r.width * 0.25), y: r.top + r.height / 2 };
    const from = cursorRef.current;
    const dist = Math.hypot(target.x - from.x, target.y - from.y);
    const ms = Math.round(Math.min(950, Math.max(420, dist * 1.4)) / speedRef.current);
    cursorRef.current = target;
    setCursor(c => ({ ...c, ...target, ms, on: true }));
    await sleep(ms * speedRef.current + 90, id);
  }, [sleep]);

  // Try-it mode: keep the glow on the element while the person works
  const glowOn = useCallback((el: HTMLElement) => {
    const put = () => { const r = el.getBoundingClientRect(); setSpot({ x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 }); };
    put();
    const t = setInterval(put, 150);
    return () => { clearInterval(t); setSpot(null); };
  }, []);

  const ensureVisible = useCallback(async (el: HTMLElement, id: number) => {
    const r = rectOf(el);
    if (r.top < 70 || r.bottom > H - 90) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); await sleep(500, id); }
  }, [sleep]);

  /** Resolves when the person clicks inside `el`; any other click is swallowed and nudges. */
  const userClick = useCallback((el: HTMLElement, id: number) => new Promise<void>((resolve, reject) => {
    const doc = el.ownerDocument;
    const onClick = (e: MouseEvent) => {
      if (el.contains(e.target as Node)) { done(); resolve(); return; } // let it through to the app
      e.preventDefault(); e.stopPropagation();
      setNudge(n => n + 1);
    };
    const watch = setInterval(() => { if (runId.current !== id) { done(); reject(new Stop()); } }, 200);
    const done = () => { doc.removeEventListener('click', onClick, true); clearInterval(watch); };
    doc.addEventListener('click', onClick, true);
  }), []);

  /** Resolves when the field holds `expect` (or the person taps Next). Clicks elsewhere nudge. */
  const userType = useCallback((el: HTMLInputElement, expect: string, id: number) => new Promise<void>((resolve, reject) => {
    const doc = el.ownerDocument;
    const same = () => el.value.trim() === expect || (el.type === 'number' && Number(el.value) === Number(expect));
    const onClick = (e: MouseEvent) => { if (!el.contains(e.target as Node)) { e.preventDefault(); e.stopPropagation(); setNudge(n => n + 1); } };
    const onInput = () => { const ok = same(); setTurn(t => (t ? { ...t, matched: ok } : t)); };
    const watch = setInterval(() => { if (runId.current !== id) { done(); reject(new Stop()); } }, 200);
    const done = () => { doc.removeEventListener('click', onClick, true); el.removeEventListener('input', onInput); clearInterval(watch); nextRef.current = null; };
    doc.addEventListener('click', onClick, true);
    el.addEventListener('input', onInput);
    nextRef.current = () => { done(); resolve(); };
  }), []);

  /** Resolves when the dropdown is set to `value`. Clicks elsewhere nudge. */
  const userPick = useCallback((el: HTMLSelectElement, value: string, id: number) => new Promise<void>((resolve, reject) => {
    const doc = el.ownerDocument;
    if (el.value === value) { resolve(); return; }
    const onClick = (e: MouseEvent) => { if (!el.contains(e.target as Node)) { e.preventDefault(); e.stopPropagation(); setNudge(n => n + 1); } };
    const onChange = () => { if (el.value === value) { done(); resolve(); } else setNudge(n => n + 1); };
    const watch = setInterval(() => { if (runId.current !== id) { done(); reject(new Stop()); } }, 200);
    const done = () => { doc.removeEventListener('click', onClick, true); el.removeEventListener('change', onChange); clearInterval(watch); };
    doc.addEventListener('click', onClick, true);
    el.addEventListener('change', onChange);
  }), []);

  /** Resolves on the Got it button. Clicks inside the phone nudge. */
  const userNext = useCallback((doc: Document, id: number) => new Promise<void>((resolve, reject) => {
    const onClick = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); setNudge(n => n + 1); };
    const watch = setInterval(() => { if (runId.current !== id) { done(); reject(new Stop()); } }, 200);
    const done = () => { doc.removeEventListener('click', onClick, true); clearInterval(watch); nextRef.current = null; };
    doc.addEventListener('click', onClick, true);
    nextRef.current = () => { done(); resolve(); };
  }), []);

  const ripple = (p: Pt) => {
    const rid = Date.now() + Math.random();
    setRipples(rs => [...rs, { ...p, id: rid }]);
    setTimeout(() => setRipples(rs => rs.filter(x => x.id !== rid)), 650);
  };

  const doAction = useCallback(async (a: Action, id: number) => {
    if (a.kind === 'note') {
      setNoteCard({ title: a.title, body: a.body, icon: a.icon ?? 'info' });
      try {
        if (modeRef.current === 'try') {
          setTurn({ kind: 'note' });
          const doc = frameRef.current?.contentDocument;
          if (doc) await userNext(doc, id);
        } else {
          await sleep(a.ms ?? 3600, id);
        }
      } finally {
        setNoteCard(null);
        setTurn(null);
      }
      await sleep(300, id);
      return;
    }
    if (modeRef.current === 'try' && (a.kind === 'tap' || a.kind === 'type' || a.kind === 'point' || a.kind === 'pick')) {
      const el = await resolve(a.target, id);
      await ensureVisible(el, id);
      const off = glowOn(el);
      try {
        if (a.kind === 'tap') {
          setTurn({ kind: 'tap' });
          await userClick(el, id);
        } else if (a.kind === 'type') {
          const input = el as HTMLInputElement;
          const ok = input.value.trim() === a.text || (input.type === 'number' && Number(input.value) === Number(a.text));
          setTurn({ kind: 'type', expect: a.text, matched: ok });
          await userType(input, a.text, id);
        } else if (a.kind === 'pick') {
          setTurn({ kind: 'pick', expect: a.label });
          await userPick(el as HTMLSelectElement, a.value, id);
        } else {
          setTurn({ kind: 'point' });
          await userNext(el.ownerDocument, id);
        }
      } finally {
        off();
        setTurn(null);
      }
      await sleep(450, id);
      return;
    }
    switch (a.kind) {
      case 'wait': await sleep(a.ms, id); return;
      case 'waitFor': await resolve(a.target, id, a.timeout); return;
      case 'point': {
        const el = await resolve(a.target, id);
        await moveTo(el, id);
        const r = rectOf(el);
        setSpot({ x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 });
        await sleep(a.ms ?? 1400, id);
        setSpot(null);
        await sleep(200, id);
        return;
      }
      case 'tap': {
        const el = await resolve(a.target, id);
        await moveTo(el, id);
        setCursor(c => ({ ...c, down: true }));
        ripple(cursorRef.current);
        await sleep(150, id);
        el.click();
        setCursor(c => ({ ...c, down: false }));
        await sleep(500, id);
        return;
      }
      case 'pick': {
        const el = await resolve(a.target, id) as HTMLSelectElement;
        await moveTo(el, id);
        setCursor(c => ({ ...c, down: true }));
        ripple(cursorRef.current);
        await sleep(200, id);
        const win = frameRef.current?.contentWindow as (Window & typeof globalThis) | null;
        const set = Object.getOwnPropertyDescriptor((win ?? window).HTMLSelectElement.prototype, 'value')!.set!;
        set.call(el, a.value);
        el.dispatchEvent(new Event('change', { bubbles: true }));
        setCursor(c => ({ ...c, down: false }));
        await sleep(500, id);
        return;
      }
      case 'type': {
        const el = await resolve(a.target, id) as HTMLInputElement;
        await moveTo(el, id);
        ripple(cursorRef.current);
        el.focus();
        const win = frameRef.current?.contentWindow as (Window & typeof globalThis) | null;
        const proto = el instanceof (win?.HTMLTextAreaElement ?? HTMLTextAreaElement) ? win!.HTMLTextAreaElement.prototype : (win ?? window).HTMLInputElement.prototype;
        const set = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
        const fire = (v: string) => { set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
        await sleep(250, id);
        let v = a.clear === false ? el.value : '';
        if (a.clear !== false) { fire(''); await sleep(250, id); }
        for (const ch of a.text) { v += ch; fire(v); await sleep(110, id); }
        await sleep(350, id);
        return;
      }
    }
  }, [moveTo, resolve, sleep, ensureVisible, glowOn, userClick, userType, userPick, userNext]);

  // ── run the whole demo ──
  const start = useCallback(() => {
    runId.current++;
    pausedRef.current = false;
    setStepIdx(-1);
    setSpot(null);
    setLostMsg('');
    setTurn(null);
    setNudge(0);
    setNoteCard(null);
    nextRef.current = null;
    cursorRef.current = { x: W - 40, y: H + 40 };
    setCursor({ x: W - 40, y: H + 40, ms: 0, on: false, down: false });
    setPhase('loading');
    setFrameKey(k => k + 1); // fresh frame = fresh sample data
  }, []);

  const runScript = useCallback(async () => {
    if (!script) return;
    const id = runId.current;
    if (startedFor.current === id) return;
    startedFor.current = id;
    try {
      // Safety: never drive a frame that isn't in demo mode.
      const win = frameRef.current?.contentWindow as (Window & { __canyonDemo?: boolean }) | null;
      if (!win?.__canyonDemo) { await sleep(600, id); }
      if (!(frameRef.current?.contentWindow as (Window & { __canyonDemo?: boolean }) | null)?.__canyonDemo) {
        setLostMsg('Demo mode didn’t switch on, so nothing was played. Nothing was saved.');
        setPhase('lost');
        return;
      }
      setPhase('playing');
      for (let i = 0; i < script.steps.length; i++) {
        setStepIdx(i);
        setNudge(0);
        for (const a of script.steps[i].actions) await doAction(a, id);
      }
      setCursor(c => ({ ...c, on: false }));
      setStepIdx(script.steps.length);
      setPhase('done');
      markWatched(slug);
    } catch (e) {
      if (e instanceof Stop) return;
      setLostMsg('The demo lost its place on the screen. Press Replay to run it again.');
      setPhase('lost');
    }
  }, [doAction, script, sleep, slug]);

  // Each time the frame finishes loading a fresh run, play
  useEffect(() => { loadedRef.current = () => { runScript(); }; }, [runScript]);

  // The frame can finish loading before React hydrates and wires up onLoad.
  // If it's already loaded, start now (runScript ignores a second start for the same run).
  useEffect(() => {
    const t = setInterval(() => {
      const f = frameRef.current;
      try {
        if (f?.contentDocument?.readyState === 'complete' && f.contentWindow?.location.href.startsWith('http')) {
          clearInterval(t);
          runScript();
        }
      } catch { /* not ready */ }
    }, 300);
    return () => clearInterval(t);
  }, [frameKey, runScript]);

  const switchMode = (m: Mode) => {
    modeRef.current = m;
    setMode(m);
    localStorage.setItem(MODE_KEY, m);
    start();
  };

  const togglePause = () => {
    if (phase === 'playing') { pausedRef.current = true; setPhase('paused'); }
    else if (phase === 'paused') { pausedRef.current = false; setPhase('playing'); }
  };

  if (!demo) {
    return <Shell><div className="ht-card px-6 py-10 text-center text-white">That task doesn&apos;t exist. <Link href="/staff/howto" className="underline">Back to all tasks</Link></div></Shell>;
  }
  const cat = categoryOf(demo.category);

  if (!script) {
    return (
      <Shell>
        <div className="ht-card px-6 py-10 text-center max-w-lg mx-auto" style={{ ['--tone' as string]: cat.tone }}>
          <span className="ht-ico mx-auto"><DemoIcon name={demo.icon} /></span>
          <p className="mt-4 text-white text-lg font-semibold">{demo.title}</p>
          <p className="mt-1 text-iron-500">This demo is coming soon.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/staff/howto" className="ht-btn"><ArrowLeft size={15} /> All tasks</Link>
            <Link href={demo.realPath} className="ht-btn ht-btn-primary">Open the page <ArrowRight size={15} /></Link>
          </div>
        </div>
      </Shell>
    );
  }

  const steps = script.steps;
  const current = stepIdx >= 0 && stepIdx < steps.length ? steps[stepIdx] : null;
  const progress = phase === 'done' ? 1 : Math.max(0, stepIdx) / steps.length;
  const nextDemo = DEMOS.find(d => d.slug !== slug && SCRIPTS[d.slug] && d.category === demo.category)
    ?? DEMOS.find(d => d.slug !== slug && SCRIPTS[d.slug]);

  return (
    <Shell>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10 items-start">
        {/* Left: title, caption, controls, steps */}
        <div className="space-y-5 order-1 min-w-0">
          <div className="flex items-start gap-3" style={{ ['--tone' as string]: cat.tone }}>
            <span className="ht-ico"><DemoIcon name={demo.icon} /></span>
            <div className="min-w-0">
              <span className="cg-tag" style={{ ['--cg-tag' as string]: cat.tone }}>{cat.label}</span>
              <h1 className="mt-2 font-mono text-2xl md:text-[28px] text-white normal-case tracking-normal leading-tight">{demo.title}</h1>
              <p className="mt-1 text-iron-500 text-sm inline-flex items-center gap-1.5"><Clock size={13} /> about {demo.seconds} seconds · {steps.length} steps</p>
            </div>
          </div>

          {/* Caption: what is happening right now */}
          {phase === 'done' ? (
            <div className="ht-card ht-done px-5 py-5">
              <p className="ht-caption-text flex items-center gap-2"><Check size={22} className="text-green-600" /> You&apos;ve got it</p>
              <p className="ht-caption-why mt-2">{script.outro}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href={demo.realPath} className="ht-btn ht-btn-primary">Do it for real <ArrowRight size={15} /></Link>
                <button onClick={start} className="ht-btn"><RotateCcw size={15} /> Watch again</button>
                {nextDemo && <Link href={`/staff/howto/${nextDemo.slug}`} className="ht-btn">Next: {nextDemo.title} <ArrowRight size={15} /></Link>}
              </div>
            </div>
          ) : phase === 'lost' ? (
            <div className="ht-card ht-caption" style={{ borderLeftColor: '#FF8A8A' }}>
              <p className="ht-caption-text flex items-center gap-2"><AlertTriangle size={20} className="text-red-600" /> Hmm, that didn&apos;t play</p>
              <p className="ht-caption-why">{lostMsg}</p>
            </div>
          ) : (
            <div key={`${stepIdx}-${nudge}`} className={`ht-card ht-caption ${nudge ? 'is-nudge' : 'is-swap'}`} aria-live="polite">
              <p className={`ht-label mb-1 ${turn ? 'text-[#F7A874]' : ''}`}>
                {current ? `${turn ? 'Your turn · ' : ''}Step ${stepIdx + 1} of ${steps.length}` : 'Getting the screen ready'}
              </p>
              <p className="ht-caption-text">{current ? current.say : 'Starting…'}</p>
              {current?.why && <p className="ht-caption-why">{current.why}</p>}
              {turn?.kind === 'tap' && <p className="ht-turn-hint">Tap the glowing button on the phone.</p>}
              {turn?.kind === 'type' && (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {turn.matched
                    ? <span className="cg-tag" style={{ ['--cg-tag' as string]: '#22c55e' }}><Check size={12} /> {turn.expect} is right</span>
                    : <span className="ht-turn-hint !mt-0">Type <b className="text-white">{turn.expect}</b> in the glowing box.</span>}
                  <button onClick={() => nextRef.current?.()} disabled={!turn.matched} className="ht-btn ht-btn-primary">Next <ArrowRight size={15} /></button>
                </div>
              )}
              {turn?.kind === 'pick' && <p className="ht-turn-hint">Open the glowing list and choose <b className="text-white">{turn.expect}</b>.</p>}
              {turn?.kind === 'note' && <p className="ht-turn-hint">Read the card on the phone, then tap Got it.</p>}
              {turn?.kind === 'point' && (
                <div className="mt-3"><button onClick={() => nextRef.current?.()} className="ht-btn ht-btn-primary">Got it <ArrowRight size={15} /></button></div>
              )}
              {nudge > 0 && turn && <p className="ht-nudge">Not that one. {turn.kind === 'point' ? 'Tap Got it when you’re ready.' : 'Look for the glow.'}</p>}
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <PillSwitch<Mode> ariaLabel="How to play" value={mode} onChange={switchMode}
              options={[{ value: 'try', label: 'Try it' }, { value: 'watch', label: 'Watch' }]} />
            {mode === 'try' ? (
              <button onClick={start} className="ht-btn"><RotateCcw size={15} /> Start over</button>
            ) : (phase === 'playing' || phase === 'paused' || phase === 'loading') ? (
              <button onClick={togglePause} disabled={phase === 'loading'} className="ht-btn ht-btn-primary" style={{ minWidth: 118 }}>
                {phase === 'paused' ? <><Play size={15} fill="currentColor" /> Resume</> : <><Pause size={15} fill="currentColor" /> Pause</>}
              </button>
            ) : (
              <button onClick={start} className="ht-btn ht-btn-primary" style={{ minWidth: 118 }}><RotateCcw size={15} /> Replay</button>
            )}
            {mode === 'watch' && (phase === 'playing' || phase === 'paused') && <button onClick={start} className="ht-btn"><RotateCcw size={15} /> Restart</button>}
            {mode === 'watch' && (
              <PillSwitch<Speed> size="sm" ariaLabel="Speed" value={speed} onChange={setSpeed}
                options={[{ value: '0.75', label: 'Slow' }, { value: '1', label: 'Normal' }, { value: '1.5', label: 'Fast' }]} />
            )}
          </div>
          <div className="ht-bar is-ember"><span style={{ width: `${progress * 100}%` }} /></div>

          {/* Steps */}
          <ol className="ht-steps ht-card p-2 space-y-0.5">
            {steps.map((s, i) => (
              <li key={i} className={i === stepIdx && phase !== 'done' ? 'is-on' : i < stepIdx || phase === 'done' ? 'is-past' : ''}>
                <span className="ht-num">{i < stepIdx || phase === 'done' ? <Check size={13} /> : i + 1}</span>
                <span className="pt-0.5 text-[15px] leading-snug">{s.say}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Right: the phone */}
        <div ref={colRef} className="order-2 lg:order-2 w-full lg:w-auto lg:sticky lg:top-20 flex justify-center">
          <div className="ht-stage-wrap" style={{ width: W * scale + BEZEL * 2, height: H * scale + BEZEL * 2 }}>
            <div className="ht-device">
              <div className="ht-screen">
                <div className="ht-stage" style={{ width: W, height: H, transform: `scale(${scale})` }}>
                  <iframe
                    key={frameKey}
                    ref={frameRef}
                    name={DEMO_FRAME_NAME}
                    title={`Demo: ${demo.title}`}
                    src={`${script.start}${script.start.includes('?') ? '&' : '?'}howto=${frameKey}`}
                    width={W}
                    height={H}
                    tabIndex={-1}
                    onLoad={() => loadedRef.current()}
                  />
                  {mode === 'watch' && <div className="ht-shield" />}
                  <div className="ht-overlay">
                    {spot && <div className={`ht-spot ${mode === 'try' ? 'is-turn' : ''}`} style={{ left: spot.x, top: spot.y, width: spot.w, height: spot.h }} />}
                    {ripples.map(r => <div key={r.id} className="ht-ripple" style={{ left: r.x, top: r.y }} />)}
                    {noteCard && (() => {
                      const NoteIco = NOTE_ICONS[noteCard.icon];
                      return (
                        <div className="ht-note-scrim">
                          <div className="ht-note" role="dialog" aria-label={noteCard.title}>
                            <span className="ht-note-ico"><NoteIco size={22} /></span>
                            <p className="ht-label mt-3">In real life</p>
                            <p className="ht-note-title">{noteCard.title}</p>
                            <p className="ht-note-body">{noteCard.body}</p>
                            {mode === 'try' && <button onClick={() => nextRef.current?.()} className="ht-btn ht-btn-primary mt-4 w-full justify-center">Got it <ArrowRight size={15} /></button>}
                          </div>
                        </div>
                      );
                    })()}
                    <div className={`ht-cursor ${cursor.down ? 'is-down' : ''}`}
                      style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)`, transitionDuration: `${cursor.ms}ms`, opacity: cursor.on ? 1 : 0 }}>
                      <svg width="30" height="34" viewBox="0 0 30 34" aria-hidden>
                        <path d="M3 2 L3 26 L9.5 20.5 L14 31 L18.5 29 L14 18.8 L23 18.8 Z" fill="#fff" stroke="#111" strokeWidth="1.8" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-16">
      <header className="cg-topbar sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/staff/howto" className="cg-link-pill inline-flex items-center gap-1.5"><ArrowLeft size={14} /> All tasks</Link>
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/Canyon_Logo-removebg-preview.png" alt="" className="h-8 w-auto" />
            <span className="font-display text-sm uppercase tracking-widest text-white">How-To</span>
          </div>
          <Link href="/staff" className="cg-link-pill">Staff app</Link>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 pt-7">{children}</main>
    </div>
  );
}
