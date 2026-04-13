import * as cheerio from 'cheerio';
import type { Spell } from '../types/index.js';
import { htmlToMarkdown } from './html-to-markdown.js';

const ECOLE_REGEX = /^(.+?)\s+de niveau\s+(\d+)(?:\s*\(([^)]+)\))?$/;

function parseLevel(niveauText: string): number {
  const text = niveauText.trim().toUpperCase();
  if (text === 'SORTS MINEURS') return 0;
  const match = text.match(/NIVEAU\s+(\d+)/);
  return match ? parseInt(match[1], 10) : 0;
}

function parseFieldValue(el: { text(): string }): string {
  const text = el.text();
  const idx = text.indexOf(':');
  return idx >= 0 ? text.slice(idx + 1).trim() : text.trim();
}

export function parseSpells(html: string): Spell[] {
  const $ = cheerio.load(html);
  const spells: Spell[] = [];
  let currentLevel = 0;

  // Walk all direct children of the main column in order
  $('.colL').children().each((_, el) => {
    const $el = $(el);

    if ($el.hasClass('niveau')) {
      currentLevel = parseLevel($el.text());
      return;
    }

    if (!$el.hasClass('bloc')) return;

    const name = $el.find('h1').first().text().trim();
    if (!name) return;

    // Parse school, level, classes from the ecole div
    const ecoleText = $el.find('.ecole').text().trim();
    const ecoleMatch = ecoleText.match(ECOLE_REGEX);
    const school = ecoleMatch ? ecoleMatch[1].trim() : '';
    const level = ecoleMatch ? parseInt(ecoleMatch[2], 10) : currentLevel;
    const classes = ecoleMatch?.[3]
      ? ecoleMatch[3].split(',').map((c) => c.trim()).filter(Boolean)
      : [];

    const castingTime = parseFieldValue($el.find('.time'));
    const range = parseFieldValue($el.find('.range'));
    const components = parseFieldValue($el.find('.comp'));
    const duration = parseFieldValue($el.find('.duree'));

    const descriptionHtml = $el.find('.description').html() ?? '';
    const description = htmlToMarkdown(descriptionHtml);

    spells.push({ name, level, school, castingTime, range, components, duration, description, classes });
  });

  return spells;
}
