---
title: "Slash commands"
description: "Register slash, user and message commands, sub-commands and groups, and control who can use them."
sidebar:
  order: 3
---

Three kinds of application command:

| Kind | `type` | Shown as | Builder |
|---|---|---|---|
| Slash command | 1 `CHAT_INPUT` | `/name options…` in the composer | `SlashCommand::new(name, description)` |
| User command | 2 `USER` | Apps → name, on a member | `SlashCommand::user(name)` |
| Message command | 3 `MESSAGE` | Apps → name, on a message | `SlashCommand::message(name)` |

## Registering

Return your commands from `Bot::commands`. The runtime registers them every time the bot starts,
as a bulk overwrite: a command keeps its id as long as its name stays. To change them while running,
call `zaun_bot::commands::set`.

```rust
fn commands(&mut self, _: &Config) -> Vec<ApplicationCommand> {
    vec![
        SlashCommand::new("weather", "Today's weather").build(),
        SlashCommand::user("Show profile").build(),
        SlashCommand::message("Translate").build(),
    ]
}
```

## Sub-commands and groups

```rust
use zaun_bot::prelude::*;

SlashCommand::new("remind", "Reminders")
    .sub_command(
        SubCommand::new("add", "Add a reminder")
            .option(CommandOptionBuilder::string("what", "What to remind").required())
            .option(CommandOptionBuilder::integer("minutes", "In how many minutes").required().range(1.0, 1440.0)),
    )
    .sub_command(SubCommand::new("list", "Your reminders"))
    .build();
```

`on_command` then receives the path in `CommandData.group` and `CommandData.sub_command`.

## Handling a command

```rust
fn on_command(&mut self, ctx: Context, cmd: CommandData) {
    match (cmd.name.as_str(), cmd.sub_command.as_deref()) {
        ("remind", Some("add")) => { /* cmd.str("what"), cmd.int("minutes") */ }
        ("remind", Some("list")) => { /* … */ }
        _ => {}
    }
}
```

## Who can use a command

- Members need `USE_APPLICATION_COMMANDS` (on `@everyone` by default) and `VIEW_CHANNEL`.
- `default_member_permissions(bits)` additionally requires those bits in the channel;
  `default_member_permissions(0)` makes a command owner-only.
- Two bots may register the same name; clients show the bot's name beside each command.

## Limits

100 slash, 15 user and 15 message commands per bot; up to 25 options and 25 choices; names 1–32
characters (slash commands: lowercase letters, digits, `-` and `_`); descriptions 1–100; at most
8 000 characters of text per command.
