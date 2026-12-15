# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Delegated: Next.js (App Router), TypeScript, Tailwind CSS, next-intl, static JSON car data, deployed on Vercel. Rationale in BRIEF.md.

## Users

Primary: portfolio reviewers (recruiters, hiring managers, engineers) judging the work quickly, mostly on desktop. Also real drivers in Brazil estimating a trip's fuel and cost, mostly on a phone. Interface in English, Brazilian Portuguese and Spanish.

## Product Purpose

Estimate how much fuel a Brazilian-market car used on a trip, and what it cost. The user picks a car, sets the route, and describes the trip in their own words. Success: a credible, explained estimate in under a minute, and a reviewer convinced of safe AI use, front-end craft, data correctness and product thinking.

## Positioning

Natural-language trip description read by Gemini, but every number comes from official Inmetro consumption figures and deterministic, tested code, shown as an estimate with a range and its method.

## Operating Context

Planning a trip or reviewing one afterwards; often on a phone. Units: km, litres, km/L, R$. Flex cars make the ethanol vs gasoline decision part of everyday use.

## Capabilities and Constraints

- Car search; user-entered km/L when a car has no data.
- Route (openrouteservice, map by MapLibre and OpenFreeMap): origin, destination, up to 10 ordered stops.
- Trip cost, ethanol vs gasoline, compare two cars, trip history in localStorage.
- Free services only, never a paid tier or a card, no login, no database. Gemini and openrouteservice keys server-side; no key in the browser.
- A manual path must work when Gemini or the route service fails.

## Brand Commitments

Visual style: "Roteiro", a printed road map (DESIGN.md, approved 2026-12-14). The trip is a red road on pale land and the form sits along it. Must not look AI-generated. Must not use any real fuel company's or map publisher's brand, colours or logo.

## Evidence on Hand

None yet. No testimonials, usage numbers or partners exist; never fabricate them. Car data must come from Inmetro PBE Veicular tables.

## Product Principles

1. Numbers are earned: every figure traces to a source or the user's input.
2. Honest uncertainty: estimates carry a label and a range.
3. The AI reads, the code counts.
4. Never a dead end: manual input when a service fails.
5. Three languages are equal citizens.

## Accessibility & Inclusion

WCAG 2.2 AA contrast, full keyboard use, reduced motion respected, layouts that absorb longer PT/ES text.
