# Importing real WoW Forever data

All numbers in `src/data/` are placeholders (`verified: false`). The plan for replacing them:

| What | Source | Status |
|---|---|---|
| Ability name, spell ID, icon, cost, cooldown, tooltip text | Wowhead Forever spell pages / tooltip API | blocked: wowhead.com isn't on this cloud environment's network allowlist yet |
| Icons | `wow.zamimg.com/images/wow/icons/large/<icon>.jpg` (hotlinked by the app; falls back to coloured initials) | works in the browser; icon names unverified |
| Talent tree order + effects | Forever talent calculator (Wowhead or another site) | need one real export link to confirm the code format |
| Mechanics not in tooltips (how durations scale with combo points, GCD, stealth rules) | hand-written in `src/data/abilities.ts` | ongoing |

Once the host is allowed, a script here will fetch each max-rank rogue spell and write `src/data/abilities.generated.json`. Hand-written mechanics will be merged on top.
