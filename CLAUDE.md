# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Goal

Generate an SVG visualization of a project's financing structure. The SVG must be printable at large format (e.g., for presentations) and renderable in the browser. A textual format is preferred so it versions well in Git.

## Technology Decision (from readme.adoc)

- **Output format**: SVG
- **Generation**: JavaScript — either live in the browser or pre-computed via Node.js

No build system exists yet. When implementing, prefer a Node.js setup with a simple script that reads financing data and writes SVG output.

## Data Model

Each financing visualization has **categories**, each with:
- A color
- Optional **parts** (sub-components, e.g., "Mietwohnungen", "Gemeinschaftsflächen")
- **Financing sources**, each with: name, amount (Euro), interest rate range (von/bis in %)

See `readme.adoc` for the full example dataset (Mietwohnungen + Sozialwohnungen 45%).

## Reference

`Vorlage.png` is the visual template that the generated SVG should match.
