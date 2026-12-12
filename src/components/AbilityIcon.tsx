import { useState } from 'react';
import type { Ability } from '../engine/types';
import { iconUrl } from '../data/abilities';

export const CATEGORY_COLOR: Record<Ability['category'], string> = {
  opener: '#e0624f',
  builder: '#fff569',
  finisher: '#7fc7ff',
  utility: '#b79cff',
  cooldown: '#b79cff',
};

const abbr = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => !['and', 'of', 'the'].includes(w.toLowerCase()))
    .map((w) => w[0])
    .join('')
    .slice(0, 3);

/** Wowhead icon with a coloured-initials fallback (offline, blocked CDN, or wrong icon name). */
export function AbilityIcon({ ability, size = 40 }: { ability: Ability; size?: number }) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, background: CATEGORY_COLOR[ability.category] };
  if (failed) {
    return (
      <span className="icon icon-fallback" style={{ ...style, fontSize: Math.max(10, size / 3.2) }} aria-hidden="true">
        {abbr(ability.name)}
      </span>
    );
  }
  return <img className="icon" src={iconUrl(ability.icon)} alt="" width={size} height={size} style={style} onError={() => setFailed(true)} draggable={false} />;
}
