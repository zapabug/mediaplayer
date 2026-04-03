---
name: Madstr_tv project context
description: Core product, architecture, enterprise pivot, and current PoC status for Madstr_tv
type: project
---

Madstr_tv is a Nostr-native media player / display board built by the user for their own coffee shop.

## What is built and working (PoC complete as of 2026-04-01)

1. **Content feed** — Nostr npub follows + hashtag relay queries + Instagram/Facebook RSS. Plays on TV automatically. Zero maintenance once configured.
2. **DM message board** — any Nostr user can DM the TV's npub and a message appears on screen. Operational use case: "table 3 needs a coffee" — staff or customers message the display directly.

The TV has its own Nostr identity (npub). Feed curation = who the TV follows. Hashtag queries = community content discovery.

## Target market (now clearly defined)

First market: Nostr-native business owners. Bitcoin cafes, Nostr meetup venues, pleb-run spots. These people already have npubs, already post with hashtags, already understand the DM mechanic. Zero onboarding friction. The user IS this customer.

Non-Nostr owners have a "handoff" problem (who sets up the npub, who manages it) — that is NOT the first market.

## Business model (crystallized 2026-04-01)

Two-layer structure:

**Layer 1 — Display software (open source, free)**
The Vite/React/TS app. Anyone self-hosts. Drives adoption. Acts as a funnel into Layer 2.

**Layer 2 — Managed feed service (paid)**
The user operates Instagram-to-RSS bridge infrastructure themselves. Venues subscribe to get a clean RSS feed for their TV. This is the monetizable moat: Instagram actively kills scrapers, so "we maintain the bridge, you don't" is real value. Revenue = platform cut of NIP-57 zaps + monthly fee for managed RSS feed service.

Key implication: the user is NOT just selling display software. They're selling managed feed infrastructure. Open source display software is a GOOD thing — it expands the user base, makes the feed service more valuable, and lets operators self-host the display while paying for the feed.

## Module pattern (emerging organically)

Two distinct Nostr-native capabilities now exist:
1. Content feed (follows + hashtags + RSS)
2. DM message board

This IS a two-module system. The third module is the question that surfaces the interface pattern.

## Architecture decision space

- Display target: browser kiosk (assumed) — not confirmed
- Hardware: Raspberry Pi assumed — not confirmed
- Instagram bridge tech: unknown — RSSHub self-hosted? Custom scraper? Existing proxy service? NOT yet decided.
- Fallback when bridge is down: not designed — single point of failure risk for every venue
- Legal exposure: running Instagram scrapers commercially — not yet assessed
- Module install story: not solved (Instagram API creds, who installs, etc.) — deferred, not first-market problem

## Open challenges on the Instagram bridge

1. Meta actively kills scrapers. Maintenance burden is unknown — could be weekend hobby or full-time ops.
2. Bridge becomes a dependency for every venue. If it goes dark, every TV loses Instagram content.
3. Legal risk of commercial scraping at scale not yet evaluated.
4. Bridge tech choice not made.

## Current state / next milestone

PoC is done. Business model is clear. The Instagram bridge is the critical path to validate before building the full managed service.

Simplification goal is in play: user wants to simplify the codebase. Open question: is that for themselves (cleaner code) or for an installer (easier setup for a new venue)? Those are different projects.

**Why:** User built this for their own coffee shop. Pivoting from personal tool to B2B SaaS targeting Nostr-native businesses first. Revenue comes from managed feed infrastructure, not display software.
**How to apply:** Don't let ideation expand scope. Push toward validating the Instagram bridge pipeline before designing the full managed service. Any architecture discussion should serve either "get 5 installs" or "validate Instagram -> TV pipeline."
