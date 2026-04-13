import { readFileSync } from 'node:fs';
import { Command } from 'commander';
import { parseSpells } from './scraper/index.js';
import { fillSpellCards } from './pdf/index.js';
import { writeClassJsonFiles } from './writer/index.js';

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
    const classCount = new Set(spells.flatMap((s) => s.classes)).size;
    console.log(`Parsed ${spells.length} spells across ${classCount} classes.`);
    await writeClassJsonFiles(spells, options.output);
    console.log(`JSON files written to ${options.output}`);
  });

program
  .command('generate')
  .description('Fill spell card PDFs from a class JSON file')
  .requiredOption('-i, --input <path>', 'Path to the class JSON file')
  .requiredOption('-t, --template <path>', 'Path to the PDF template file')
  .requiredOption('-o, --output <path>', 'Output path for the filled PDF')
  .action(async (options) => {
    const { spells } = JSON.parse(readFileSync(options.input, 'utf-8'));
    const allSpells = Object.values(spells).flat() as Parameters<typeof fillSpellCards>[0];
    await fillSpellCards(allSpells, options.template, options.output);
    console.log(`Done! Output written to ${options.output}`);
  });

program.parse();
