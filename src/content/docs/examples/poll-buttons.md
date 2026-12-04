---
title: "Poll with buttons"
description: "A yes/no poll whose buttons update the vote counts in place."
sidebar:
  order: 2
---

`/poll question` posts an embed with two buttons. Each click updates the same message with `update_message`, so the counts change in place.

Source: [`examples/rust/poll-buttons`](https://github.com/zaunchat/zaun-bot/tree/main/examples/rust/poll-buttons) in zaun-bot.

## The manifest

```toml title="zaun-bot.toml"
app_id = "org.zaun.examples.poll"
version = "0.1.0"
name = "Poll"
description = "Yes/no polls with buttons."
permissions = ["VIEW_CHANNEL", "SEND_MESSAGES", "EMBED_LINKS"]

[capabilities]
```

## The code

```rust title="src/lib.rs"
//! `/poll question` posts a yes/no poll; buttons update the counts in place.
//!
//! Votes live in the instance (lost on restart); a real bot would use `zaun_bot::storage`.

use std::collections::HashMap;

use zaun_bot::prelude::*;
use zaun_bot::types::OptionKind;

#[derive(Default)]
struct Poll {
    /// Keyed by the poll's question: `(yes, no)` voters.
    votes: HashMap<String, (Vec<String>, Vec<String>)>,
}

fn render(question: &str, yes: usize, no: usize) -> Reply {
    Reply::new()
        .embed(
            EmbedBuilder::new()
                .title(question)
                .field("Yes", yes.to_string(), true)
                .field("No", no.to_string(), true),
        )
        .row(ActionRow::buttons([
            Button::success(format!("yes:{question}"), "Yes").emoji("👍"),
            Button::danger(format!("no:{question}"), "No").emoji("👎"),
        ]))
}

impl Bot for Poll {
    fn commands(&mut self, _: &Config) -> Vec<ApplicationCommand> {
        let question = CommandOptionBuilder::new(OptionKind::String, "question", "What to ask")
            .required()
            .length(1, 80);
        vec![
            SlashCommand::new("poll", "Start a yes/no poll")
                .option(question)
                .build(),
        ]
    }

    fn on_command(&mut self, ctx: Context, command: CommandData) {
        let Some(question) = command.str("question") else {
            return;
        };
        self.votes.entry(question.to_owned()).or_default();
        let _ = ctx.reply(render(question, 0, 0));
    }

    fn on_component(&mut self, ctx: Context, component: ComponentData) {
        let Some((choice, question)) = component.custom_id.split_once(':') else {
            return;
        };
        let (yes, no) = self.votes.entry(question.to_owned()).or_default();
        let voter = ctx.member.member_id.clone();
        yes.retain(|m| *m != voter);
        no.retain(|m| *m != voter);
        if choice == "yes" {
            yes.push(voter)
        } else {
            no.push(voter)
        }
        let (y, n) = (yes.len(), no.len());
        let _ = ctx.update_message(render(question, y, n));
    }
}

export_bot!(Poll);
```

## How it works

- The poll is an embed plus one action row of a success and a danger button.
- Each button's `custom_id` carries the vote and the question (`yes:<question>`), so the bot knows which poll a click belongs to.
- `on_component` records the voter (moving their vote if they change their mind) and answers with `ctx.update_message(render(..))`.
- Votes live in the instance and are lost on restart. A real bot would keep them in [storage](/guide/bots/storage-timers-http/).

## Run it

```sh
git clone https://github.com/zaunchat/zaun-bot && cd zaun-bot/examples/rust/poll-buttons
zbot build && zbot pack --unsigned
zaun-host bot install --community <ID> *.zbot   # on a host with allow_unsigned = true
```
