import ExcelJS from 'exceljs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ClassSpellBook } from '../writer/index.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const LEVEL_LABEL: Record<number, string> = {
  0: 'Sorts mineurs (niveau 0)',
};

function levelLabel(n: number): string {
  return LEVEL_LABEL[n] ?? `Niveau ${n}`;
}

// ---------------------------------------------------------------------------
// Sheet builder
// ---------------------------------------------------------------------------

const COL_COUNT = 8;

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF4472C4' },
};

const LEVEL_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFD9E1F2' },
};

const ROW_FILL_ALT: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF2F5FB' },
};

function buildSheet(sheet: ExcelJS.Worksheet, book: ClassSpellBook): void {
  // Column definitions
  sheet.columns = [
    { key: 'printed', width: 10 },
    { key: 'name', width: 36 },
    { key: 'school', width: 18 },
    { key: 'castingTime', width: 18 },
    { key: 'range', width: 14 },
    { key: 'duration', width: 30 },
    { key: 'components', width: 38 },
    { key: 'cards', width: 8 },
  ];

  // Header row
  const headers = ['Imprimé', 'Sort', 'École', 'Incantation', 'Portée', 'Durée', 'Composantes', 'Cartes'];
  const headerRow = sheet.addRow(headers);
  headerRow.height = 18;
  headerRow.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: false };
    cell.border = {
      bottom: { style: 'medium', color: { argb: 'FF2F5496' } },
    };
  });
  sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 1 }];

  // Spell rows grouped by level
  const sortedLevels = Object.keys(book.spells)
    .map(Number)
    .sort((a, b) => a - b);

  let altToggle = false;

  for (const level of sortedLevels) {
    const spells = book.spells[String(level)];

    // Level separator
    const sepRow = sheet.addRow([levelLabel(level)]);
    sepRow.height = 16;
    sheet.mergeCells(sepRow.number, 1, sepRow.number, COL_COUNT);
    sepRow.getCell(1).fill = LEVEL_FILL;
    sepRow.getCell(1).font = { bold: true, italic: true, size: 11 };
    sepRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    // Deduplicate split parts — count cards per unique spell name
    const seen = new Map<string, number>();
    for (const spell of spells) {
      seen.set(spell.name, (seen.get(spell.name) ?? 0) + 1);
    }

    altToggle = false;
    for (const [spellName, cardCount] of seen) {
      const spell = spells.find((s) => s.name === spellName)!;
      const row = sheet.addRow({
        printed: '☐',
        name: spell.name,
        school: spell.school,
        castingTime: spell.castingTime,
        range: spell.range,
        duration: spell.duration,
        components: spell.components,
        cards: cardCount > 1 ? cardCount : '',
      });

      row.height = 15;

      const rowFill = altToggle ? ROW_FILL_ALT : undefined;
      altToggle = !altToggle;

      row.eachCell({ includeEmpty: true }, (cell, colNum) => {
        if (rowFill) cell.fill = rowFill;
        cell.alignment = { vertical: 'middle', wrapText: false };

        if (colNum === 1) {
          // Checkbox column: data validation so user can toggle ☐/☑
          cell.dataValidation = {
            type: 'list',
            allowBlank: false,
            formulae: ['"☐,☑"'],
          };
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
          cell.font = { size: 13 };
        }
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function generateChecklist(jsonDir: string, outputPath: string): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'dnd-spells';

  const files = (await readdir(jsonDir))
    .filter((f) => f.endsWith('.json'))
    .sort();

  for (const file of files) {
    const book = JSON.parse(await readFile(join(jsonDir, file), 'utf-8')) as ClassSpellBook;
    const sheet = workbook.addWorksheet(book.class);
    buildSheet(sheet, book);
  }

  await workbook.xlsx.writeFile(outputPath);
}
