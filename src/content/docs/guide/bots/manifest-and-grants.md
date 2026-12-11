---
title: "Manifest, grants and the bot card"
description: "What a bot asks for in zaun-bot.toml, how grants are decided, and what every member can see."
sidebar:
  order: 15
---

## The manifest

`zbot pack` turns `zaun-bot.toml` into the manifest inside the package. Unknown keys are refused,
so a typo can't silently drop a request. The manifest is the same whether the bot is written in
TypeScript or Rust.

```toml title="zaun-bot.toml"
app_id = "org.example.weather"     # lowercase reverse-DNS; one install per community
version = "1.2.0"                  # updates must increase it
name = "Weather"                   # the bot member's display name, 1-32
description = "Forecasts on demand."
permissions = ["VIEW_CHANNEL", "SEND_MESSAGES", "EMBED_LINKS"]
events = ["messages"]              # event groups or types to receive (default: only interactions)
update_url = "https://example.org/weather/"   # optional

[capabilities]
message_content = false            # read every message (privileged; shown to all members)
members = false                    # list members
presence = false                   # receive other members' status and activity
dms = false                        # direct messages with members
voice = false                      # join voice channels and play audio
timers = true
attachments = false                # upload files
review = false                     # see posts and edits before anyone, allow/block/flag them
storage_bytes = 1048576            # private storage (≤ 1 GiB)
network = ["api.open-meteo.com"]   # HTTPS hosts; "*.example.org" allowed as a leading label
local_network = ["127.0.0.1:8787"] # exact host:port next to the host; http allowed (operator-only)

[limits]                           # requests; the host may lower them
memory_bytes = 33554432
cpu_ms = 200

[config.units]                     # settings the owner sets; see "Settings" below
description = "metric or imperial"
default = "metric"

[config.api_key]
description = "Your weather service key"
secret = true                      # never shown; cannot have a default
```

Answering an interaction doesn't need `SEND_MESSAGES`; posting on its own (`channel.send`,
`message.reply`) does.
Ask for the least you need: owners see the request in plain words, and a request for
`ADMINISTRATOR` or `message_content` is a good reason to refuse a bot.

## How grants are decided

What a bot may do is the **intersection** of what its manifest asks for, what the installer chose to
grant, and the operator's ceiling (`[bots]` in the host's configuration). Permission bits are
granted through a **managed role** that only the bot holds; its bits change only by a new grant.

| Capability | Meaning |
|---|---|
| `message_content` | receive the text of messages that don't mention it (privileged) |
| `members` | list and fetch members beyond those it sees in events |
| `presence` | receive other members' status and activity (`presenceUpdate`); setting the bot's [own presence](/guide/bots/status-and-presence/) needs nothing |
| `dms` | open [direct messages](/guide/bots/direct-messages/) with members (the operator may forbid it host-wide: `[bots] allow_dms`) |
| `voice` | join voice channels and [play audio](/guide/bots/voice-and-music/) (`[bots] allow_voice`); `CONNECT` and `SPEAK` still apply per channel |
| `timers` | schedule timers |
| `attachments` | upload files for its messages |
| `review` | see posts and edits before anyone else, and allow, block or flag them |
| `storage_bytes` | the size of its private key-value store |
| `network` | the internet hosts it may contact over HTTPS |
| `local_network` | exact `host:port` addresses of servers beside the host, over HTTP or HTTPS ([a server next to the host](/guide/bots/storage-timers-http/#a-server-next-to-the-host-local_network)); only the operator can allow it, and most hosts allow none |

Without `message_content`, the host blanks the content, embeds and attachments of messages delivered
to the bot, except messages that mention it, reply to it, that it wrote, or that are in a direct
message with it. Interactions always arrive whole.

`events` takes the groups `messages`, `reactions`, `members` (needs `members`), `channels`,
`roles`, `typing`, `presence` (needs `presence`), `community`, `commands` and `dms` (needs `dms`),
exact event types, or `*`. Unknown names are refused at install. See [Events](/guide/bots/events/).

## Settings (`[config]`)

Settings are values a bot reads at run time: a server address, an API key, a default volume. Each
key under `[config]` has a `description` shown to the owner (1–200 characters), and either a
`default` (part of the signed, public manifest) or `secret = true` for tokens and passwords, which
hosts never show or log. Keys are 1–64 of `a-z`, `0-9` and `_`, starting with a letter; at most 32.

Only whoever controls the host sets the values: the operator on the command line, the owner from
the app's bot settings. The bot never sets its own. It gets every value when it starts, and again
whenever the owner changes one, without a restart:

- TypeScript: `client.config.get('units')` from the `init` event on, and the `config` event on a
  change.
- Rust: `config.get("units")` in `EventHandler::start`, and `EventHandler::config_update` on a
  change.

Hosts that predate settings start every bot with the defaults only.

## The bot card

Every member can open any bot's **card**: name, publisher, version, signed or not, state, its
permissions, whether it can read message content, the hosts it may contact, its storage and its
events. Every install, update, grant change, disable and removal is announced to every member and
written to the audit log.

## Lifecycle

| State | Meaning |
|---|---|
| `enabled` | running |
| `disabled` | stopped by the owner; its commands are hidden |
| `pending_approval` | an update asks for more than the current grants; the old version keeps running |
| `crashed` | crashed 5 times in 10 minutes; off until the owner enables it again |
