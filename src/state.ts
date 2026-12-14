import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG, cleanConfig, type AdvancedSettings, type PlayerConfig } from './engine/config';
import type { PlanItem } from './engine/types';
import { EXAMPLE_OPENER, EXAMPLE_TALENTS } from './data/exampleOpeners';

export interface Opener {
  name: string;
  plan: PlanItem[];
  /** The class you are planning against (warrior, mage, …); shown on the target frame. */
  enemyClass?: string;
}

export interface SavedTalents {
  name: string;
  talents: Record<string, number>;
}

export interface SavedSettings {
  name: string;
  settings: AdvancedSettings;
}

export interface AppState {
  opener: Opener;
  config: PlayerConfig;
  /** Saved openers. */
  saved: Opener[];
  savedTalents: SavedTalents[];
  savedSettings: SavedSettings[];
  /** Number keys (1–9, 0) → ability id, for adding abilities from the keyboard. */
  keybinds?: Record<string, string>;
}

export const DEFAULT_KEYBINDS: Record<string, string> = {
  '1': 'cheap-shot', '2': 'hemorrhage', '3': 'sinister-strike', '4': 'kidney-shot', '5': 'eviscerate',
  '6': 'garrote', '7': 'ambush', '8': 'premeditation', '9': 'vanish', '0': 'blind',
};

/** The part of an opener that undo/redo restores (renaming isn't an undo step). */
type Snapshot = Pick<Opener, 'plan' | 'enemyClass'>;
const HISTORY_LIMIT = 100;

const KEY = 'opener-forge:v1';

/** First time the app opens: the example opener on the timeline and in Saved openers, with the talent build it was made for. */
const initial: AppState = {
  opener: structuredClone(EXAMPLE_OPENER),
  config: { ...DEFAULT_CONFIG, talents: { ...EXAMPLE_TALENTS } },
  saved: [structuredClone(EXAMPLE_OPENER)],
  savedTalents: [{ name: 'Example build (16/5/30)', talents: { ...EXAMPLE_TALENTS } }],
  savedSettings: [],
};

function fromHash(): Partial<AppState> | null {
  const m = location.hash.match(/[#&]share=([^&]+)/);
  if (!m) return null;
  // Use a share link once: take it out of the address so a reload keeps your own edits.
  const rest = location.hash.replace(/[#&]share=[^&]*/, '').replace(/^#?&/, '#');
  history.replaceState(history.state, '', `${location.pathname}${location.search}${rest === '#' ? '' : rest}`);
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(m[1])))) as { o: Opener; c: PlayerConfig };
    return { opener: data.o, config: cleanConfig(data.c) };
  } catch {
    return null;
  }
}

export function shareUrl(state: AppState): string {
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ o: state.opener, c: state.config }))));
  return `${location.origin}${location.pathname}#/timeline&share=${payload}`;
}

/** Read once when the app loads (not per render, and safe under StrictMode's double calls). */
const SHARED = typeof location === 'undefined' ? null : fromHash();

function load(): AppState {
  let stored: AppState = initial;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as AppState;
      stored = {
        ...initial,
        ...s,
        saved: s.saved ?? [],
        savedTalents: s.savedTalents ?? [],
        config: cleanConfig(s.config),
        savedSettings: (s.savedSettings ?? []).map((x) => ({ ...x, settings: withoutTalents(cleanConfig({ ...x.settings, talents: {} })) })),
      };
    }
  } catch {
    /* ignore corrupt storage */
  }
  return SHARED ? { ...stored, ...SHARED } : stored;
}

export function useAppState() {
  const [state, setState] = useState<AppState>(load);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  // undo / redo of timeline edits (casts and enemy class)
  const hist = useRef<{ past: Snapshot[]; future: Snapshot[]; prev: Snapshot; restoring: boolean }>({
    past: [], future: [], prev: { plan: state.opener.plan, enemyClass: state.opener.enemyClass }, restoring: false,
  });
  const [, bump] = useState(0);
  useEffect(() => {
    const h = hist.current;
    const cur = { plan: state.opener.plan, enemyClass: state.opener.enemyClass };
    if (cur.plan === h.prev.plan && cur.enemyClass === h.prev.enemyClass) return;
    if (!h.restoring) {
      h.past.push(h.prev);
      if (h.past.length > HISTORY_LIMIT) h.past.shift();
      h.future = [];
    }
    h.restoring = false;
    h.prev = cur;
    bump((n) => n + 1);
  }, [state.opener.plan, state.opener.enemyClass]);
  const restore = (from: 'past' | 'future') => {
    const h = hist.current;
    const snap = h[from].pop();
    if (!snap) return false;
    (from === 'past' ? h.future : h.past).push(h.prev);
    h.restoring = true;
    setState((s) => ({ ...s, opener: { ...s.opener, plan: snap.plan, enemyClass: snap.enemyClass } }));
    return true;
  };
  const undo = useCallback(() => restore('past'), []);
  const redo = useCallback(() => restore('future'), []);
  const canUndo = hist.current.past.length > 0;
  const canRedo = hist.current.future.length > 0;

  const setPlan = useCallback((fn: (p: PlanItem[]) => PlanItem[]) => setState((s) => ({ ...s, opener: { ...s.opener, plan: fn(s.opener.plan) } })), []);
  const setConfig = useCallback((fn: (c: PlayerConfig) => PlayerConfig) => setState((s) => ({ ...s, config: fn(s.config) })), []);
  return { state, setState, setPlan, setConfig, undo, redo, canUndo, canRedo };
}

export function withoutTalents(c: PlayerConfig): AdvancedSettings {
  const { talents, ...rest } = c;
  return rest;
}

/** Insert or replace by name, keeping list order (new names go last). */
export function upsert<T extends { name: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.name === item.name);
  if (i === -1) return [...list, item];
  const next = list.slice();
  next[i] = item;
  return next;
}

let counter = 0;
export const newUid = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;
