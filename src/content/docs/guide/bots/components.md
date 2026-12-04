---
title: "Buttons, selects and layouts"
description: "Message components: buttons, selects, and Components V2 containers, sections and media."
sidebar:
  order: 6
---

Only bots may send components, and **pictures and files
are attachments of the same message, never URLs**: clients never load anything remote to show a
component.

## Buttons and selects (classic layout)

Up to 5 **action rows**; each holds up to 5 buttons or one select.

```rust
Reply::new()
    .content("Pick one")
    .row(ActionRow::buttons([
        Button::primary("a", "Option A"),
        Button::secondary("b", "Option B"),
        Button::link("https://zaun.example/help", "Help"),
    ]))
    .row(ActionRow::select(
        Select::strings("colour", &[("Red", "red"), ("Blue", "blue")]).placeholder("Colour"),
    ));
```

Clicks arrive in `on_component` with the component's `custom_id` (and `values` for selects). Answer
with `ctx.update_message(..)` to change the message in place, `ctx.reply(..)` for a new message, or
`ctx.defer_update()`.

```rust
fn on_component(&mut self, ctx: Context, c: ComponentData) {
    match c.custom_id.as_str() {
        "a" => { let _ = ctx.update_message(Reply::new().content("You picked A")); }
        "colour" => { let _ = ctx.reply_ephemeral(format!("Colour: {}", c.values.join(", "))); }
        _ => {}
    }
}
```

Link buttons take `https://` only, and readers confirm before they open.

## Components V2

`Reply::v2()` (or `Reply::container(..)`) turns on Components V2: the message then has no content or
embeds, and components carry everything. The flag can't be removed later.

```rust
Reply::new().container(
    Container::new()
        .accent(0x5865F2)
        .text("## Release 1.2\nEverything new this week.")
        .separator()
        .section(Section::with_button(&["Read the notes"], Button::primary("notes", "Open")))
        .row(ActionRow::buttons([Button::success("ok", "Got it")])),
);
```

## Reference

| `type` | Component | Where | Key fields and limits |
|---|---|---|---|
| 1 | Action Row | message, container | 1–5 buttons or 1 select |
| 2 | Button | action row, section accessory | styles 1 primary, 2 secondary, 3 success, 4 danger, 5 link; label ≤ 80; emoji; `custom_id` for 1–4 |
| 3 | String Select | action row, modal label | ≤ 25 options; placeholder ≤ 150; min/max values 0–25 |
| 4 | Text Input | modal label | short or paragraph; length 0–4 000 |
| 5–8 | User / Role / Mentionable / Channel Select | action row, modal label | default values; channel types (8) |
| 9 | Section | V2 message, container | 1–3 text displays + a button or thumbnail |
| 10 | Text Display | V2 message, container, section, modal | Markdown; ≤ 4 000 characters per message in all |
| 11 | Thumbnail | section accessory | an image attachment |
| 12 | Media Gallery | V2 message, container | 1–10 attachments |
| 13 | File | V2 message, container | one attachment |
| 14 | Separator | V2 message, container | divider; small or large spacing |
| 17 | Container | V2 message | children 1, 9, 10, 12, 13, 14; accent colour; spoiler |
| 18 | Label | modal | label ≤ 45, description ≤ 100, one input |
| 19 | File Upload | modal label | 0–10 files |
| 21 | Radio Group | modal label | 2–10 options |
| 22 | Checkbox Group | modal label | 1–10 options |
| 23 | Checkbox | modal label | never required |

Totals: classic messages up to 5 action rows; V2 messages up to 40 components counting nested ones.
`custom_id` is 1–100 bytes and unique per message or modal. Premium buttons are not supported.
