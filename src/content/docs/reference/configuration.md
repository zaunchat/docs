---
title: "Configuration"
description: "Every key of zaun-host.toml, its default and its allowed values."
sidebar:
  order: 2
---

Unknown keys are refused, and the file must never hold secrets. See
[Configuring a host](/guide/host/configuration/) for the reasoning behind each section.

## Top level

| Key | Default | Meaning |
|---|---|---|
| `data_dir` | (required) | the data directory |
| `smp_servers` | `[]` | SMP relays; empty means the official SimpleX servers. Addresses with an embedded password are refused |
| `xftp_servers` | `[]` | XFTP file servers; empty means the official ones when `smp_servers` is empty too |
| `max_connections` | `1000` | connected or connecting, before new requests are refused |
| `in_flight_window` | `48` | per-member messages in flight, 32–64 |
| `community_creation` | `"closed"` | `"closed"`, `"allow_list"` or `"open"` |
| `creation_allow_list` | `[]` | community ids (base64url) allowed with `"allow_list"` |
| `log_level` | `"info"` | `off`, `error`, `warn`, `info`, `debug` |
| `passphrase_file` | `D/simplex.key` | the store passphrase file (mode 0600); `ZAUN_HOST_PASSPHRASE` overrides it |

## `[attachments]`

| Key | Default | Range |
|---|---|---|
| `enabled` | `true` | |
| `max_file_mb` | `25` | 1–1024 |
| `community_quota_mb` | `2048` | 1–1 048 576 |
| `transfers` | `8` | 1–12, host-wide |

## `[voice]`

| Key | Default | Meaning |
|---|---|---|
| `enabled` | `true` | |
| `mesh_max` | `8` | participants per voice channel, 2–10 |
| `ice_servers` | `[]` | STUN/TURN URLs given to clients |
| `ice_policy` | — | `"relay"` (TURN only; needs a `turn:` server) or `"all"` |
| `ice_credentials_file` | — | a file (mode 0600) with the TURN `username` and `credential` |

## `[bots]`

Every value is a ceiling: owners can grant less, never more.

| Key | Default | Range / meaning |
|---|---|---|
| `enabled` | `true` | `false`: no bot runs, and owners can't install any |
| `allow_remote_install` | `false` | `true`: owners (and members with Manage Bots) may also install and update bots from their app |
| `allow_unsigned` | `false` | development only |
| `max_bots` | `20` | per community, 1–50 |
| `allow_network` | `false` | whether any bot may be granted internet access |
| `network_allow_list` | `[]` | when set, granted hosts must be listed here exactly (lower-case names, an optional leading `*.`) |
| `max_memory_mb` | `64` | per bot, 8–4096 |
| `cpu_ms_per_call` | `500` | per handler call, 10–60 000 |
| `max_storage_mb` | `64` | per bot, 1–1024 |
| `allow_update_checks` | `false` | `true`: fetch each registry's catalog once a day and log available updates |
| `auto_update` | `"off"` | `"within-grants"`: apply updates that ask for nothing new |
| `install_policy` | `"any"` | `"registries"`: only bots a registry lists; `"publishers"`: only `trusted_publishers` |
| `trusted_publishers` | `[]` | publisher key ids, for `install_policy = "publishers"` |
| `default_registries` | `true` | use the built-in official and community registries |
| `allow_voice` | `true` | whether any bot may be granted `voice` (join voice channels and play audio) |
| `allow_dms` | `true` | whether any bot may be granted `dms` (direct messages with members) |
| `http_proxy` | — | `socks5h://…` or `http://…`, no credentials: route bots' requests through it |
| `http_timeout_secs` | `10` | 1–120: the longest one bot HTTP fetch may take |
| `media_open_timeout_secs` | `10` | 1–60: how long voice playback waits for a track URL's first response |

### `[[bots.registry]]`

One table per extra registry (see [Installing a bot from a registry](/guide/bots/installing-from-a-registry/)).

| Key | Meaning |
|---|---|
| `name` | your label: `a-z`, `0-9` and `-`, unique, not `official` or `community` |
| `url` | the registry's catalog URL, `https://` only |
| `key` | the key value of the registry's `.pub` file |
| `mirror_dir` | optional, absolute: read the registry from this directory instead of the network |
| `private` | optional, `true`: the catalog may be on a private address |
