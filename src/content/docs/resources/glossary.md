---
title: "Glossary"
description: "The words these docs use, in one place."
sidebar:
  order: 2
---

| Term | Meaning |
|---|---|
| **Application command** | A command a bot registers: slash (`/name`), user (on a member) or message (on a message). |
| **Attachment** | A file on a message, sent as an encrypted SimpleX file and kept by the host. |
| **Bot card** | The public description of an installed bot: publisher, version, permissions, capabilities. |
| **Capability** | Something a bot may do beyond permission bits: read message content, storage, timers, network. |
| **Community** | A group with channels, roles and members, identified by its owner's root key. |
| **Component** | A button, select, layout block or modal input in a bot's message or form. |
| **Delegation** | The owner's signed statement that a host serves the community. |
| **Descriptor** | The owner's signed community profile: name, description, icon, rules. |
| **Direct message (DM)** | A private channel between one bot and one member, relayed by the host; only those two can see it. |
| **Ephemeral reply** | A bot's reply only the invoker sees, never stored. |
| **Event context** | What a bot's event handler acts with: send, reply, react, delete, DM. |
| **External bot** | A bot that runs outside the host and joins with `zaun-client`. |
| **Grant** | What a bot is allowed: permission bits (through its managed role) and capabilities. |
| **Host** | A running `zaun-host`, which serves one or more communities. |
| **Hosted bot** | A bot that runs as WebAssembly inside the host. |
| **Interaction** | A member using a bot's command, clicking its component, or submitting its modal. |
| **Managed role** | The role created for a bot, holding exactly its granted bits. |
| **Manifest** | `zaun-bot.toml`: what a bot is and asks for. |
| **Member key** | A member's composite ML-DSA-65 + Ed25519 key; their identity in a community. |
| **Operator** | Whoever runs a host's machine and its configuration. |
| **Owner** | The holder of a community's root key. |
| **Root key** | The key a community is derived from; back it up, it can't be replaced. |
| **SFrame** | The media encryption voice uses on top of WebRTC (RFC 9605). |
| **SimpleX** | The private messaging network Zaun runs over, with no user identifiers. |
| **SMP / XFTP** | SimpleX's message and file relay protocols. |
| **Typing mode** | A channel's setting for typing indicators: `named`, `anonymous` (a count, never who) or `off`. |
| **WIT** | The interface language WebAssembly components are described in; the `zaun:bot` world. |
| **X-Wing** | The post-quantum hybrid key encapsulation used to share voice keys. |
| **`.zbot`** | A signed bot package: manifest plus WebAssembly component. |
| **`zbot`** | The command-line tool that builds, packs and inspects bots. |
| **`@zaun/bot`** | The TypeScript SDK for hosted bots. |
| **`zaun-bot` (crate)** | The Rust SDK for hosted bots. |
