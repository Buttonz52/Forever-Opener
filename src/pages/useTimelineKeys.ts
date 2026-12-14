import { useEffect, useRef } from 'react';
import type { ResolvedConfig } from '../engine/config';
import type { App, useTimeline } from './useTimeline';

type Timeline = ReturnType<typeof useTimeline>;

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

/**
 * Desktop keyboard shortcuts for the timeline:
 * Ctrl/⌘+Z undo · Ctrl/⌘+Shift+Z or Ctrl+Y redo ·
 * ←/→ nudge the selected cast 0.1 s (Shift: 1 s) · Delete remove it ·
 * Esc deselect · Space play/pause.
 */
export function useTimelineKeys(app: App, m: Timeline, resolved: ResolvedConfig) {
  const latest = useRef({ app, m, resolved });
  latest.current = { app, m, resolved };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { app, m } = latest.current;
      if (isTyping(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();

      if (mod && !e.altKey && (k === 'z' || k === 'y')) {
        e.preventDefault();
        const redo = k === 'y' || e.shiftKey;
        const done = redo ? app.redo() : app.undo();
        m.setNotice(done ? null : { kind: 'late', text: redo ? 'Nothing to redo.' : 'Nothing to undo.' });
        if (done) m.setSelected(null);
        return;
      }
      if (mod || e.altKey) return;

      const sel = m.selected;
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && sel) {
        e.preventDefault();
        m.nudge(sel, (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) {
        e.preventDefault();
        m.remove(sel);
      } else if (e.key === 'Escape') {
        m.setSelected(null);
      } else if (e.key === ' ') {
        e.preventDefault();
        m.togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
