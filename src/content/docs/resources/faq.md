---
title: "FAQ"
description: "Short answers to common questions about Zaun hosts, privacy, clients and bots."
sidebar:
  order: 1
---

### Do I need an account?

No. A member is a key their app makes when joining; there's no sign-up, email or phone number.

### Can the host read my messages?

Channel messages, yes: the host stores and distributes them. Connections between each member and the
host are end-to-end encrypted, and relays see only ciphertext. Voice is end-to-end encrypted between
participants, so the host never hears it. See [SimpleX transport and trust](/guide/concepts/transport-and-trust/).

### Does the host learn my IP address?

No. SimpleX hides members' addresses from the host. In voice, media goes through the host's TURN relay
by default so participants don't learn each other's addresses either.

### What happens if the host disappears?

The owner can delegate the community to a new host and import a backup made with `zaun-host export`.
Members' apps follow to the new host.

### Can I run a host on a Raspberry Pi?

Yes: the Docker image and the binary are built for arm64, and a host runs in about 512 MB of memory.

### Is anything published to crates.io or npm?

Not yet. Use the Git repositories; see [Installing zaun-client](/guide/client/installation/). `zbot`
binaries are attached to [zaun-bot releases](https://github.com/zaunchat/zaun-bot/releases).

### Can a member add a bot to a community?

No. Only whoever controls the host (the operator, or the community's owner) installs bots, and every
member can see each bot's card.

### Can a bot read every message?

Only if granted `message_content`, which every member can see on the bot's card. Otherwise it gets
only messages that mention it, replies to it, and interactions.

### Can a bot reach the internet?

Only to hosts it was explicitly granted, within the operator's allow-list, over HTTPS, never to
private addresses. By default, no.

### Which languages can I write a hosted bot in?

TypeScript, with `@zaun/bot`, or Rust, with the `zaun-bot` crate. Both build the same kind of
package and can do the same things; see [TypeScript or Rust?](/guide/bots/typescript-or-rust/). Go
and Python are planned as experimental ([Coming soon](/resources/coming-soon/)).

### Is Zaun audited?

No. It is alpha software and has not had a security review.
