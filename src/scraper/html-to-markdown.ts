import * as cheerio from 'cheerio';
import type { AnyNode, Element, Text } from 'domhandler';

function nodeToMd(node: AnyNode): string {
  if (node.type === 'text') {
    // Collapse HTML whitespace (newlines + indentation from source formatting → single space)
    return (node as Text).data?.replace(/\s+/g, ' ') ?? '';
  }

  if (node.type !== 'tag') return '';

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const inner = () => el.children.map(nodeToMd).join('');

  switch (tag) {
    case 'br':
      return '\n';
    case 'strong':
    case 'b': {
      const content = inner().trim();
      return content ? `**${content}**` : '';
    }
    case 'em':
    case 'i': {
      const content = inner().trim();
      return content ? `*${content}*` : '';
    }
    case 'ul':
    case 'ol':
      return `\n${inner()}\n`;
    case 'li':
      return `- ${inner().trim()}\n`;
    case 'p':
      return `${inner()}\n\n`;
    case 'table':
      return tableToMd(el);
    case 'thead':
    case 'tbody':
    case 'tfoot':
      return inner();
    case 'tr':
    case 'td':
    case 'th':
      // handled inside tableToMd; if encountered outside, just return text
      return inner();
    default:
      return inner();
  }
}

function tableToMd(table: Element): string {
  const rows: string[][] = [];

  function collectRows(node: AnyNode): void {
    if (node.type !== 'tag') return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (tag === 'tr') {
      const cells = el.children
        .filter(
          (c): c is Element =>
            c.type === 'tag' && ['td', 'th'].includes((c as Element).tagName.toLowerCase()),
        )
        .map((c) => c.children.map(nodeToMd).join('').trim());
      if (cells.length > 0) rows.push(cells);
    } else {
      el.children.forEach(collectRows);
    }
  }

  table.children.forEach(collectRows);

  if (rows.length === 0) return '';

  const colCount = Math.max(...rows.map((r) => r.length));
  const pad = (row: string[]) => {
    const padded = [...row];
    while (padded.length < colCount) padded.push('');
    return padded;
  };

  const lines = [
    `| ${pad(rows[0]).join(' | ')} |`,
    `| ${Array(colCount).fill('---').join(' | ')} |`,
    ...rows.slice(1).map((row) => `| ${pad(row).join(' | ')} |`),
  ];

  return `\n\n${lines.join('\n')}\n\n`;
}

export function htmlToMarkdown(html: string): string {
  const $ = cheerio.load(`<div id="md-root">${html}</div>`);
  const result = $('#md-root')
    .contents()
    .toArray()
    .map(nodeToMd)
    .join('');
  return result.replace(/\n{3,}/g, '\n\n').trim();
}
