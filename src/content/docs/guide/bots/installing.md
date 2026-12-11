---
title: "Installing bots on a host"
description: "Install, review, grant, configure, update, disable and remove bots with zaun-host bot, or from a client as the owner."
sidebar:
  order: 17
---

Only whoever controls the host installs, updates, grants, configures, enables, disables or removes
a bot:

- the **operator**, with `zaun-host bot …` on the host's machine;
- the **community owner**, from their app, when the host allows `allow_remote_install` (off by
  default);
- members the owner gives **Manage Bots**, from their app, on the same terms. Only the owner can
  give Manage Bots, and `ADMINISTRATOR` doesn't include it.

To install a bot by name from a signed list of bots, see
[Installing a bot from a registry](/guide/bots/installing-from-a-registry/). This page covers
installing a package file, and what comes after.

## From the command line

These commands talk to the running host through its local control socket
(`<data dir>/control.sock`, readable only by the host's user).

```sh
zaun-host bot install --community <ID> weather-1.2.0.zbot
```

`install` prints what the bot asks for in plain words (each permission, "can read every message",
each internet host, storage) and grants it if you answer yes. `--grant-all` grants everything it
asks for without asking; `--yes` alone installs it with nothing granted (grant later with
`bot grant`). To grant less than it asks for:

```sh
zaun-host bot install --community <ID> --grant VIEW_CHANNEL,SEND_MESSAGES,timers,storage:1 weather.zbot
```

Capabilities by name: `message_content`, `members`, `presence`, `timers`, `attachments`, `voice`,
`dms`, `review`, `storage:<MiB>`, `network:<host>`, `local_network:<host:port>`. A package can also
come from an `https://` URL; `--sha3 <HEX>` makes the host check its SHA3-256.

Then:

```sh
zaun-host bot list --community <ID>
zaun-host bot info --community <ID> <BOT>
zaun-host bot update --community <ID> <BOT> weather-1.3.0.zbot
zaun-host bot grant --community <ID> <BOT> --capabilities timers,storage:4
zaun-host bot config --community <ID> <BOT> --set units=imperial
zaun-host bot logs --community <ID> <BOT> --follow
zaun-host bot disable --community <ID> <BOT>
zaun-host bot enable --community <ID> <BOT>
zaun-host bot remove --community <ID> <BOT>
```

`<BOT>` is the bot's id or its app id. `bot config` sets the [settings](/guide/bots/manifest-and-grants/#settings-config)
the bot's manifest declares; `--value-file KEY=FILE` reads a secret from a file (`-` for standard
input) so it stays out of the shell history, and `--list` shows the values, secrets as `••••`. The
bot gets the new values at once, without a restart.

## The operator's ceiling

The host's `[bots]` configuration caps every grant on that host. For example, with
`allow_network = false` no owner can give any bot internet access, and `local_network` addresses
must be in the operator's own list. See [Configuring a host](/guide/host/configuration/#bots).

## What members see

Installing announces the bot to every member, gives it a BOT badge, and makes its card readable by
anyone. Updates that ask for more stay pending until the owner approves them.
