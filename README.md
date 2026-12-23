# Süper Maymun

English | [Türkçe](README_TR.md)

A multi-purpose Discord bot in Turkish, written for a single server. Alongside
server work such as moderation, support tickets and a level system, it has a
**banana economy** themed on BTD6 (Bloons TD 6). The whole economy is played
through a **Discord Activity**, a web interface that opens inside Discord.

> The bot runs only in the server set by `guildID` in `.env`. If it is added to
> another server it leaves by itself. It is not designed for multiple servers.

![Discord Activity: daily reward, crate opening, boss fight and stock market](docs/images/activity.gif)

| Weekly boss | Monkey farm |
| --- | --- |
| ![Boss screen](docs/images/boss.png) | ![Farm screen](docs/images/ciftlik.png) |

<sub>The Activity in demo mode, with sample data.</sub>

## Features

- **Server management:** ban, kick, mute, warnings, bulk delete, AutoMod
  templates, configurable logging, auto role, welcome and goodbye images.
- **Community:** support tickets (closed with a transcript, with an optional AI
  assistant), application form, polls, giveaways, reminders, voting channel,
  starboard, private voice rooms, invite tracking.
- **Levels:** message and voice XP, level roles, leaderboard, visual profile
  card, voice time ranking (weekly and total) and hour achievements.
- **Notifications:** new video announcements through YouTube RSS; opt-in
  notification roles.
- **Banana economy:**
  - Earning and saving: daily reward, jobs (with a foreman check that prevents
    macros), quests, achievements.
  - Items and trading: crate opening and a 63-card collection, trades, a
    community market.
  - Finance: bank (term deposits), loans, stock market.
  - Games and events: gambling (slots, roulette, mines, blackjack, horse racing
    and others), duels, a weekly boss, a lottery.
  - Progression: monkey farm and prestige.
- **Activity admin panel:**
  - Economy ledger and statistics.
  - Member management and suspension.
  - Event, shop and market settings.
- **Backups:** periodic `VACUUM INTO` backups and the `/yedek` command.

Economy rules and numbers are in [`docs/para.md`](docs/para.md), and where each
feature lives in the code is in [`docs/kullanim.md`](docs/kullanim.md). Both are
in Turkish.

## Requirements

- **Node.js 24 or later.** The database is Node's built-in `node:sqlite`
  module, so no separate database server is needed.
- **A Discord application:**
  - Create an application with a bot user in the
    [Developer Portal](https://discord.com/developers/applications).
  - Under Bot → Privileged Gateway Intents, turn on **Server Members** and
    **Message Content**.
  - The bot still starts without them, but welcome messages and logging the
    content of deleted messages will not work.
- *(For the Activity)* A domain Discord can reach and a web server (sample nginx
  configuration below).
- *(Optional)* The [Claude Code](https://claude.com/claude-code) CLI for the
  support ticket assistant. If it is not installed, the assistant does nothing.

## Installation

```sh
git clone <repo-url> && cd <repo>/app
npm ci
cp .env.example .env     # fill in token, clientID, guildID and authorUserID
npm run verify           # checks the .env values against the Discord API
npm run deploy           # registers the slash commands with the server
npm start
```

The database is created at `app/veri/bot.sqlite` on first start. Every `.env`
key is documented in [`app/.env.example`](app/.env.example).

### Server layout

Everything except moderation, AutoMod, polls, reminders and backups is off by
default, including the economy. See the systems with `/ayar liste`, turn them on
with `/ayar sistem`, and connect channels and roles with `/ayar ayarla`.

The scripts that create channels and roles run in `app/` with `npm run <name>`.
All of them can be run again, and most show what they would do first with
`-- --dene`.

| Script | What it sets up |
| --- | --- |
| `kanallar` | Support, transcript and level channels |
| `seviyerol` | Level roles |
| `rozetrol` | Badge roles |
| `prestijrol` | Prestige roles |
| `ozelses` | "Create a room" voice channel |
| `uyelik` | YouTube membership channels |
| `bildirimpanel` | Notification role panel |
| `muzemoji` | Currency emoji |
| `rolikon` | Role icons |

Recommended setup order (Turkish): [`docs/kullanim.md`](docs/kullanim.md#kurulum-sırası-önerilen).

## Discord Activity

The interface is under `activity/`: React, Vite and Tailwind. The Activity's API
is not a separate process; it runs inside the bot process (`app/web/`) and uses
the same database and the same game rules as the bot.

1. Fill in these values in `app/.env`:
   - `clientSecret`: Developer Portal → OAuth2.
   - `webPort`: the local port the API listens on, for example `3090`.
   - `yayinDizini`: the web root, for example `/var/www/activity`.
2. Restart the bot. The API listens only on `127.0.0.1:webPort`.
3. Build and publish the interface:
   ```sh
   cd activity
   npm ci
   npm run yayinla   # vite build, then copies to yayinDizini
   ```
4. Serve the static files from your web server and proxy `/api/` requests to
   the bot:
   ```nginx
   server {
       server_name activity.example.com;
       root /var/www/activity;
       index index.html;

       location /api/ {
           proxy_pass http://127.0.0.1:3090;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           client_max_body_size 32k;
       }

       location / {
           try_files $uri $uri/ /index.html;
       }
   }
   ```
5. In the Developer Portal:
   - Enable **Activities**.
   - Under **URL Mappings**, point the root path (`/`) to this domain.
   - Add at least one address under OAuth2 → Redirects (`https://127.0.0.1` is
     enough as a placeholder).

## Images and audio

This repository does **not** include some of the images and audio, and some of
those it does include are not covered by the license.

- **Card, job, monkey and badge images** come from the server's custom emoji
  (`btd_dart`, `btd_engineer`, …). The bot finds them by name. If an emoji is
  missing, the interface shows a fallback symbol or icon.
- **`app/varliklar/para.png`** and the images under
  **`activity/public/ciftlik/`** are taken from Ninja Kiwi's game BTD6. The
  rights to these images belong to Ninja Kiwi, and they are **not covered** by
  this repository's AGPL license. Replacing them with your own images in your
  installation is recommended.
- **The strike music** (`activity/public/ses/m7.mp3`) is not in the repository.
  If you add the file it plays during a strike. If you don't, the strike is
  silent.

- **The screenshots** under `docs/images/` show Ninja Kiwi's BTD6 artwork; the
  same exception applies to that artwork.

This project is not affiliated with or endorsed by Ninja Kiwi.

## Development

```sh
cd app && npm test           # unit tests (node --test)
cd activity && npm run dev   # local preview
```

The local preview proxies `/api` requests to `127.0.0.1:3091` in
`vite.config.js`. You need to run a preview API at that address.

### Project structure

```
app/
  app.js            bot entry point
  commands/         slash commands (one module per directory)
  events/           Discord event listeners
  lib/              business rules (commands and web routes call the same functions)
  servisler/        scheduled jobs (bank, boss, stock market, YouTube, backups …)
  web/              Activity API (node:http)
  scripts/          one-off setup and maintenance scripts
  test/             node --test unit tests
activity/           Discord Activity interface (React + Vite)
docs/               usage and economy documents (Turkish)
```

### Contribution rules

- Code, comments and interface text are in **Turkish**. New code should follow
  the naming around it.
- **No emoji** in the Activity interface. Use `lucide-react` icons instead, or
  BTD images (`Gorsel`, `EmojiIkon`) for game items.
- An economy rule is written once, in `app/lib/`. The slash command and the web
  route call the same function; the rule is not copied.
- New behavior gets a test under `app/test/`.

## License

Copyright © 2026 xdaxer

This program is free software: you can redistribute and modify it under the
terms of the [GNU Affero General Public License version 3](LICENSE) (AGPL-3.0).
If you run a modified version on a server that others can use, you must also
offer that version's source code to its users.

The third-party assets listed under "Images and audio" above are not covered by
this license.
