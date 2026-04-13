import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import type { ProcessedSpell } from '../types/index.js';
import type { ClassSpellBook } from '../writer/index.js';

// ---------------------------------------------------------------------------
// Template resolution
// ---------------------------------------------------------------------------

/**
 * Maps normalized class names to their subdirectory within assets/templates/.
 * The file naming inside each dir is inconsistent, so we glob for the level suffix.
 */
const TEMPLATE_SUBDIRS: Record<string, string> = {
  barde: 'barde',
  clerc: 'clerc/Cartes remplissables - Clerc Cleresse',
  druide: 'druide/Cartes remplissables - Druide Druidesse',
  ensorceleur: 'ensorceleur',
  magicien: 'magicien',
  occultiste: 'occultiste',
  paladin: 'paladin',
  rodeur: 'rôdeur',
};

function normalizeClassName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// Cache resolved template paths to avoid repeated readdir calls.
const templateCache = new Map<string, string>();

async function resolveTemplate(
  templatesDir: string,
  normalizedClass: string,
  level: number,
): Promise<string | null> {
  const cacheKey = `${normalizedClass}:${level}`;
  if (templateCache.has(cacheKey)) return templateCache.get(cacheKey)!;

  const subdir = TEMPLATE_SUBDIRS[normalizedClass];
  if (!subdir) return null;

  const dirPath = join(templatesDir, subdir);
  let files: string[];
  try {
    files = await readdir(dirPath);
  } catch {
    return null;
  }

  const suffix = `niveau ${level}.pdf`;
  const match = files.find((f) => f.toLowerCase().endsWith(suffix));
  if (!match) return null;

  const templatePath = join(dirPath, match);
  templateCache.set(cacheKey, templatePath);
  return templatePath;
}

// ---------------------------------------------------------------------------
// Filename sanitization
// ---------------------------------------------------------------------------

function sanitizeFilename(s: string): string {
  return s
    .toLowerCase()
    .replace(/[/\\:*?"<>|]/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

// ---------------------------------------------------------------------------
// WinAnsi sanitization
// ---------------------------------------------------------------------------

/**
 * pdf-lib standard fonts use WinAnsi (Latin-1 range). Characters above U+00FF
 * that slip through from the source HTML must be mapped to ASCII equivalents
 * before being written into form fields, otherwise pdf-lib throws.
 */
function sanitizeForWinAnsi(s: string): string {
  return (
    s
      .replace(/\u2022/g, '*') // BULLET → *
      .replace(/[\u2013\u2212]/g, '-') // EN DASH / MINUS SIGN → -
      .replace(/\u2014/g, '--') // EM DASH → --
      .replace(/[\u2018\u2019]/g, "'") // curly apostrophes → '
      .replace(/[\u201C\u201D]/g, '"') // curly quotes → "
      .replace(/\u2026/g, '...') // ELLIPSIS → ...
      // Strip any remaining characters above Latin-1 (U+00FF)
      .replace(/[^\x00-\xFF]/g, '?')
  );
}

// ---------------------------------------------------------------------------
// Description padding
// ---------------------------------------------------------------------------

/**
 * Pad a short description with non-breaking spaces so the PDF field auto-sizer
 * uses a consistent font size. Regular newlines would create visible blank lines;
 * \u00A0 wraps invisibly, filling the remaining area without visible gaps.
 */
function padDescription(text: string, targetLength = 600): string {
  if (text.length >= targetLength) return text;
  return text + '\u00A0'.repeat(targetLength - text.length);
}

// ---------------------------------------------------------------------------
// PDF card filling
// ---------------------------------------------------------------------------

async function fillOneCard(spell: ProcessedSpell, templatePath: string): Promise<Uint8Array> {
  const templateBytes = await readFile(templatePath);
  const doc = await PDFDocument.load(templateBytes);
  const form = doc.getForm();

  const set = (fieldName: string, value: string) => {
    try {
      form.getTextField(fieldName).setText(sanitizeForWinAnsi(value));
    } catch {
      // Field absent in this template variant — skip silently.
    }
  };

  set('Texte1', padDescription(spell.displayDescription));
  set('Texte2', spell.displayName);
  set('Texte4', spell.school.toLowerCase());
  set('Texte5', spell.shortDuration);
  set('Texte6', spell.shortCastingTime);
  // Texte7 is a duplicate of Texte9 — leave blank.
  set('Texte8', spell.shortRange);
  set('Texte9', spell.componentsShort);

  form.flatten();

  return doc.save();
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function generateSpellCards(
  book: ClassSpellBook,
  templatesDir: string,
  outputDir: string,
): Promise<void> {
  const normalizedClass = normalizeClassName(book.class);
  const classOutputDir = join(outputDir, normalizedClass);
  await mkdir(classOutputDir, { recursive: true });

  for (const [levelKey, spells] of Object.entries(book.spells)) {
    const level = Number(levelKey);
    const templatePath = await resolveTemplate(templatesDir, normalizedClass, level);

    if (!templatePath) {
      console.warn(
        `No template for "${book.class}" level ${level} — skipping ${spells.length} spell(s).`,
      );
      continue;
    }

    await Promise.all(
      spells.map(async (spell) => {
        const bytes = await fillOneCard(spell, templatePath);

        let base = `${normalizedClass}-${level} ${sanitizeFilename(spell.name)}`;
        if (spell.part) base += ` ${spell.part.index}-${spell.part.total}`;

        await writeFile(join(classOutputDir, `${base}.pdf`), bytes);
      }),
    );
  }
}
