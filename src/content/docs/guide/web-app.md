---
title: "Use the web app"
description: "Join and use Zaun communities from a browser with Zaun Web: no install, no account."
sidebar:
  order: 4
---

**Zaun Web** is a Zaun app that runs entirely in your browser, at
[app.zaun.chat](https://app.zaun.chat). It is `zaun-client` compiled to WebAssembly: your keys,
the SimpleX connections and the encryption all live in the page. There is no Zaun Web server
that sees your messages.

## Join a community

1. Open [app.zaun.chat](https://app.zaun.chat).
2. **Make a store in this browser**: pick a name (what communities see when you join; you can
   use another name in each one) and a passphrase. Your keys are kept in this browser, sealed
   under that passphrase. There is no account and no phone number, and nobody can reset the
   passphrase for you.
3. Choose **Join with an invite** and paste the `zaun://join/…` link someone in the community
   sent you. Joining usually takes 5 to 20 seconds while the relays connect.

To start a community of your own instead, choose **Create one on your host**: you need a running
`zaun-host` (see [Running a host](/guide/host/installing/)), its SimpleX address, and the
`public_key:` line that `zaun-host id` prints.

## Things to know

- **One browser, one store.** Your communities live in this browser's storage. Another browser or
  device is a separate store; back up what matters.
- **One tab at a time.** Only one tab can use the store at a time.
- **Stay unlocked on this device** (on by default) skips the passphrase on reload. Anyone who can
  open this browser can then open your communities; **Lock** asks for the passphrase again.
- **The relay tunnel.** Browsers can't open SimpleX connections themselves, so they go through a
  WebSocket tunnel. It sees your IP address and when you connect, never what you send. You can
  set your own under **Connection settings** before unlocking.
- **The host can read channels.** Each community lives on a host its owner chose, and that host
  can read its channels. See [SimpleX transport and trust](/guide/concepts/transport-and-trust/#what-the-host-can-see).

## Next

- Run your own community: [Installing zaun-host](/guide/host/installing/).
- Add bots to it: [Installing bots on a host](/guide/bots/installing/).
- Build an app of your own like Zaun Web: [Installing zaun-client](/guide/client/installation/).
