import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ProcessedSpell } from '../types/index.js';

export interface ClassSpellBook {
  class: string;
  spells: Record<string, ProcessedSpell[]>;
}

function normalizeClassName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip diacritics
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function groupByClass(spells: ProcessedSpell[]): Map<string, ClassSpellBook> {
  const books = new Map<string, ClassSpellBook>();

  for (const spell of spells) {
    for (const className of spell.classes) {
      if (!books.has(className)) {
        books.set(className, { class: className, spells: {} });
      }
      const book = books.get(className)!;
      const levelKey = String(spell.level);
      if (!book.spells[levelKey]) {
        book.spells[levelKey] = [];
      }
      book.spells[levelKey].push(spell);
    }
  }

  return books;
}

export async function writeClassJsonFiles(spells: ProcessedSpell[], outputDir: string): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  const books = groupByClass(spells);

  await Promise.all(
    Array.from(books.entries()).map(async ([className, book]) => {
      const filename = `${normalizeClassName(className)}.json`;
      const filepath = join(outputDir, filename);
      await writeFile(filepath, JSON.stringify(book, null, 2), 'utf-8');
    }),
  );
}
