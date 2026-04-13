import { readFileSync } from 'node:fs';
import { Command } from 'commander';
import { parseSpells } from './scraper/index.js';
import { processSpells } from './processor/index.js';
import { generateSpellCards } from './pdf/index.js';
import { writeClassJsonFiles } from './writer/index.js';
import type { ClassSpellBook } from './writer/index.js';
import { generateChecklist } from './excel/index.js';

const program = new Command();

program
  .name('dnd-spells')
  .description('Parse D&D spells from HTML and fill PDF spell cards')
  .version('0.1.0');

program
  .command('parse')
  .description('Parse spells from an HTML file and write one JSON per class')
  .requiredOption('-i, --input <path>', 'Path to the HTML file containing spell data')
  .requiredOption('-o, --output <dir>', 'Output directory for the JSON files')
  .action(async (options) => {
    const html = readFileSync(options.input, 'utf-8');
    const spells = parseSpells(html);
    const processed = processSpells(spells);
    const classCount = new Set(spells.flatMap((s) => s.classes)).size;
    console.log(`Parsed ${spells.length} raw spells → ${processed.length} cards across ${classCount} classes.`);
    await writeClassJsonFiles(processed, options.output);
    console.log(`JSON files written to ${options.output}`);
  });

program
  .command('generate')
  .description('Fill spell card PDFs from a class JSON file')
  .requiredOption('-i, --input <path>', 'Path to the class JSON file')
  .requiredOption('-t, --templates <dir>', 'Root directory of PDF templates (assets/templates/)')
  .requiredOption('-o, --output <dir>', 'Output directory for the generated PDFs')
  .action(async (options) => {
    const book = JSON.parse(readFileSync(options.input, 'utf-8')) as ClassSpellBook;
    await generateSpellCards(book, options.templates, options.output);
    const total = Object.values(book.spells).reduce((n, arr) => n + arr.length, 0);
    console.log(`Done! ${total} PDF(s) written to ${options.output}`);
  });

program
  .command('list')
  .description('Generate an Excel checklist of all spells grouped by class and level')
  .requiredOption('-i, --input <dir>', 'Directory containing the class JSON files')
  .requiredOption('-o, --output <path>', 'Output path for the Excel file (.xlsx)')
  .action(async (options) => {
    await generateChecklist(options.input, options.output);
    console.log(`Checklist written to ${options.output}`);
  });

program.parse();
