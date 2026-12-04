---
title: "Coming soon"
description: "Features in progress or planned; not available on main yet."
sidebar:
  order: 3
---

These are in progress on branches or planned. They are **not** on the `main` branches these docs
describe, and details may change.

## Bots

- **Package signing in `zbot`**: `zbot keygen` and `zbot sign` with post-quantum publisher keys,
  plus `zbot verify` (the checks a host runs) and `zbot release` (pack, sign and verify in one step).
- **More SDK languages**: Go and Python, experimental.
- **Voice volume and more audio formats** (MP3, FLAC): both need an Opus encoder in the host.
- **Host-side niceties**: `zaun-host bot update --all`, and installing from an `https://` URL with
  `--sha3 <digest>` so the host checks the download.

## Bot registries

A registry is a Git repository that lists bots and publishes a signed list of them, the
**catalog**. Two are planned: the official registry, for the Zaun project's own bots, and the
community registry, for reviewed bots from anyone. Anyone can also run their own.

- **Publishing a bot.** `zbot release` packs, signs and verifies a release and prints its row for
  the registry. `zbot submit --registry <checkout> --package <file> --url <upload> --publisher
  <handle>` adds it to your copy of the registry and checks the whole registry. You then open a
  pull request. The registry's checks download the package, verify it and check who may change
  what, and a maintainer reviews it. Publishing a TypeScript bot waits for `@zaun/bot` on npm.
- **Signed catalogs.** Each registry signs its catalog with its own post-quantum key. Hosts and
  the app check that signature against a key they pin. They refuse an expired catalog, and an
  older catalog after they have seen a newer one. The registry keeps a copy of every package, and
  hosts check each one against the catalog's SHA3-256 before the usual package checks.
- **The marketplace.** A static site that lists the bots of both registries: search, filters, what
  each bot can do in plain words, a scripted preview, versions with what changed in their
  permissions, and advisories. A page checks a `.zbot` file in your browser. It has no tracking.
- **Installing from a registry.** On a host:

  ```sh
  zaun-host bot search [--registry NAME] [QUERY]
  zaun-host bot install --community ID [--registry NAME] [--prerelease] APP_ID[@VERSION]
  zaun-host bot registry list
  ```

  `install` takes the release from the verified catalog, downloads it, checks its SHA3-256, then
  runs the normal checks and grant review. In the app, an install link from the marketplace opens
  the same review for a community you own.
- **Update checks.** `zaun-host bot update --community ID (BOT | --all) --check` shows new versions,
  what they ask for beyond the current grants, advisories and yanked versions. It changes nothing.
  `bot update --community ID BOT`, with no file, updates from the registry the bot came from.
- **Configuration.** New `[bots]` keys:

  ```toml
  [bots]
  install_policy = "any"        # or "registries" (listed bots only) or "publishers"
  trusted_publishers = []       # publisher key ids, for install_policy = "publishers"
  allow_update_checks = false   # true: check each registry's catalog once a day
  auto_update = "off"           # or "within-grants" (needs allow_update_checks)
  default_registries = true     # use the built-in official and community registries

  [[bots.registry]]             # a registry you add
  name = "acme"
  url = "https://bots.acme.example/catalog.json"
  key = "<the registry's public key>"
  # mirror_dir = "/srv/acme-registry"   # read it from a directory instead
  ```

  Nothing updates by itself. With `auto_update = "within-grants"`, the host applies only an update
  that asks for nothing new. Any other update waits for the owner, and the bot keeps running its
  current version meanwhile. A registry can never stop or remove an installed bot.
- **Private registries.** `zreg keygen` makes a registry key and `zreg init --profile private`
  makes a new registry. You can serve it from GitHub Pages or any static host, or give a host a
  copy on disk with `mirror_dir`. Add it to a host with `[[bots.registry]]`, and to the app in
  **Settings → Bot Registries**.
- **Trust marks.** A bot shows **Official** or **Community** only when its catalog was signed by
  the official or community key built into the host or app. A bot from any other registry shows
  that registry's key id and name, and a bot installed from a file shows no mark. A mark says where
  a bot came from, not that it is safe. The official and community keys don't exist yet, so those
  two marks can't appear until a release ships with them.

## Communities

- **End-to-end encrypted channels** between members, with a post-quantum group protocol.
- **Packages on crates.io and npm** (`zaun-bot`, `@zaun/bot`, `zaun-client`).
