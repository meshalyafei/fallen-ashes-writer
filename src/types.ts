export type CardType = 'character' | 'event' | 'place' | 'thing';
export type Status = 'idea' | 'draft' | 'done';
export type Reality = 'real' | 'chip' | 'memory';
export type LineStyle = 'solid' | 'dashed' | 'dotted';

export interface Card {
  id: string;
  type: CardType;
  x: number;
  y: number;
  title: string;
  desc: string;          // short description (character, place, thing)
  image?: string;        // data URL (character)
  story?: string;        // rich text HTML (character)
  status?: Status;       // event
  reality?: Reality;     // event
  notes?: string;        // event
  chapter?: number | null;   // event: reading order
  storyOrder?: number | null; // event: world order
  readOrder?: number | null;  // event: order inside its chapter
  timeLabel?: string;    // event: free text time
  mapX?: number | null;  // place (phase 3)
  mapY?: number | null;
  created: number;
  updated: number;
}

export interface LineType {
  id: string;
  builtin?: boolean;
  name: string;          // for builtin: empty -> use translation
  color: string;
  style: LineStyle;
  arrow: boolean;
  from?: CardType[];     // suggested source types
  to?: CardType[];       // suggested target types
}

export interface Link {
  id: string;
  typeId: string;
  source: string;
  target: string;
  label: string;
  note: string;
}

export interface Filters {
  cards: Record<CardType, boolean>;
  lines: Record<string, boolean>;
}

export interface NovelDoc {
  app: 'fallen-ashes';
  schema: 1;
  savedAt: number;
  cards: Card[];
  links: Link[];
  lineTypes: LineType[];
  filters: Filters;
  viewport?: { x: number; y: number; zoom: number };
}

export const CARD_TYPES: CardType[] = ['character', 'event', 'place', 'thing'];
