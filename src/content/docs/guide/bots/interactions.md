---
title: "Interactions and responses"
description: "Replies, ephemeral replies, deferrals, message updates, follow-ups and modals; the 3-second and 15-minute rules."
sidebar:
  order: 5
---

An **interaction** is a member using one of the bot's commands, clicking a component on one of its
messages, typing in an autocomplete option, or submitting its modal.

| `type` | Interaction | Handler |
|---|---|---|
| 2 | application command | `on_command` |
| 3 | message component | `on_component` |
| 4 | autocomplete | `on_autocomplete` (return the choices) |
| 5 | modal submit | `on_modal` |

## The first answer: within 3 seconds

| Callback `type` | `Context` method | Allowed for | Effect |
|---|---|---|---|
| 4 | `reply`, `reply_ephemeral` | command, component, modal | a message in the channel, or one only the invoker sees |
| 5 | `defer(ephemeral)` | command, component, modal | "thinking…", finished later with `edit_original` |
| 6 | `defer_update` | component, modal opened from a component | nothing visible yet |
| 7 | `update_message` | component, modal opened from a component | replaces the clicked message (it must be the bot's) |
| 8 | return from `on_autocomplete` | autocomplete | up to 25 suggestions |
| 9 | `show_modal` | command, component | opens a form |

```rust
fn on_command(&mut self, ctx: Context, cmd: CommandData) {
    let _ = ctx.defer(false);              // "thinking…"
    let result = slow_work(&cmd);
    let _ = ctx.edit_original(result);     // replaces the thinking state
}
```

## After the first answer: 15 minutes

- `ctx.followup(..)`: up to 10 more messages (ephemeral or not);
- `ctx.edit_original(..)`: replace the first answer;
- `ctx.delete_original()`.

If no answer arrives in time, the invoker sees "the bot did not respond". The runtime sends a
deferral by itself at 2.5 s while your handler is still running, so in practice that happens only
when the bot crashes.

## Ephemeral replies

`ctx.reply_ephemeral(..)` reaches only the invoker. It is never stored in the channel and
disappears with the interaction (15 minutes). Use it for confirmations, errors and private results.

## What a handler receives

`Context` carries the interaction id, the channel, the invoker (`ctx.member`), the bot's effective
permissions in the channel, the invoker's locale when known, and for components the message holding
the component. The data comes separately:

- `CommandData`: command id, name, kind, `group`/`sub_command` path, options (validated), `resolved`
  objects, and `target_id` for user and message commands;
- `ComponentData`: `custom_id`, `component_type`, selected `values`, `resolved`;
- `ModalData`: the modal's `custom_id` and each input's value (`modal.text("subject")`).

## Security

Only the bot that received an interaction can answer it: the host checks that the answer comes from
that bot's own connection, so there are no tokens to leak. A click is accepted only if the member can
read the message and the component exists and is enabled; a modal submission only if this member has
that modal open.
