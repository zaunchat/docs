---
title: "Coming soon"
description: "Features in progress or planned; not available on main yet."
sidebar:
  order: 3
---

These are in progress on branches or planned. They are **not** on the `main` branches these docs
describe, and details may change.

## Bots

- **More bot events**: typed handlers for message, reaction, member, channel and role events, typing
  and presence, and a ready event.
- **Direct messages between bots and members**: private, host-relayed conversations a bot or a member
  can open, which members can turn off.
- **Music in voice channels for hosted bots**: join a voice channel and play audio from a stream or a
  granted HTTPS URL, end-to-end encrypted like every participant's.
- **Package signing in `zbot`**: `zbot keygen` and `zbot sign` with post-quantum publisher keys.
- **TypeScript SDK** for hosted bots (then Go and Python, experimental).
- **Host-side niceties**: `zaun-host bot logs`, automatic update checks, installing from a URL.

## Clients

- **Typed bot APIs in `zaun-client`**: invoke commands, click components, submit modals, receive
  ephemeral replies; and the bot side for external bots (register commands, answer interactions).
- **Direct messages** in `zaun-client` and the web app.

## Communities

- **Anonymous typing indicators**: a per-channel setting that shows "someone is typing" without names,
  or turns typing indicators off.
- **End-to-end encrypted channels** between members, with a post-quantum group protocol.
- **Packages on crates.io and npm.**
