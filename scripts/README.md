# WoW Forever data

## Abilities: imported ✅

`fetch-abilities.mjs` reads each spell from Wowhead's tooltip API (`nether.wowhead.com/forever/tooltip/spell/<id>`). It writes `src/data/abilities.generated.json` with:
- name, icon, spell ID
- energy cost and cooldown
- combo points awarded
- base duration and the per-combo-point duration tables
- the stealth requirement
- the tooltip text

`src/data/abilities.ts` keeps the hand-written mechanics, which the tooltips don't spell out: GCD, category, who each aura lands on, and stealth-breaking. The imported data overrides the numbers and text.

```bash
NODE_USE_ENV_PROXY=1 node scripts/fetch-abilities.mjs   # behind an HTTPS proxy
node scripts/fetch-abilities.mjs                        # elsewhere
```

To add an ability, add its spell ID to `SPELLS` in the script and an entry in `BASE` in `abilities.ts`.

Notes:
- Forever has Mutilate. It also lists Shiv, but marks it level 70, so Shiv is left out.
- Forever reworked some abilities. Hemorrhage is spell 16511 (one rank); Premeditation has a 2 min cooldown and a 20 s window.

## Icons ✅

`fetch-icons.mjs` downloads every icon named in the ability data from Wowhead (`wow.zamimg.com`) into `public/icons/`. The app serves its own copies, so icons work anywhere it's hosted. Run it after `fetch-abilities.mjs` when abilities are added.

```bash
NODE_USE_ENV_PROXY=1 node scripts/fetch-icons.mjs
```

## Talents: not imported yet ⚠️

Talent tooltips work through the same API (for example, 13732 is "Efficient Strikes" in Forever). The **tree layout** (which digit in the export code is which talent) is only on the talent calculator page, and Wowhead's CDN refuses that page to cloud servers (HTTP 403).

The Forever export link looks like:

```
/forever/talent-calc/rogue/vgakgd00532021201-32-00523303132100115_t0_r95/2CDFejKhhnMrseheT0CDEGJhm1BA
                           └prefix┘└─ one digit per talent ──────────┘└opts┘ └extra┘
```

`src/engine/talentImport.ts` parses it. The digits are mapped with `src/data/talentTrees.ts`, which still uses the **Classic** order and needs replacing.
