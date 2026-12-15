# Forever Opener

Plan rogue PvP opener combos for **World of Warcraft: Forever**.

- **Timeline:** drag abilities from the tray onto a per-second timeline that shows energy, combo points, your buffs and the target's debuffs. Play it back at 1×, 2× or 4×, and zoom with the overview bar.
- **Keyboard and undo:** arrows nudge the selected cast, Delete removes it, Space plays, and Ctrl+Z / Ctrl+Shift+Z undo and redo timeline edits.
- **Error checking:** an ability you can't afford yet is moved to the first moment you can, with a note explaining why. Impossible casts are flagged in red: no stealth, no combo points, or a missing talent.
- **Combat and Poised:** you leave combat 6 s after your last attack, or straight away with Vanish; ticking bleeds don't keep you in combat, and Sap, Distract and self buffs don't count. Out of combat you can use Stealth again (off the GCD; its 10 s cooldown starts when stealth breaks). Poised: out of combat at max energy, your next ability costs 10 less. The Buffs lane shows In combat and Poised bars.
- **Diminishing returns:** repeating crowd control in the same category within 20 s of the last one ending lasts ½, then ¼, then the target is immune. Categories: stuns (Cheap Shot), Kidney Shot on its own, incapacitates (Gouge and Sap together), Blind on its own. An effect broken early starts its 20 s reset when it breaks. Bars and the Problems list show the DR step.
- **Bleeds and breakable CC:** Garrote ticks every 3 s and Rupture every 2 s (not on application), shown as notches on their bars. Any damage — a strike or a bleed tick — breaks Sap, Gouge and Blind, and the Problems list says what broke it.
- **Talents:** import a talent-calculator link or set ranks by hand. Talents that change costs, cooldowns or durations update the timeline straight away.
- **Phone layout:** used automatically on narrow or touch screens (switch in the footer or the Saved tab). Swipe the timeline to scroll, pinch to zoom, hold a cast to move it, and add abilities from the + sheet. Same engine, saves and share links as desktop.
- **Racials:** Blood Fury (Orc), Berserking (Troll), Eureka! (Gnome) and Elune's Light (Night Elf). Only your race's racial can be placed; Eureka! lowers energy costs on the timeline.
- **Advanced:** race, starting energy and whether you start in stealth, plus a breakdown of your max energy. Base max energy (100), regen (10/s) and the global cooldown (1 s) are fixed. Max energy changes only with Gnome (+5) and the Vigor talent (+5 per point), added flat: Gnome with 2 points in Vigor is 115. Checkboxes for non-standard extras (gear, set bonuses…) are planned.
- **Saving:** name and save openers, talent builds and Advanced settings, then load or delete them later. Saves stay in your browser. A share link carries one opener plus its talents and settings.

> Ability data (costs, cooldowns, combo points, durations, tooltip text, icons) comes from Wowhead's **WoW Forever** tooltip API. To refresh it, run `NODE_USE_ENV_PROXY=1 node scripts/fetch-abilities.mjs`. Talent trees, ranks and text come from the data behind Wowhead's Forever talent calculator (`scripts/fetch-talents.mjs`). See [`scripts/README.md`](scripts/README.md).

## Develop

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # engine tests
npm run build
```

## How the timeline is resolved

The plan is a list of key presses, each with a *requested* time. They are played in the order placed. Each press happens at the first 0.1 s tick that is at or after its requested time and meets all of these:

1. every earlier press has happened,
2. the global cooldown is over (for abilities on the GCD),
3. the ability's own cooldown is over,
4. you have enough energy.

All the logic lives in `src/engine/` and is unit-tested.

## Deploying

Every push runs the tests and publishes the build to the `gh-pages` branch:

- `main` → `https://<user>.github.io/Forever-Opener/`
- other branches → `https://<user>.github.io/Forever-Opener/preview/<branch>/`

One-time setup: **Settings → Pages → Source: Deploy from a branch → `gh-pages` / root**.

## License

Copyright (c) 2026 Buttonz52. **All rights reserved.** The source is public for viewing only; copying, modifying, redistributing or hosting it requires written permission. See [LICENSE](LICENSE).

World of Warcraft and WoW: Forever names, icons and game data belong to Blizzard Entertainment; tooltip and talent data come from Wowhead. Forever Opener is a fan-made tool, not affiliated with or endorsed by Blizzard or Wowhead.
