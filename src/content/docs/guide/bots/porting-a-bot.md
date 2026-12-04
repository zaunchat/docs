---
title: "Porting an existing bot"
description: "Moving a bot from another chat platform's interactions API to Zaun; what maps directly and what differs."
sidebar:
  order: 14
---

Zaun's interaction model uses the same shapes most chat platforms' bot APIs have converged on:
application commands with typed options, components, modals, deferred responses and follow-ups.
If you have written an interactions-based bot before, the concepts carry over. What changes is
where the bot runs.

## What maps directly

| Concept | In Zaun |
|---|---|
| Registering commands | return them from `Bot::commands`, or call `commands::set` |
| Command, user and message commands | `SlashCommand::new`, `::user`, `::message` |
| Option types 1–11, choices, bounds, autocomplete | the same numbers and rules |
| Interaction types 2–5, callback types 4–9 | the same numbers |
| Components (types 1–14, 17–19, 21–23), button styles 1–5 | the same numbers |
| Message flags: suppress embeds 4, ephemeral 64, silent 4096, components V2 32768 | the same values |
| Limits: 25 options, 5 buttons per row, 40 V2 components, 3 s, 15 min | the same |

## What differs

- **There's no hosting to run.** The bot is a `.zbot` package the community's owner installs, and it
  runs inside their host.
- **No tokens.** The bot's own connection is the credential; only that bot can answer its
  interactions, so there's nothing to leak.
- **Events are opt-in.** List the event types you want in the manifest; reading message content is
  a capability every member can see.
- **Ids** are Zaun ids (base64url, 16 bytes), not integers.
- **Mentions are explicit.** Messages name their mentions; nothing is parsed from text.
- **Pictures are attachments, never URLs**, in embeds and components alike. Link buttons take
  `https://` only and open after the reader confirms.
- **Your own database and HTTP client** become `storage` (granted bytes) and `http::fetch` (granted
  hosts only); `setTimeout`/cron become `timers`.
- **One handler at a time** per bot instance, and state in fields may vanish on restart.
- **Not available:** premium buttons, entitlements, activities, polls, stickers, custom emoji in
  components (Unicode only), webhooks.
