---
title: "TypeScript or Rust?"
description: "Both SDKs build the same kind of bot. How they differ in size, speed and the few TypeScript-specific rules."
sidebar:
  order: 3
---

`@zaun/bot` (TypeScript) and the `zaun-bot` crate (Rust) are two SDKs for the same thing: a
WebAssembly component the host runs in its sandbox, with the same commands, components, modals,
events, direct messages, voice, storage, timers and HTTP. Both are at 0.9.1 and use the same
object style: events carry messages, members and channels that act on themselves. The manifest,
`zbot pack`, signing and installing are identical. These docs show TypeScript first.

| | TypeScript (`@zaun/bot`) | Rust (`zaun-bot`) |
|---|---|---|
| API style | a `Client` with `client.commands`, `client.components`, `client.modals` and `client.on(event, …)`; builder classes (`SlashCommandBuilder`, `ButtonBuilder`); interaction objects (`interaction.reply`) | an `EventHandler` trait with one method per event, `Create*` builders (`CreateCommand`, `CreateButton`); interaction objects (`cmd.reply(..)?`) |
| Requirements | Node.js 22 or newer | Rust 1.95 or newer, the `wasm32-wasip2` target |
| Getting the SDK | not on npm yet: build it from a zaun-bot checkout ([quick start](/guide/bots/quickstart/)) | a git dependency pinned to the tag `v0.9.1` |
| Build | `zbot build`: esbuild bundles `src/index.ts`, jco makes the component | `zbot build`: `cargo build --release --target wasm32-wasip2` |
| Package size | about **24 MB** (the JavaScript engine is inside) | about **75–300 KB** |
| First load on a host | about **10–15 s** to compile, then cached | well under a second |
| A warm call | tens of microseconds (about 22 µs) | under a microsecond (about 0.4 µs) |
| Errors | a host refusal rejects with `ZaunAPIError` (a `ZaunError` with `code`, `detail`, `retryAfterMs`, `method`) | `Result<_, HostError>` on each call; handlers return `Result` |

Either is fast enough for chat: a call is a tiny part of what a member waits for. Choose
TypeScript if you know JavaScript, Rust if you want the smallest, fastest package. Until
`@zaun/bot` is on npm, Rust is the easier choice for a bot you want to publish.

## Rules that are specific to TypeScript

- **No `setTimeout` or `setInterval`.** Nothing runs between calls, so they never fire. Use
  `client.timers.after(ms, tag)` or `client.timers.every(ms, tag)` and listen with
  `client.on('timer', …)`. A `Scheduler` keeps its timers in storage, so they survive a restart.
- **Autocomplete answers synchronously.** Call `interaction.respond(choices)` before the
  handler's first `await`: the choices are taken when the handler returns.
- **Async is fine otherwise.** Host calls are synchronous, so awaiting them (or promises that are
  already resolved) completes inside the same call.
- **No `fetch`.** Use `client.http.fetch(url, options)`, which goes only to hosts in the bot's
  `network` grant.
- **The entry exports the client.** End `src/index.ts` with `export default client;`.
  `zbot build` exports the functions the host calls from it.
- Builders check the limits (custom ids ≤ 100 bytes, ≤ 5 buttons per row, modal titles ≤ 45, …)
  and throw `ZaunValidationError` before anything reaches the host.

## Reference

- [`@zaun/bot` API](/reference/js/zaun-bot/readme/) (generated from the TypeScript source)
- [`zaun-bot` crate](/reference/rust/zaun-bot/) (generated from rustdoc)
- [Bot WIT interface](/reference/wit/), which both SDKs wrap
- [Upgrading from 0.7](/guide/bots/upgrading/), if your bot uses the older API
