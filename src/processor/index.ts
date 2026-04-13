import type { Spell, ProcessedSpell } from '../types/index.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Max plain-text characters per PDF description field. Adjust if needed. */
const MAX_CHARS_PER_CARD = 1350;

// ---------------------------------------------------------------------------
// Abbreviation helpers
// ---------------------------------------------------------------------------

const DURATION_MAP: Record<string, string> = {
  'Instantanée': 'Instantanée',
  '1 round': '1 round',
  '1 minute': '1 min',
  '10 minutes': '10 min',
  '1 heure': '1h',
  '8 heures': '8h',
  '24 heures': '24h',
  '10 jours': '10j',
  '30 jours': '30j',
  "Concentration, jusqu'à 1 minute": 'conc. 1min',
  "Concentration, jusqu'à 10 minutes": 'conc. 10min',
  "Concentration, jusqu'à 1 heure": 'conc. 1h',
  "Concentration, jusqu'à 8 heures": 'conc. 8h',
  "Concentration, jusqu'à 1 jour": 'conc. 1j',
  "Jusqu'à 1 heure": '1h',
  "Jusqu'à 8 heures": '8h',
  "Jusqu'à dissipation": 'dissipation',
  "Jusqu'à dissipation ou déclenchement": 'dissip./déclenc.',
};

export function abbreviateDuration(s: string): string {
  return DURATION_MAP[s] ?? s;
}

const CASTING_MAP: Record<string, string> = {
  'Action': 'Action',
  'Action bonus': 'Bonus',
  '1 minute': '1 min',
  '1 minute ou Rituel': '1 min/Rituel',
  'Action ou Rituel': 'Action/Rituel',
  '10 minutes': '10 min',
  '1 heure': '1h',
  '8 heures': '8h',
  '12 heures': '12h',
  '24 heures': '24h',
};

export function abbreviateCastingTime(s: string): string {
  if (s in CASTING_MAP) return CASTING_MAP[s];
  if (s.startsWith('Réaction')) return 'Réaction';
  // Handle compound forms like "Action (foo) ou 8 heures (bar)"
  if (s.includes(' ou ')) {
    return s
      .split(' ou ')
      .map((part) => {
        // Strip parenthetical notes: "Action (embroussaillement)" → "Action"
        const clean = part.replace(/\s*\([^)]*\)/g, '').trim();
        return CASTING_MAP[clean] ?? clean;
      })
      .join('/');
  }
  return s;
}

export function abbreviateRange(s: string): string {
  const lower = s.toLowerCase();
  if (lower === 'personnelle') return 'perso';
  if (lower === 'contact') return 'contact';
  if (lower === 'vue') return 'vue';
  if (lower === 'illimitée') return 'illimitée';
  if (lower === 'spéciale') return 'spéciale';
  // Remove space before unit: "18 m" → "18m", "1,5 km" → "1,5km"
  return s.replace(/(\d)\s*(km|m)\b/g, '$1$2');
}

// ---------------------------------------------------------------------------
// Components parsing
// ---------------------------------------------------------------------------

export function parseComponents(s: string): { componentsShort: string; material: string } {
  const parenIdx = s.indexOf(' (');
  if (parenIdx === -1) {
    return { componentsShort: s.trim(), material: '' };
  }
  const componentsShort = s.slice(0, parenIdx).trim();
  // Extract content between the outermost parens
  const inner = s.slice(parenIdx + 2);
  const closeIdx = inner.lastIndexOf(')');
  const raw = closeIdx !== -1 ? inner.slice(0, closeIdx) : inner;
  // Collapse HTML whitespace that may have leaked from the source (newlines + indentation)
  const material = raw.replace(/\s+/g, ' ').trim();
  return { componentsShort, material };
}

// ---------------------------------------------------------------------------
// Markdown → plain text
// ---------------------------------------------------------------------------

export function markdownToPlainText(md: string): string {
  return md
    // Bold-italic
    .replace(/\*{3}(.+?)\*{3}/gs, '$1')
    // Bold
    .replace(/\*{2}(.+?)\*{2}/gs, '$1')
    // Italic
    .replace(/\*(.+?)\*/gs, '$1')
    // List items: "- " at start of line → "• "
    .replace(/^- /gm, '• ')
    // Table separator rows (lines that are only |, -, spaces)
    .replace(/^\|[\s\-|]+\|$/gm, '')
    // Clean up blank lines left by removed separator rows
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ---------------------------------------------------------------------------
// Description splitting
// ---------------------------------------------------------------------------

export function splitDescription(text: string, material: string, maxChars = MAX_CHARS_PER_CARD): string[] {
  // Material is always appended to the last part but does not count against the split threshold —
  // the PDF field auto-shrinks, so a few extra characters from the material note are fine.
  if (text.length <= maxChars) {
    return [text];
  }

  const parts: string[] = [];
  let remaining = text;

  while (remaining.length > maxChars) {
    // Try to split at a paragraph break
    let cutAt = remaining.lastIndexOf('\n\n', maxChars);
    // Fall back to sentence end
    if (cutAt <= 0) {
      cutAt = remaining.lastIndexOf('. ', maxChars);
      if (cutAt > 0) cutAt += 1; // include the period
    }
    // Hard cut if no good split point
    if (cutAt <= 0) cutAt = maxChars;

    parts.push(remaining.slice(0, cutAt).trimEnd());
    remaining = remaining.slice(cutAt).trimStart();
  }

  // Last segment — check it still fits (same threshold as other parts)
  if (remaining.length > maxChars) {
    let cutAt = remaining.lastIndexOf('. ', maxChars);
    if (cutAt > 0) cutAt += 1;
    else cutAt = maxChars;
    parts.push(remaining.slice(0, cutAt).trimEnd());
    remaining = remaining.slice(cutAt).trimStart();
  }

  parts.push(remaining);
  return parts;
}

// ---------------------------------------------------------------------------
// Main processing
// ---------------------------------------------------------------------------

function processSpell(spell: Spell): ProcessedSpell[] {
  const { componentsShort, material } = parseComponents(spell.components);
  const shortCastingTime = abbreviateCastingTime(spell.castingTime);
  const shortRange = abbreviateRange(spell.range);
  const shortDuration = abbreviateDuration(spell.duration);
  const plainText = markdownToPlainText(spell.description);
  const parts = splitDescription(plainText, material);
  const total = parts.length;

  const materialSuffix = material ? `\n\nM (${material})` : '';

  return parts.map((partText, i) => {
    const isLast = i === total - 1;
    const isSplit = total > 1;

    let displayDescription = partText;
    if (isSplit && !isLast) displayDescription += '\n\n>> (suite)';
    if (isSplit && i > 0) displayDescription = `(suite) >>\n\n${displayDescription}`;
    if (isLast) displayDescription += materialSuffix;

    const displayName = isSplit
      ? `${spell.name.toUpperCase()} [${i + 1}/${total}]`
      : spell.name.toUpperCase();

    const processed: ProcessedSpell = {
      ...spell,
      displayName,
      shortCastingTime,
      shortRange,
      shortDuration,
      componentsShort,
      material,
      displayDescription,
    };

    if (isSplit) {
      processed.part = { index: i + 1, total };
    }

    return processed;
  });
}

export function processSpells(spells: Spell[]): ProcessedSpell[] {
  return spells.flatMap(processSpell);
}
