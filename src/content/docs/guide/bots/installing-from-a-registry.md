---
title: "Installing a bot from a registry"
description: "Browse signed bot registries in the web app or with zaun-host, install a bot, add your own registry, and see what the keys guarantee."
sidebar:
  order: 17.5
---

A **registry** is a signed list of bots: a `catalog.json`, signed with the registry's key, that
names each bot's versions, package URLs, sizes, SHA3-256 digests and the permissions each asks
for. Installing from a registry means the bot you get is exactly the package the registry
listed, from the publisher it named.

Two registries are built in, with their keys compiled into zaun-host and Zaun Web:

| Registry | What it lists | Mark on its bots |
|---|---|---|
| `official` | bots the Zaun project publishes | **Official** |
| `community` | bots anyone can submit, after review | **Community** |

Any other registry you add shows as "From key ⟨key id⟩ · ⟨name⟩". A mark says where a bot came
from, never that it is safe: read what it asks for before you grant it.

## Who can install

- The **operator**, on the host's machine, with `zaun-host bot …` ([below](#from-the-command-line)).
- The **owner**, from their app, when the operator sets `allow_remote_install = true` in `[bots]`
  (off by default).
- Members the owner gives **Manage Bots**, also from their app, under the same setting (zaun-host
  0.9.0 and newer). Only
  the owner can give Manage Bots, Administrator doesn't include it, and a manager who isn't the
  owner can't grant a bot more than they hold themselves.

## In the web app

1. Open **Community settings → Bots**. Everyone sees the installed bots; the owner and managers
   also get the **Browse** and **Registries** tabs.
2. In **Browse**, press **Load catalogs**. This is the only time the app fetches a catalog: it
   asks each registry's site (for the built-in ones, `zaunchat.github.io`) and says so. It
   never fetches on page load or for members who can't manage bots.
3. Find the bot and press **Install…**. The app checks the catalog's signature with the key
   pinned in the app, picks the newest release this community's host can run (or says "This
   community's host can't run it yet"), downloads the package and checks its size and SHA3-256.
4. Review **What it asks for** (the package's own manifest: permissions, capabilities, network
   hosts, storage), grant what you agree to, and install.

The app sends the package to the host with the catalog and its signature. The host checks them
again with **its own** pinned registry key before it installs anything, so a tampered app or
catalog can't get a bot past it.

Installed bots show their source mark, and Browse shows **Update to ⟨version⟩…** when a catalog
loaded in this session lists a newer release.

### Adding a registry to the app

Under **Registries**, add one with its catalog URL and its key (paste its `.pub` file). The app
shows the key's fingerprint: compare it with the one the registry publishes, then tick "It
matches, and I trust this registry to list bots for my communities". Registries are pinned per
browser.

The host decides too: a registry the host's operator hasn't configured installs as `direct`
(no mark), or is refused when the host sets `install_policy = "registries"`.

### Install links

A registry's site can link to `https://app.zaun.chat/install-bot?registry=⟨registry id⟩&app_id=⟨app id⟩&version=⟨version⟩`.
The link is only a hint: the registry must already be pinned in the app, and everything
installed (package URL, digest, size, permissions) comes from the verified catalog, never from
the link.

## From the command line

zaun-host reads the same catalogs, checks them with the registry keys in its configuration,
then checks the package's SHA3-256 and signature:

```sh
zaun-host bot search  [--registry NAME] [QUERY]
zaun-host bot install --community ID [--registry NAME] [--prerelease] [--grant-all | --grant CAP,...] [--yes] APP_ID[@VERSION]
zaun-host bot update  --community ID (BOT | --all) [--check]
zaun-host bot registry list                      # each registry, its key id, mark and stored serial
zaun-host bot registry reset NAME|KEY_ID [--yes] # forget a registry's stored catalog serial
```

Registries are set in the host's `[bots]` section:

```toml
[bots]
install_policy = "any"        # "any", "registries" (only bots a registry lists) or "publishers"
trusted_publishers = []       # publisher key ids, for install_policy = "publishers"
allow_update_checks = false   # true: fetch each registry's catalog once a day and log updates
auto_update = "off"           # "within-grants" applies updates that ask for nothing new
default_registries = true     # the built-in official and community registries

[[bots.registry]]
name = "acme"                                  # a-z, 0-9 and -, not official or community
url = "https://bots.acme.example/catalog.json" # https only
key = "<the key value of the registry's .pub file>"
```

See [Configuring a host](/guide/host/configuration/) for the rest of `[bots]`.

## What the keys guarantee

- **Registry keys are pinned.** The app and the host each check a catalog with a key they
  already hold (built in, or added by you), never with a key the catalog brings.
- **Catalogs only move forward.** The host and the app remember the newest catalog serial they
  have seen per registry and refuse an older one, so an old catalog can't be replayed. An
  expired catalog installs nothing. `zaun-host bot registry reset` (or "Forget serial…" in the
  app) forgets the stored serial.
- **The publisher's key is pinned at the first install.** Every later update must be signed by
  the same key and carry a higher version. A bot that moves to a new key must be reinstalled.
- **Nothing updates by itself.** Update checks and automatic updates are off by default, and an
  update that asks for more waits for the owner while the current version keeps running.
- **A registry can't stop a bot.** Withdrawn versions, advisories and revoked keys are shown
  to the operator and the owner and hold back new installs and updates; they never disable or
  remove an installed bot.

## Next

- [Installing bots on a host](/guide/bots/installing/): installing a package file, grants,
  updates and removal.
- [Packaging and updates](/guide/bots/packaging-and-updates/): building and signing your own
  bot.
- Publishing to a registry: `docs/publishing.md` in
  [zaun-bot](https://github.com/zaunchat/zaun-bot/blob/main/docs/publishing.md), and
  [zaun-registry](https://github.com/zaunchat/zaun-registry) to run your own registry.
