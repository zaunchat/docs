---
title: "JavaScript API"
description: "zaun-client's JavaScript/TypeScript package for browsers, Node.js and Bun; generated from its type definitions."
sidebar:
  order: 5
---

`zaun-client`'s JavaScript package is the Rust client compiled to WebAssembly, with a JavaScript API
on top. Its TypeScript definitions (`zaun/js/index.d.ts`) are the source of this reference, generated
with TypeDoc on every deploy: see **JavaScript API** in the sidebar.

## The main classes

| Class | What it does |
|---|---|
| `Client` | `start`, `join`, `createCommunity`, events (`on`, `once`, `off`), `save` |
| `Community` | `channels`, `roles`, `members` (collections with `create`/`fetch`), `createInvite`, `leave` |
| `Channel` | `send`, `messages.fetch`, `join` (voice), `delete` |
| `Message` | `reply`, `edit`, `delete`, `react`, `unreact`, `attachments`, `embeds` |
| `Member` | `kick`, `ban`, `timeout`, `roles.add`/`remove`, `permissions(channel)`, `fingerprint` |
| `Role`, `Attachment`, `Embed`, `EmbedBuilder`, `Permissions`, `Collection` | as named |
| `VoiceConnection` | `setTrack` (browsers), `sendAudio` and `play` (Node.js, Bun), `mute`, `deafen`, `disconnect` |

Ids are base64url strings; data objects use the protocol's snake_case names. See the guide's
[Building a client](/guide/client/installation/) pages for usage.

:::note
If **JavaScript API** is missing from the sidebar, this build ran without the fetched sources (a local
preview). Run `npm run gen:fetch` and build again.
:::
