---
title: "Typing indicators"
description: "Each channel decides how typing shows: with names, anonymously as a count, or not at all."
sidebar:
  order: 5
---

While a member writes, their app tells the host they are typing, and the host passes it on to the
others in the channel. How it is passed on is a **per-channel setting**, `typing`, which anyone
with `MANAGE_CHANNELS` can change:

| Mode | What others see |
|---|---|
| `named` (default) | who is typing: "Ada and Bea are typing…" |
| `anonymous` | only how many: "Someone is typing…", "2 people are typing…", "Several people are typing…" |
| `off` | nothing; apps don't even send typing signals there |

## Anonymous, precisely

- The host never puts member ids in an anonymous channel's typing event; apps and bots get only a
  count.
- The count is capped at **1, 2 or 3**, where 3 means "three or more": an exact number would add
  little and could help someone work out who is typing in a larger channel.
- Your own typing is never counted in what you see.
- In a very small channel, "someone is typing" can still give a person away. Anonymous typing hides
  names; it can't hide that someone is there.

## Off

The host drops typing signals in an `off` channel, and well-behaved apps stop sending them. Use it
for announcement channels or anywhere typing would be noise.

Direct messages with bots always use `named` typing: there are only two people in them.

Categories don't pass the setting down; set it on each channel. Bots subscribed to typing events get
the same shape as members' apps. For the client API, see [Typing indicators](/guide/client/typing/).
