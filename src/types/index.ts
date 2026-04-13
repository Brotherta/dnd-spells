export interface Spell {
  name: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  description: string;
  classes: string[];
}

export interface ProcessedSpell extends Spell {
  /** Uppercase name, with "[i/N]" suffix when split */
  displayName: string;
  /** e.g. "Action", "Bonus", "Réaction", "1 min/Rituel" */
  shortCastingTime: string;
  /** e.g. "perso", "18m", "contact" */
  shortRange: string;
  /** e.g. "conc. 1min", "1h", "dissipation" */
  shortDuration: string;
  /** Components without material description, e.g. "V, S, M" */
  componentsShort: string;
  /** Material component description, e.g. "un peu de maquillage", or "" */
  material: string;
  /** Plain text for the PDF description field (markdown stripped, material appended on last part) */
  displayDescription: string;
  /** Only present when the spell was split across multiple cards */
  part?: { index: number; total: number };
}
