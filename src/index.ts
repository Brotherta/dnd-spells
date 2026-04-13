import { readFileSync } from 'node:fs';
import { Command } from 'commander';
import { parseSpells } from './scraper/index.js';
import { fillSpellCards } from './pdf/index.js';

const program = new Command();

program
  .name('dnd-spells')
  .description('Parse D&D spells from HTML and fill PDF spell cards')
  .version('0.1.0');

program
  .command('generate')
  .description('Parse spells from an HTML file and fill spell card PDFs')
  .requiredOption('-i, --input <path>', 'Path to the HTML file containing spell data')
  .requiredOption('-t, --template <path>', 'Path to the PDF template file')
  .requiredOption('-o, --output <path>', 'Output path for the filled PDF')
  .action((options) => {
    const html = readFileSync(options.input, 'utf-8');
    const spells = parseSpells(html);
    console.log(`Found ${spells.length} spells. Filling PDF...`);
    fillSpellCards(spells, options.template, options.output).then(() => {
      console.log(`Done! Output written to ${options.output}`);
    });
  });

program.parse();
