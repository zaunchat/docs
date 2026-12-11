---
title: "TypeScript bot API (@zaun/bot)"
description: "The @zaun/bot SDK for writing Zaun bots in TypeScript; generated from its source."
sidebar:
  order: 4
---

`@zaun/bot` is the TypeScript SDK for hosted bots. Its source (`sdk/js/src` in
[zaun-bot](https://github.com/zaunchat/zaun-bot)) is the source of this reference, generated with
TypeDoc on every deploy: see **@zaun/bot (TypeScript bots)** in the sidebar, or start at the
[package overview](/reference/js/zaun-bot/readme/). These pages describe 0.9.1. The package is
not on npm yet; the [quick start](/guide/bots/quickstart/) shows how to build it from a checkout.

## The main pieces

| Export | What it does |
|---|---|
| `Client` | the bot. `client.commands.add(builder, execute, { autocomplete, cooldown, botNeeds, roles, check })`, `client.commands.subcommand(path, execute)`, `client.commands.deploy()`; `client.components.add(customId, handler)`, `client.modals.add(customId, handler)`; `client.on(event, listener)`; host APIs as `client.community`, `client.voice`, `client.audio`, `client.presence`, `client.storage`, `client.timers`, `client.http`, `client.log`, `client.config`; `client.user` after `ready`. The entry file ends with `export default client` |
| `Community` and its managers | `client.community.members`, `channels`, `roles`, `bans`, `invites`, `emojis`, `stickers`, `autoModerationRules`; the member cache (0.9 and newer): `members.isBot(id)`, `displayName(id)`, `hasRole(id, roleId)`, `permissionsOf(id)`, `summary(id)`, `forget(id)` |
| `Message`, `GuildMember`, `User`, `Role`, `TextChannel`, `VoiceChannel`, `DMChannel`, … | what events carry; they act on themselves: `message.reply`, `message.react`, `member.send`, `member.roles.add`, `channel.send`, … |
| `SlashCommandBuilder`, `ContextMenuCommandBuilder` | commands, sub-commands and groups, every option type, choices, bounds, autocomplete, localizations, default member permissions |
| `EmbedBuilder` | rich embeds |
| `ButtonBuilder`, `StringSelectMenuBuilder`, `UserSelectMenuBuilder`, `RoleSelectMenuBuilder`, `MentionableSelectMenuBuilder`, `ChannelSelectMenuBuilder`, `ActionRowBuilder` | message components |
| `ContainerBuilder`, `SectionBuilder`, `TextDisplayBuilder`, `SeparatorBuilder`, `MediaGalleryBuilder`, `ThumbnailBuilder`, `FileBuilder` | Components V2 layouts |
| `ModalBuilder`, `LabelBuilder`, `TextInputBuilder`, `RadioGroupBuilder`, `CheckboxGroupBuilder`, `CheckboxBuilder`, `FileUploadBuilder` | modals |
| `ChatInputCommandInteraction`, `UserContextMenuCommandInteraction`, `MessageContextMenuCommandInteraction`, `ButtonInteraction`, `StringSelectMenuInteraction` (and the other selects), `ModalSubmitInteraction`, `AutocompleteInteraction` | what handlers receive: `reply`, `deferReply`, `editReply`, `deleteReply`, `followUp`, `showModal`, `update`, `deferUpdate`, `respond`, `options.get*`, `fields.get*`, `is*()` |
| `Activity` | the bot's activity for `client.presence.set(status, activity?)`: `Activity.playing`, `streaming`, `listening`, `watching`, `competing`, `custom`, with `setDetails`, `setState`, `setStartedAt`, `setEmoji`; custom status text with `client.presence.setStatusText`, `setStatus`, `clearStatus` |
| `Store`, `Scheduler`, `Seen` | storage under a key prefix; timers kept in storage, so they survive a restart; message events delivered twice run once |
| `UserError` | thrown in a handler, answers the invoker privately with its text |
| `ZaunError`, `ZaunAPIError`, `ZaunValidationError`, `HttpError` | refusals from the host (`ZaunAPIError` adds the `method` that refused), limit violations caught before sending, HTTP failures |
| `PermissionFlagsBits`, `Limits` | permission bits and the protocol's limits |
| `@zaun/bot/raw` | the typed wrapper of every host function (`messages.send`, `roles.create`, …), taking and returning plain records, for a call the objects lack |

See the guide's [Bots](/guide/bots/quickstart/) pages for usage,
[TypeScript or Rust?](/guide/bots/typescript-or-rust/) for the rules specific to TypeScript, and
[Upgrading from 0.7](/guide/bots/upgrading/) if your bot uses the older `Bot` API.

:::note
If **@zaun/bot (TypeScript bots)** is missing from the sidebar, this build ran without the fetched
sources (a local preview). Run `npm run gen:fetch` and build again.
:::
