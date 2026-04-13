# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A CLI tool (no frontend) written in TypeScript that:
1. Scrapes D&D spell data from a remote site
2. Fills pre-existing PDF spell card templates with the scraped data

## Stack

- **Runtime**: Node.js
- **Package manager**: pnpm
- **Language**: TypeScript (`NodeNext` module, compiled to `dist/`)
- **HTML parsing**: `cheerio` (HTML files are provided manually, no HTTP fetching)
- **PDF filling**: `pdf-lib`
- **CLI parsing**: `commander`
- **Testing**: `vitest`
- **Linting/formatting**: ESLint v9 (flat config) + Prettier

## Commands

```bash
pnpm install          # Install dependencies
pnpm build            # Compile TypeScript (tsc → dist/)
pnpm dev              # Run via tsx without compiling
pnpm start            # Run compiled output
pnpm lint             # ESLint (src/)
pnpm format           # Prettier write (src/)
pnpm test             # Vitest (single run)
pnpm test:watch       # Vitest (watch mode)
```

## Architecture

```
src/
  index.ts          # CLI entry point — parses args, orchestrates the pipeline
  scraper/          # Parses spell data from provided HTML (cheerio)
  pdf/              # Loads PDF templates and fills spell card fields
  types/            # Shared TypeScript interfaces (Spell, SpellCard, etc.)
assets/
  html/             # Input HTML files (provided manually)
  templates/        # Source PDF files (one per class or card layout)
output/             # Generated filled PDFs (git-ignored)
```

The main pipeline: CLI args → read HTML file → `parseSpells(html)` → `Spell[]` → `fillSpellCards()` → output PDF.

## PDF Templates

PDF template files live in `assets/templates/`. Each class has its own PDF. The PDF filler module reads a template, fills AcroForm fields (or uses coordinate-based placement if no form fields), and writes to `output/`.
