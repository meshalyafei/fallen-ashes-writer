import { create } from 'zustand';
import type { Card, CardType, Link, LineType, NovelDoc, Filters } from './types';

export const uid = () =>
  (globalThis.crypto && 'randomUUID' in crypto) ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const BUILTIN_LINES: LineType[] = [
  { id: 'rel', builtin: true, name: '', color: '#c0612b', style: 'solid', arrow: false, from: ['character'], to: ['character'] },
  { id: 'part', builtin: true, name: '', color: '#2d7f90', style: 'dashed', arrow: true, from: ['character'], to: ['event'] },
  { id: 'cause', builtin: true, name: '', color: '#a63d40', style: 'solid', arrow: true, from: ['event'], to: ['event'] },
  { id: 'loc', builtin: true, name: '', color: '#4f7a3a', style: 'dotted', arrow: true, from: ['event'], to: ['place'] },
];
export const BUILTIN_KEYS: Record<string, 'relationship' | 'takesPart' | 'causes' | 'locatedAt'> = {
  rel: 'relationship', part: 'takesPart', cause: 'causes', loc: 'locatedAt',
};
export const CARD_COLORS: Record<CardType, string> = {
  character: '#b8862b', event: '#a63d40', place: '#4f7a3a', thing: '#5b5f9e',
};

export function emptyDoc(): NovelDoc {
  return {
    app: 'fallen-ashes', schema: 1, savedAt: 0,
    cards: [], links: [],
    lineTypes: BUILTIN_LINES.map((l) => ({ ...l })),
    filters: defaultFilters(BUILTIN_LINES),
  };
}
function defaultFilters(lts: LineType[]): Filters {
  return { cards: { character: true, event: true, place: true, thing: true }, lines: Object.fromEntries(lts.map((l) => [l.id, true])) };
}

/** Make sure a loaded doc has every field we expect (protects against old/partial files). */
export function normalizeDoc(raw: any): NovelDoc | null {
  if (!raw || typeof raw !== 'object' || raw.app !== 'fallen-ashes' || !Array.isArray(raw.cards)) return null;
  const d = emptyDoc();
  d.savedAt = Number(raw.savedAt) || 0;
  d.cards = raw.cards.filter((c: any) => c && c.id && c.type);
  const lts: LineType[] = Array.isArray(raw.lineTypes) ? raw.lineTypes : [];
  for (const b of BUILTIN_LINES) if (!lts.find((l) => l.id === b.id)) lts.unshift({ ...b });
  d.lineTypes = lts;
  const ids = new Set(d.cards.map((c) => c.id));
  d.links = (Array.isArray(raw.links) ? raw.links : []).filter((l: any) => l && ids.has(l.source) && ids.has(l.target) && lts.find((t) => t.id === l.typeId));
  const f = defaultFilters(lts);
  if (raw.filters) {
    Object.assign(f.cards, raw.filters.cards || {});
    Object.assign(f.lines, raw.filters.lines || {});
  }
  d.filters = f;
  if (raw.viewport) d.viewport = raw.viewport;
  if (raw.map && typeof raw.map.image === 'string') d.map = { image: raw.map.image, w: Number(raw.map.w) || 1000, h: Number(raw.map.h) || 1000, name: raw.map.name };
  return d;
}

export type View = 'board' | 'timeline' | 'map';
export type SaveStatus = 'saved' | 'saving' | 'browser' | 'error';
export type Selection = { kind: 'card' | 'link'; id: string } | null;

interface State {
  doc: NovelDoc;
  rev: number; // increases on every content change
  lang: 'ar' | 'en';
  theme: 'light' | 'dark';
  selection: Selection;
  fullPage: boolean;
  saveStatus: SaveStatus;
  fileName: string | null;
  needsReconnect: boolean;
  loaded: boolean;
  view: View;
  timeMode: 'story' | 'chapter';
  hideEmptyLanes: boolean;
  journeys: string[];

  set: (p: Partial<State>) => void;
  mutate: (fn: (d: NovelDoc) => NovelDoc) => void;
  replaceDoc: (d: NovelDoc) => void;
  addCard: (type: CardType, x: number, y: number) => string;
  updateCard: (id: string, patch: Partial<Card>) => void;
  deleteCard: (id: string) => void;
  addLink: (l: Omit<Link, 'id'>) => string;
  updateLink: (id: string, patch: Partial<Link>) => void;
  deleteLink: (id: string) => void;
  addLineType: (lt: Omit<LineType, 'id'>) => void;
  updateLineType: (id: string, patch: Partial<LineType>) => void;
  deleteLineType: (id: string) => void;
  setCardFilter: (t: CardType, on: boolean) => void;
  setLineFilter: (id: string, on: boolean) => void;
  onlyLine: (id: string) => void;
  showAll: () => void;
  setEventPlace: (eventId: string, placeId: string | null) => void;
  toggleEventCharacter: (eventId: string, charId: string, on: boolean) => void;
}

const savedPrefs = (() => { try { return JSON.parse(localStorage.getItem('ashes-prefs') || '{}'); } catch { return {}; } })();

export const useStore = create<State>((set, get) => ({
  doc: emptyDoc(),
  rev: 0,
  lang: savedPrefs.lang === 'en' ? 'en' : 'ar',
  theme: savedPrefs.theme === 'dark' ? 'dark' : 'light',
  selection: null,
  fullPage: false,
  saveStatus: 'saved',
  fileName: null,
  needsReconnect: false,
  loaded: false,
  view: ['timeline', 'map'].includes(savedPrefs.view) ? savedPrefs.view : 'board',
  timeMode: savedPrefs.timeMode === 'chapter' ? 'chapter' : 'story',
  hideEmptyLanes: !!savedPrefs.hideEmptyLanes,
  journeys: Array.isArray(savedPrefs.journeys) ? savedPrefs.journeys : [],

  set: (p) => set(p),
  mutate: (fn) => set((s) => ({ doc: fn(s.doc), rev: s.rev + 1 })),
  replaceDoc: (d) => set((s) => ({ doc: d, rev: s.rev + 1, selection: null, fullPage: false })),

  addCard: (type, x, y) => {
    const id = uid();
    const now = Date.now();
    const card: Card = { id, type, x, y, title: '', desc: '', created: now, updated: now };
    if (type === 'character') card.story = '';
    if (type === 'event') Object.assign(card, { status: 'idea', reality: 'real', notes: '', chapter: null, storyOrder: null, timeLabel: '' });
    if (type === 'place') Object.assign(card, { mapX: null, mapY: null });
    get().mutate((d) => ({ ...d, cards: [...d.cards, card], filters: { ...d.filters, cards: { ...d.filters.cards, [type]: true } } }));
    return id;
  },
  updateCard: (id, patch) => get().mutate((d) => ({ ...d, cards: d.cards.map((c) => (c.id === id ? { ...c, ...patch, updated: Date.now() } : c)) })),
  deleteCard: (id) => {
    get().mutate((d) => ({ ...d, cards: d.cards.filter((c) => c.id !== id), links: d.links.filter((l) => l.source !== id && l.target !== id) }));
    const sel = get().selection;
    if (sel?.id === id) set({ selection: null, fullPage: false });
  },
  addLink: (l) => {
    const id = uid();
    get().mutate((d) => ({ ...d, links: [...d.links, { ...l, id }], filters: { ...d.filters, lines: { ...d.filters.lines, [l.typeId]: true } } }));
    return id;
  },
  updateLink: (id, patch) => get().mutate((d) => ({ ...d, links: d.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
  deleteLink: (id) => {
    get().mutate((d) => ({ ...d, links: d.links.filter((l) => l.id !== id) }));
    if (get().selection?.id === id) set({ selection: null });
  },
  addLineType: (lt) => {
    const id = uid();
    get().mutate((d) => ({ ...d, lineTypes: [...d.lineTypes, { ...lt, id }], filters: { ...d.filters, lines: { ...d.filters.lines, [id]: true } } }));
  },
  updateLineType: (id, patch) => get().mutate((d) => ({ ...d, lineTypes: d.lineTypes.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
  deleteLineType: (id) => get().mutate((d) => ({ ...d, lineTypes: d.lineTypes.filter((l) => l.id !== id), links: d.links.filter((l) => l.typeId !== id) })),
  setCardFilter: (t, on) => get().mutate((d) => ({ ...d, filters: { ...d.filters, cards: { ...d.filters.cards, [t]: on } } })),
  setLineFilter: (id, on) => get().mutate((d) => ({ ...d, filters: { ...d.filters, lines: { ...d.filters.lines, [id]: on } } })),
  onlyLine: (id) => get().mutate((d) => ({ ...d, filters: { ...d.filters, lines: Object.fromEntries(d.lineTypes.map((l) => [l.id, l.id === id])) } })),
  showAll: () => get().mutate((d) => ({ ...d, filters: defaultFilters(d.lineTypes) })),
  setEventPlace: (eventId, placeId) => get().mutate((d) => {
    const links = d.links.filter((l) => !(l.typeId === 'loc' && l.source === eventId));
    if (placeId) links.push({ id: uid(), typeId: 'loc', source: eventId, target: placeId, label: '', note: '' });
    return { ...d, links };
  }),
  toggleEventCharacter: (eventId, charId, on) => get().mutate((d) => {
    let links = d.links.filter((l) => !(l.typeId === 'part' && ((l.source === charId && l.target === eventId) || (l.source === eventId && l.target === charId))));
    if (on) links = [...links, { id: uid(), typeId: 'part', source: charId, target: eventId, label: '', note: '' }];
    return { ...d, links };
  }),
}));

useStore.subscribe((s, p) => {
  if (s.lang !== p.lang || s.theme !== p.theme || s.view !== p.view || s.timeMode !== p.timeMode || s.hideEmptyLanes !== p.hideEmptyLanes || s.journeys !== p.journeys)
    localStorage.setItem('ashes-prefs', JSON.stringify({ lang: s.lang, theme: s.theme, view: s.view, timeMode: s.timeMode, hideEmptyLanes: s.hideEmptyLanes, journeys: s.journeys }));
});

export function lineTypeName(lt: LineType, t: (k: any) => string) {
  return lt.builtin && !lt.name ? t(BUILTIN_KEYS[lt.id]) : lt.name;
}
