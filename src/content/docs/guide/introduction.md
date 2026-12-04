---
title: "Introduction"
description: "What these docs cover, who they are for, and how to read them."
sidebar:
  order: 1
---

Welcome! These docs cover the three parts of Zaun you can build with:

| Project | What it is | Language |
|---|---|---|
| [`zaun-host`](https://github.com/zaunchat/zaun-community) | The program that runs a community: channels, roles, permissions, history, voice signalling, bots. | Rust (one binary or a Docker image) |
| [`zaun-client`](https://github.com/zaunchat/zaun-client) | The library apps and bots use to talk to a host. | Rust, and JavaScript/WebAssembly for browsers, Node.js and Bun |
| [`zaun-bot`](https://github.com/zaunchat/zaun-bot) | SDKs for bots that run *inside* a host as sandboxed WebAssembly. | TypeScript and Rust |

## How these docs are organised

- **Guide**: step-by-step pages. Start with
  [What is Zaun?](/guide/what-is-zaun/) and the [quick start](/guide/quick-start/), then follow
  the section you need: running a host, building a client, or writing bots.
- **Examples**: complete, working programs with explanations.
- **Reference**: generated API documentation for every public type and function, plus the
  `zaun-host` command line and configuration.

## What you should know first

- **For a host:** basic command-line use. Docker makes it easiest; building from source needs Rust.
- **For a client or an external bot:** Rust, or JavaScript (async/await, `npm`).
- **For a hosted bot:** TypeScript (`@zaun/bot`, the default in these docs) or Rust. See
  [TypeScript or Rust?](/guide/bots/typescript-or-rust/). If you have written an interactions-based
  bot elsewhere, read [Porting an existing bot](/guide/bots/porting-a-bot/).

:::tip[Status]
Zaun is in alpha. APIs may change before 1.0, nothing is published to crates.io or npm yet (you
build from the Git repositories), and the software has not had a security audit.
:::

## Getting help

Open an issue in the repository the question is about:
[zaun-community](https://github.com/zaunchat/zaun-community/issues),
[zaun-client](https://github.com/zaunchat/zaun-client/issues) or
[zaun-bot](https://github.com/zaunchat/zaun-bot/issues). Found a mistake in the docs? Use
"Edit page" at the bottom of any page.
