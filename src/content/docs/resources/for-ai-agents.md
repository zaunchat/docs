---
title: "Using these docs with AI"
description: "Machine-readable versions of these docs for AI assistants, coding agents and tools."
sidebar:
  order: 4
---

These docs are built to be read by people and by AI tools alike.

| What | Where |
|---|---|
| An index of every page, as Markdown links ([llmstxt.org](https://llmstxt.org) format) | [`/llms.txt`](/llms.txt) |
| Every page in one plain-text file | [`/llms-full.txt`](/llms-full.txt) |
| Any page as Markdown | add `.md` to its path, e.g. [`/guide/bots/quickstart.md`](/guide/bots/quickstart.md), or use "View as Markdown" under each title |
| A JSON list of pages (title, section, description, URLs) | [`/api/index.json`](/api/index.json) |
| The Rust API as Markdown, one page per item | under [`/reference/rust/`](/reference/rust/) |
| The full rustdoc HTML | under `/api/rust/<crate>/` |
| A sitemap | `/sitemap-index.xml` |

## Tips for agents

- Start from `llms.txt`, then fetch only the pages you need as `.md`; `llms-full.txt` is large.
- The guide explains *how*; the reference lists *everything*. For exact signatures, prefer the
  reference pages.
- Code samples come in Rust and JavaScript; both appear in the Markdown, each under its own label.
- These docs describe the `main` branches of `zaun-community`, `zaun-client` and `zaun-bot`. Features
  in progress are listed in [Coming soon](/resources/coming-soon/) only.
- `zaun-client` and `zaun-bot` each have an `AGENTS.md` with build, test and contribution rules for
  coding agents.
