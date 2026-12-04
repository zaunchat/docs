---
title: "Ping (hosted bot)"
description: "The smallest hosted bot: /ping answers pong."
sidebar:
  order: 1
---

The smallest bot there is: one slash command, one reply. It asks only for `VIEW_CHANNEL` and `SEND_MESSAGES`, with no message content, no network and no storage.

Source: [`examples/rust/ping`](https://github.com/zaunchat/zaun-bot/tree/main/examples/rust/ping) in zaun-bot.

## The manifest

```toml title="zaun-bot.toml"
app_id = "org.zaun.examples.ping"
version = "0.1.0"
name = "Ping"
description = "Answers /ping with pong."
permissions = ["VIEW_CHANNEL", "SEND_MESSAGES"]

[capabilities]
# Nothing beyond interactions: no message content, no network, no storage.
```

## The code

```rust title="src/lib.rs"
//! `/ping` → "pong", with the round trip the bot saw.

use zaun_bot::prelude::*;

#[derive(Default)]
struct Ping;

impl Bot for Ping {
    fn commands(&mut self, _: &Config) -> Vec<ApplicationCommand> {
        vec![SlashCommand::new("ping", "Check that the bot is alive").build()]
    }

    fn on_command(&mut self, ctx: Context, command: CommandData) {
        if command.name == "ping"
            && let Err(e) = ctx.reply("pong 🏓")
        {
            log_info!("reply refused: {}", e.code);
        }
    }
}

export_bot!(Ping);
```

## How it works

- `commands` returns one slash command; the runtime registers it every time the bot starts.
- `on_command` answers with `ctx.reply`. A refused reply (for example, the bot lost `SEND_MESSAGES` in that channel) is logged with `log_info!`.

## Run it

```sh
git clone https://github.com/zaunchat/zaun-bot && cd zaun-bot/examples/rust/ping
zbot build && zbot pack --unsigned
zaun-host bot install --community <ID> *.zbot   # on a host with allow_unsigned = true
```
