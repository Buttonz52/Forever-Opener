# Opener Forge

Plan rogue PvP opener combos for **World of Warcraft: Forever**.

- **Timeline:** drag abilities from the tray onto a per-second timeline that shows energy, combo points, your buffs and the target's debuffs. Play it back at 1×, 2× or 4×, and zoom with the overview bar.
- **Error checking:** an ability you can't afford yet is moved to the first moment you can, with a note explaining why. Impossible casts are flagged in red: no stealth, no combo points, or a missing talent.
- **Talents:** import a talent-calculator link or set ranks by hand. Talents that change costs, cooldowns or durations update the timeline straight away.
- **Advanced:** race (Gnome = 105 energy), base energy, regen rate (default 10/s), GCD, starting energy, and custom modifiers for gear or set bonuses.

> ⚠️ Ability and talent numbers are **placeholders** (WoW Classic values) until real Forever data is imported. See [`scripts/README.md`](scripts/README.md).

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

- `main` → `https://<user>.github.io/opener-forge/`
- other branches → `https://<user>.github.io/opener-forge/preview/<branch>/`

One-time setup: **Settings → Pages → Source: Deploy from a branch → `gh-pages` / root**.
