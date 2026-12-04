---
title: "Options and autocomplete"
description: "Command option types, choices, bounds, reading values, and suggesting values as members type."
sidebar:
  order: 4
---

## Option types

| `type` | Kind | Value the bot receives |
|---|---|---|
| 3 | string | `OptionValue::Text` |
| 4 | integer (\|x\| < 2^53) | `OptionValue::Integer` |
| 5 | boolean | `OptionValue::Boolean` |
| 6 | user | `OptionValue::Id`, plus the member in `resolved.members` |
| 7 | channel | `OptionValue::Id`, plus `resolved.channels` |
| 8 | role | `OptionValue::Id`, plus `resolved.roles` |
| 9 | mentionable | `OptionValue::Id`, plus a member or role in `resolved` |
| 10 | number | `OptionValue::Number` |
| 11 | attachment | `OptionValue::Id`, plus `resolved.attachments` |

Types 1 and 2 are sub-commands and groups ([Slash commands](/guide/bots/slash-commands/)).

Per option: `required` (required options come first), up to 25 `choices` (string, integer,
number), `min_value`/`max_value`, `min_length`/`max_length` (0–6 000), `channel_types`,
`autocomplete` (not together with choices), and localized names and descriptions.

:::tip[The host validates for you]
Values are checked **before** the bot sees them: types, choices, bounds and required options. A bot
never receives an integer out of range or a missing required option.
:::

## Reading values

The `Options` trait reads options by name:

```rust
let what = cmd.str("what").unwrap_or_default();
let minutes = cmd.int("minutes").unwrap_or(5);
let loud = cmd.bool("loud").unwrap_or(false);
```

## Autocomplete

Mark an option `.autocomplete()`, then return suggestions from `on_autocomplete` while the member
types. The runtime answers with them (at most 25).

```rust
use zaun_bot::prelude::*;
use zaun_bot::types::OptionKind;

#[derive(Default)]
struct Weather;

impl Bot for Weather {
    fn commands(&mut self, _: &Config) -> Vec<ApplicationCommand> {
        let city = CommandOptionBuilder::new(OptionKind::String, "city", "Which city")
            .required()
            .autocomplete();
        vec![SlashCommand::new("weather", "Today's weather").option(city).build()]
    }

    fn on_autocomplete(&mut self, _: Context, cmd: CommandData) -> Vec<Choice> {
        let typed = cmd.str("city").unwrap_or_default().to_lowercase();
        ["Berlin", "Cairo", "Lagos", "Lima"]
            .into_iter()
            .filter(|c| c.to_lowercase().starts_with(&typed))
            .map(|c| text_choice(c, c))
            .collect()
    }

    fn on_command(&mut self, ctx: Context, cmd: CommandData) {
        let city = cmd.str("city").unwrap_or("?");
        let _ = ctx.reply(EmbedBuilder::new().title(format!("Weather in {city}")).description("☀️ 24 °C"));
    }
}

export_bot!(Weather);
```

During autocomplete the focused option holds what was typed so far, unvalidated.
