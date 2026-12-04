---
title: "Modals"
description: "Open a form from a command or a button, and read what the member submitted."
sidebar:
  order: 7
---

A modal is a form the client shows over the conversation. Open one in answer to a command or a
component click, with `ctx.show_modal(..)`.

```rust
let modal = Modal::new("report", "Report a problem")
    .text("Tell us what happened. Moderators will read it.")
    .input("Summary", TextInput::short("summary").length(5, 80))
    .input("Details", TextInput::paragraph("details").required(false))
    .select("Area", Select::strings("area", &[("Chat", "chat"), ("Voice", "voice")]));
ctx.show_modal(modal)?;
```

A modal has a `custom_id`, a title (≤ 45 characters) and 1–5 top-level items: **labels**, each
wrapping one input (text input, select, radio group, checkbox group, checkbox or file upload), and
text displays.

## Reading the submission

```rust
fn on_modal(&mut self, ctx: Context, modal: ModalData) {
    let summary = modal.text("summary").unwrap_or_default();
    let details = modal.text("details").unwrap_or("(none)");
    let _ = ctx.reply_ephemeral(format!("Thanks! We got: {summary}"));
}
```

A text input gives its text; a checkbox gives `"true"` or `"false"`; selects, radio and checkbox
groups give their chosen values; a file upload gives attachment ids.

## What the host checks

The host checks every submission against the modal it showed: required inputs present, lengths and
counts in bounds, choices among the options. A modal can be submitted **once**, by the member it was
shown to, within 15 minutes.

## Resulting code

See the [feedback form example](/examples/feedback-modal/).
