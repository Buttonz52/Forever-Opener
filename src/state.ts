import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_CONFIG, cleanConfig, type AdvancedSettings, type PlayerConfig } from './engine/config';
import type { PlanItem } from './engine/types';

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
}

const KEY = 'opener-forge:v1';

const EXAMPLE: Opener = {
  name: 'Cheap Shot → Kidney',
  plan: [
    { uid: 'ex1', abilityId: 'cheap-shot', requestedAt: 0 },
    { uid: 'ex2', abilityId: 'sinister-strike', requestedAt: 10 },
    { uid: 'ex3', abilityId: 'kidney-shot', requestedAt: 30 },
    { uid: 'ex4', abilityId: 'sinister-strike', requestedAt: 75 },
    { uid: 'ex5', abilityId: 'eviscerate', requestedAt: 110 },
  ],
};

const initial: AppState = { opener: EXAMPLE, config: DEFAULT_CONFIG, saved: [], savedTalents: [], savedSettings: [] };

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

  const setPlan = useCallback((fn: (p: PlanItem[]) => PlanItem[]) => setState((s) => ({ ...s, opener: { ...s.opener, plan: fn(s.opener.plan) } })), []);
  const setConfig = useCallback((fn: (c: PlayerConfig) => PlayerConfig) => setState((s) => ({ ...s, config: fn(s.config) })), []);
  return { state, setState, setPlan, setConfig };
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
