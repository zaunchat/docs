---
title: "Feedback form (modal)"
description: "A /feedback command that opens a form, thanks the member privately, and posts the result."
sidebar:
  order: 3
---

`/feedback` opens a modal with a short and a paragraph text input. On submit, the bot thanks the member with an ephemeral reply, then posts the feedback as an embed follow-up.

Source: [`examples/rust/feedback-modal`](https://github.com/zaunchat/zaun-bot/tree/main/examples/rust/feedback-modal) in zaun-bot.

## The manifest

```toml title="zaun-bot.toml"
app_id = "org.zaun.examples.feedback"
version = "0.1.0"
name = "Feedback"
description = "A /feedback form using a modal."
permissions = ["VIEW_CHANNEL", "SEND_MESSAGES", "EMBED_LINKS"]

[capabilities]
```

## The code

```rust title="src/lib.rs"
//! `/feedback` opens a form; the answer is thanked privately and posted to the channel.

use zaun_bot::prelude::*;

#[derive(Default)]
struct Feedback;

impl Bot for Feedback {
    fn commands(&mut self, _: &Config) -> Vec<ApplicationCommand> {
        vec![SlashCommand::new("feedback", "Send feedback to the moderators").build()]
    }

    fn on_command(&mut self, ctx: Context, _: CommandData) {
        let modal = Modal::new("feedback", "Feedback")
            .input("Subject", TextInput::short("subject").length(1, 80))
            .input(
                "What should we know?",
                TextInput::paragraph("body")
                    .length(10, 2000)
                    .placeholder("Be specific"),
            );
        let _ = ctx.show_modal(modal);
    }

    fn on_modal(&mut self, ctx: Context, modal: ModalData) {
        let subject = modal.text("subject").unwrap_or("(none)");
        let body = modal.text("body").unwrap_or_default();
        let _ = ctx.reply_ephemeral("Thanks — your feedback was posted.");
        let card = EmbedBuilder::new()
            .title(format!("Feedback: {subject}"))
            .description(body)
            .footer(format!("from {}", ctx.member.display_name));
        let _ = ctx.followup(card);
    }
}

export_bot!(Feedback);
```

## How it works

- `on_command` answers with `ctx.show_modal(..)`, which counts as the first response.
- The host checks the submission against the modal (lengths, required inputs) before `on_modal` runs.
- `on_modal` answers with an ephemeral reply only the member sees, then a public follow-up embed.

## Run it

```sh
git clone https://github.com/zaunchat/zaun-bot && cd zaun-bot/examples/rust/feedback-modal
zbot build && zbot pack --unsigned
zaun-host bot install --community <ID> *.zbot   # on a host with allow_unsigned = true
```
