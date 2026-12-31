# 🏙️ Rusthaven Kings — free browser battle royale

> **▶ PLAY NOW: [lukas12121212.github.io/rusthaven-royale](https://lukas12121212.github.io/rusthaven-royale/)**

A fast 16-bit top-down battle royale that runs in any browser — desktop, laptop, phone. No install, no account, no ads.

![mode](https://img.shields.io/badge/mode-solo%20%2B%20online-blue) ![free](https://img.shields.io/badge/price-free-green) ![engine](https://img.shields.io/badge/engine-vanilla%20JS-orange)

---

## 🎮 How it works

**12 fighters drop into the town of Rusthaven.** You get 30 seconds to loot — grab guns, ammo, armor and coins while the peace holds. Then the zone starts closing in: it shrinks every 14 seconds in the late game and burns anyone caught outside. **Last one standing wins.**

- **3 fighters, 3 playstyles:**

| Fighter | Ability (G) | Cooldown |
|---|---|---|
| ⏪ **ECHO** | Teleport 2s back in time | 2.3s |
| 🪝 **MAGNET** | Grappling hook — swing to walls, yank loot & people | none |
| 💨 **DASH** | 3× sprint burst for 0.6s | 3.5s |

- **5 weapons on the ground:** 9mm pistol (3-burst) · Uzi (8-burst spray) · **AK-47** (10-round full-auto) · **M5 Carbine** (10-round full-auto, fastest tracers) · **Shotgun** (5-pellet spread) — plus a **grenade launcher** that respawns every 5s with real splash damage
- **Kill NPCs (bandits, cultists, the boss) to grow stronger** — every kill grants XP and Dark Matter points that permanently boost your damage and max HP for the endgame
- **Level-ups, off-screen enemy arrows, live kill feed, honest alive-counter**
- **NPC quests with artifacts** — help people for Light skills, rob them for Dark Matter powers
- **Victory Royale** with confetti, then back to the lobby

## 🕹️ Controls

| Key | Action |
|---|---|
| WASD / arrows | Move |
| SPACE | Punch |
| R | Roundhouse kick (360° spin) |
| J | Rush (Jo phantom fists) |
| F | Fire weapon / grenade launcher (hold = full-auto) |
| G | Fighter ability |
| V | Grapple hook |
| E | Talk / enter buildings |
| K / Q | Skills / Quests |
| M | Map |
| TAB / I | Loadout |
| Shift+N | Next track |

**📱 On phones:** touch controls appear automatically — left stick to move, buttons for punch/kick/fire/ability.

## 🌐 Online multiplayer

Click **🌐 PLAY WITH PLAYERS** on the start screen. You enter a matchmaking queue; a match starts when 2+ fighters are queued, and bots fill the remaining 12 slots. Solo mode always works without a server.

## 🛠️ Tech

- Pure vanilla JavaScript + Canvas 2D — no frameworks, no build step
- Procedural world (129×108 tiles): town, farmland, forests, a river, three cult compounds
- SoundCloud-powered soundtrack ([achtball](https://soundcloud.com/achtball_official) — my own tracks, shuffled per session)
- Custom WebSocket multiplayer server (`mp-server/`) — zero dependencies, deploys free on Render

## 🚀 Run it yourself

```bash
git clone https://github.com/lukas12121212/rusthaven-royale.git
cd rusthaven-royale
# game (any static server):
npx serve .            # → http://localhost:3000
# multiplayer arena (optional):
cd mp-server && node server.js   # → ws://localhost:8080
```

## 📄 License

MIT — do what you want with it, attribution appreciated.
