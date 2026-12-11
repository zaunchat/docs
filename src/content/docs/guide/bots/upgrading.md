---
title: "Upgrading from 0.7"
description: "What changed in zaun-bot 0.8 (the object style) and 0.9 (the member cache), and the old and new names in TypeScript and Rust."
sidebar:
  order: 90
---

zaun-bot 0.8 made the object style the API of both SDKs: events carry messages, members and
channels that act on themselves, and builders have new names. It is a breaking release for bot
source code. 0.9 added a built-in member cache and changed nothing that breaks. Upgrade straight
to **0.9.1**.

The WIT world did not change in 0.8, and 0.9 only adds an optional export. A bot built with
0.9.1 installs on the same hosts as one built with 0.7: `zbot pack` still writes the oldest world
the bot needs.

## Pin 0.9.1, not 0.9.0

| | Pin |
|---|---|
| Rust | `zaun-bot = { git = "https://github.com/zaunchat/zaun-bot", tag = "v0.9.1" }`, and commit `Cargo.lock` |
| TypeScript | `@zaun/bot` 0.9.1. It is not on npm yet: build it from a `v0.9.1` checkout ([quick start](/guide/bots/quickstart/)) |
| `zbot` | 0.9.1: `cargo install --git https://github.com/zaunchat/zaun-bot --tag v0.9.1 zbot`, or a release download |

In 0.9.0, `export_bot!` breaks native linking, so a Rust bot's own `cargo test` fails. 0.9.1
fixes it. Rust bots need Rust 1.95 or newer; TypeScript bots need Node.js 22 or newer.

## 0.8: the object style

### TypeScript

A bot is a `Client`. `Bot`, `@zaun/bot/classic`, `EventContext` and the old interaction
classes are gone.

| 0.7 | 0.8 and newer |
|---|---|
| `new Bot()` | `new Client()` |
| `bot.command(builder, execute, autocomplete?)` | `client.commands.add(builder, execute, { autocomplete, cooldown, botNeeds, roles, check })` |
| `bot.subcommand(..)` | `client.commands.subcommand('remind add', execute)` (the longest path wins) |
| `bot.component(customId, handler)`, `bot.modal(customId, handler)` | `client.components.add(customId, handler)`, `client.modals.add(customId, handler)` |
| guards chained on a command | the guards object in the third argument (`cooldown`, `botNeeds`, `roles`, `check`) |
| `bot.on(event, listener)` | `client.on(event, listener)`; the events carry objects (`messageCreate` gets a `Message`) |
| `bot.storage`, `bot.timers`, `bot.http`, `bot.presence`, `bot.voice`, `bot.log`, `bot.community` | `client.storage`, `client.timers`, `client.http`, `client.presence`, `client.voice`, `client.log`, `client.community` |
| `bot.me` | `client.user` (after `ready`) |
| `export const { init, onEvent, … } = bot.exports()` | `export default client` (or `client.exports()`) |
| `messages`, `storage`, … imported from `@zaun/bot`, and the `raw` namespace | `@zaun/bot/raw` only; its reads return plain records |
| `@zaun/bot/classic` | removed |
| — | `throw new UserError('…')` answers the invoker privately |

### Rust

A bot implements `EventHandler` instead of `Bot`. Each handler gets `ctx: &Context` and the
event's objects, and returns `Result`, so `?` works on every call.

| 0.7 | 0.8 and newer |
|---|---|
| `impl Bot` with `on_*(&mut self, ctx, ..)` | `impl EventHandler` with `message_create(&mut self, ctx: &Context, ..) -> Result`, … (`Bot` stays as the low-level trait) |
| `on_message_create(ctx, message, is_dm)` | `message_create(ctx, message)`, and `direct_message(ctx, message)` for DMs |
| `on_member_join`, `on_member_leave`, `on_member_ban`, `on_member_unban` | `member_add`, `member_remove`, `ban_add`, `ban_remove` |
| `on_command`, `on_component`, `on_modal`, `on_autocomplete -> Vec<Choice>` | `interaction_create(ctx, Interaction)`: `Command`, `Button`, `Select`, `Modal`, `Autocomplete` (answer with `respond(choices)`) |
| `on_start(&Config)`, `on_config`, `on_timer`, `on_voice_event`, `on_review` | `start(ctx, config)`, `config_update`, `timer(ctx, id, tag)`, `voice_event(ctx, event)`, `review(ctx, item)` |
| an `on_event` override to feed a `Cache` | `before_event(ctx, &event)` (and from 0.9, no cache of your own: see below) |
| `EventContext` | `Context` (also in interaction handlers) |
| the interaction's `Context` | `InteractionContext`, under each interaction object (`cmd.context()`) |
| `ctx.reply(..)`, `ctx.reply_ephemeral(..)` | `cmd.reply(..)`, `cmd.reply(CreateReply::new().content(..).ephemeral(true))` |
| `ctx.defer(bool)`, `followup`, `edit_original`, `delete_original`, `update_message` | `cmd.defer()` / `cmd.defer_ephemeral()`, `follow_up`, `edit_reply`, `delete_reply`, `update` |
| `cmd.str("x")`, `cmd.member("user")`, `cmd.require::<T>("x")` | `cmd.option("x").string()?`, `cmd.option("user").member()?`, `cmd.get::<T>("x")` |
| `command.name`, `sub_command` fields | `cmd.name()`, `cmd.sub_command()`, `cmd.path()` (`"remind add"`) |
| `Reply` (`.ephemeral()`) | `CreateMessage` / `CreateReply` (`.ephemeral(true)`, `.reply_to(id)`) |
| `SlashCommand`, `CommandOptionBuilder`, `SubCommand`, `SubCommandGroup` (and `.build()`) | `CreateCommand`, `CreateCommandOption`, `CreateSubCommand`, `CreateSubCommandGroup` (`commands` returns `Vec<CreateCommand>`) |
| `EmbedBuilder`, `Button`, `ActionRow`, `Select`, `Modal`, `TextInput` | `CreateEmbed`, `CreateButton`, `CreateActionRow`, `CreateSelectMenu`, `CreateModal`, `CreateInputText` |
| `community.member(id)`, `members()`, `members_with_role`, `search_members`, `kick` | `community.members().fetch(id)`, `.list()`, `.with_role(id)`, `.search(..)`, `.kick(..)` |
| `community.channel(id)`, `channels()`, `create_channel` | `community.channels().fetch(id)`, `.fetch_all()`, `.create(..)` |
| `community.role(id)`, `roles()`, `create_role`, `reorder_roles` | `community.roles().fetch(id)`, `.fetch_all()`, `.create(..)`, `.set_positions(..)` |
| `community.create_invite`, `invites(..)` | `community.invites().create(..)`, `.fetch(..)` |
| `community.ban`, `unban` | `community.bans().create(..)`, `.remove(..)` |
| `community.expressions()`, `automod_rules()` | `community.emojis()` / `stickers()`, `community.automod()` |
| `member.add_role`, `remove_role`, `set_display_name` | `member.roles().add(..)`, `.remove(..)`, `member.set_nickname` |
| `member.set_mute`, `set_deaf`, `move_to`, `disconnect` | `member.voice().set_mute(..)`, `set_deaf`, `set_channel`, `disconnect` |
| `message.reactors`, `remove_reaction`, `clear_reactions` | `message.reactions().users(..)`, `.remove(..)`, `.remove_emoji(..)` / `.remove_all()` |
| `channel.history`, `pins`, `bulk_delete`, `message(id)` | `channel.messages().history(..)`, `.pins(..)`, `.bulk_delete(..)`, `.fetch(id)` |
| `zaun_bot::messages`, `community`, `storage`, … (every interface) | `zaun_bot::raw::messages`, `raw::community`, … (only there) |
| routes `\|s, ctx: &Context, cmd: &CommandData\|`; `Framework: Bot` | `\|s, ctx: &Context, cmd: &CommandInteraction\|` (and `&ComponentInteraction`, `&ModalInteraction`, `&AutocompleteInteraction`); `Framework: EventHandler` |
| `BotError`, `HandlerResult` | `Error`, `Result` |
| — | `zaun_bot::testing`, a fake host for native tests |

## 0.9: the member cache

Both SDKs keep a cache of the members a bot has seen, so a bot can tell people from bots, read
a display name or check a role without a cache of its own. Drop a hand-written cache when you
upgrade.

| Need | TypeScript (`client.community.members`) | Rust (`ctx.members()`, `msg.author()`) |
|---|---|---|
| Bot or person | `isBot(id)`, `message.author.bot` | `is_bot(id)`, `msg.author().is_bot()`, `reaction.member().is_bot()` |
| Display name | `displayName(id)` (`null` when unknown) | `display_name(id)` (`None` when unknown) |
| Holds a role | `hasRole(id, roleId)` | `has_role(id, role)`, `msg.author().has_role(role)` |
| What the roles grant (an estimate) | `permissionsOf(id)` | `permissions(id)` |
| What is known, without a host call | `summary(id)` | `summary(id)`, `get(id)` |
| Forget | `forget(id)` | `forget(id)`, `clear()` |
| Size and freshness | `new Client({ cache: { members, memberTtl } })` | `configure(capacity, ttl_ms)` |

What changed in behavior:

- **TypeScript:** `message.author.bot` is now right for a member the bot has not seen yet. In
  0.8 it was `false` for them. `members.fetch(id)` answers from the cache while the copy is
  trusted; `members.fetch(id, { force: true })` asks the host. The cache keeps 5 000 members by
  default (it was 1 000).
- **Both:** a member is trusted for 10 minutes after the host last vouched for it, and at most
  5 000 are kept by default.

Which host you run decides how many calls this takes:

- **zaun-host after 0.11.0** (zaun:bot 1.2) hands the bot each message's author and each
  reaction's member with the event, so these answers make **no host call**.
- **Older hosts** get one lookup per member the bot has not seen, then answer from the cache.
  That lookup needs the `members` capability; without it, an unknown member counts as a person.

`zbot build` 0.9.1 builds the new world for TypeScript bots too, so update `zbot` along with
the SDK.

## More

zaun-bot's own [upgrading guide](https://github.com/zaunchat/zaun-bot/blob/main/docs/upgrading-0.8.md)
has the same tables with a before-and-after example. The
[quick start](/guide/bots/quickstart/) shows a whole 0.9.1 bot in both languages.
