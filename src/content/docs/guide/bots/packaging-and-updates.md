---
title: "Packaging, signing and updates"
description: "The .zbot package format, publisher signatures, and how hosts accept updates."
sidebar:
  order: 16
---

## The `.zbot` package

`zbot pack` writes one file:

```
"ZBOT" ‖ 0x01 ‖ header ‖ signature ‖ manifest JSON ‖ component
```

Each variable part is length-prefixed (`u32`, big-endian). The **header** names the package and
binds everything else to it:

| # | Field | Content |
|---|---|---|
| 1 | format | `0x01` |
| 2 | package_format | `zaun-bot/v1` |
| 3 | app_id | from the manifest |
| 4 | version | from the manifest |
| 5 | publisher_key | the publisher's composite ML-DSA-65 + Ed25519 public key (1 985 bytes) |
| 6 | world | the oldest world the bot needs, such as `zaun:bot/bot@1.0.0` |
| 7 | manifest_sha3 | SHA3-256 of the manifest |
| 8 | component_sha3 | SHA3-256 of the WebAssembly component |
| 9 | created_at | milliseconds since the epoch |

The world is the oldest `zaun:bot/bot` version that has every host call the bot imports, so a bot
that uses only older calls still installs on older hosts. A TypeScript bot imports the whole world,
so its world is the SDK's.

The signature (3 374 bytes) is the publisher key's composite signature over the header. A host
verifies it and both hashes before reading the manifest or compiling anything. Limits: header ≤ 4 KiB,
manifest ≤ 64 KiB, component ≤ 64 MiB (a TypeScript bot is about 24 MB, a Rust one a few hundred KB).

## Signing

Publisher keys use the same post-quantum composite scheme as every other Zaun key, so a package
signature stays trustworthy against a future quantum attacker.

```sh
zbot keygen                    # once: ~/.config/zbot/publisher.key (mode 0600) and its .pub
zbot pack                      # signs with your key; --key PATH picks another one
zbot sign bot.zbot             # signs an existing package (unsigned or signed by another key)
zbot verify bot.zbot           # every check a registry runs on the file, in plain words
```

`zbot keygen` prints the key id: that is your publisher id. It never overwrites a key file. In CI,
put the whole key file in the secret `ZBOT_SIGNING_KEY`; `zbot` reads it from there when no `--key`
is given.

`zbot pack --unsigned` writes a development package with a zero signature and a zero publisher key.
Hosts load it only with `allow_unsigned = true`, its bot card says "unsigned", and registries refuse
it.

## Publishing to a registry

A registry lists your bot so communities can find it and install it by name
([installing from a registry](/guide/bots/installing-from-a-registry/)). `zbot release` packs, signs and
verifies one version for a registry, and `zbot submit` adds it to your fork of the registry; the package itself is
uploaded to a GitHub release of your bot's repository.

## Updates

- The host **pins the publisher key** at install. An update must be signed by the same key and carry
  a higher version; anything else is refused.
- An update that asks for nothing beyond the current grants replaces the running version.
- One that asks for more waits as **pending** until the owner grants the new request; the old version
  keeps running. The previous version is kept for rollback.
- With `update_url` in the manifest and the operator's `allow_update_checks = true`, the host can
  look for new versions itself; otherwise updates are installed like new packages.

Keep your publisher key offline and backed up: losing it means communities must reinstall a bot
signed with a new key.
