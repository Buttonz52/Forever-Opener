import { useState } from 'react';
import type { Ability } from '../engine/types';
import { iconUrl } from '../data/abilities';

export const CATEGORY_COLOR: Record<Ability['category'], string> = {
  opener: '#e0624f',
  builder: '#fff569',
  finisher: '#7fc7ff',
  utility: '#b79cff',
  cooldown: '#b79cff',
  racial: '#5fd38d',
  consumable: '#4fc3c9',
};

const abbr = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => !['and', 'of', 'the'].includes(w.toLowerCase()))
    .map((w) => w[0])
    .join('')
    .slice(0, 3);

/** Wowhead icon with a coloured-initials fallback (offline, blocked CDN, or wrong icon name). */
/** `size` in px; pass `fluid` to let CSS size it (it stays square). */
export function AbilityIcon({ ability, size = 40, fluid }: { ability: Ability; size?: number; fluid?: boolean }) {
  const [failed, setFailed] = useState(false);
  const style = fluid ? { background: CATEGORY_COLOR[ability.category] } : { width: size, height: size, background: CATEGORY_COLOR[ability.category] };
  if (failed) {
    return (
      <span className={`icon icon-fallback${fluid ? ' fluid' : ''}`} style={{ ...style, fontSize: Math.max(10, size / 3.2) }} aria-hidden="true">
        {abbr(ability.name)}
      </span>
    );
  }
  return <img className={`icon${fluid ? ' fluid' : ''}`} src={iconUrl(ability.icon)} alt="" width={size} height={size} style={style} onError={() => setFailed(true)} draggable={false} />;
}
