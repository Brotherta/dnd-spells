# dnd-spells

CLI tool to parse French D&D 5.5 spell data from a local HTML file, fill PDF spell card templates, and generate a printable checklist.

## Requirements

- Node.js 18+
- pnpm

```bash
pnpm install
```

## Workflow

The pipeline runs in three steps: **parse → generate → list**.

---

### 1. Parse — extract spells from HTML

Reads `assets/html/spells.html`, enriches each spell with display-ready fields (abbreviated duration/range/casting time, split long descriptions across multiple cards), and writes one JSON file per class to the output directory.

```bash
pnpm dev parse -i assets/html/spells.html -o output/json
```

Output: `output/json/barde.json`, `output/json/clerc.json`, …

---

### 2. Generate — fill PDF spell cards

Reads a class JSON file, finds the matching PDF template for each spell level, fills the AcroForm fields, and writes one PDF per spell card.

```bash
# Single class
pnpm dev generate -i output/json/barde.json -t assets/templates -o output/pdf

# All classes (bash)
for f in output/json/*.json; do
  pnpm dev generate -i "$f" -t assets/templates -o output/pdf
done
```

Output: `output/pdf/barde/barde-0 amis-faux amis.pdf`, …

Split spells (descriptions too long for one card) produce numbered files:

```
output/pdf/barde/barde-2 détection des pensées 1-2.pdf
output/pdf/barde/barde-2 détection des pensées 2-2.pdf
```

> **Note:** The `Artificer` class has no PDF template and is skipped with a warning.

---

### 3. List — generate a print checklist

Generates a single Excel file with one sheet per class. Each row is a spell with a `☐ / ☑` dropdown in the first column to track what has been printed.

```bash
pnpm dev list -i output/json -o output/checklist.xlsx
```

Output: `output/checklist.xlsx`

Columns per sheet: **Imprimé · Sort · École · Incantation · Portée · Durée · Composantes · Cartes**

The *Cartes* column shows the number of PDF cards when a spell was split across multiple cards.

---

## Project structure

```
assets/
  html/         Place the source HTML file here (spells.html)
  templates/    Per-class PDF templates, one subfolder per class
output/
  json/         Generated class JSON files (parse output)
  pdf/          Generated spell card PDFs (generate output), one folder per class
  checklist.xlsx
src/
  scraper/      HTML → Spell[]
  processor/    Spell[] → ProcessedSpell[] (abbreviations, splitting)
  writer/       ProcessedSpell[] → JSON files
  pdf/          ProcessedSpell[] → filled PDF cards
  excel/        ProcessedSpell[] → Excel checklist
  index.ts      CLI entry point (parse / generate / list)
```

## Development

```bash
pnpm build        # Compile TypeScript
pnpm dev <cmd>    # Run without compiling (tsx)
pnpm test         # Run tests
pnpm lint         # ESLint
pnpm format       # Prettier
```
