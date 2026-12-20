import type { Card, NovelDoc } from './types';

export type TimeMode = 'story' | 'chapter';

const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : null);

/** Events sorted by story time or reading order, plus the ones without a number. */
export function sortEvents(events: Card[], mode: TimeMode) {
  const key = (e: Card) => num(mode === 'story' ? e.storyOrder : e.chapter);
  const placed = events.filter((e) => key(e) !== null).sort((a, b) =>
    key(a)! - key(b)! || (mode === 'chapter' ? (num(a.readOrder) ?? 0) - (num(b.readOrder) ?? 0) : 0) || a.created - b.created);
  const unplaced = events.filter((e) => key(e) === null).sort((a, b) => a.created - b.created);
  return { placed, unplaced };
}

export function charactersOf(doc: NovelDoc, eventId: string): string[] {
  return doc.links.filter((l) => l.typeId === 'part' && (l.target === eventId || l.source === eventId))
    .map((l) => (l.source === eventId ? l.target : l.source));
}

export function eventsOf(doc: NovelDoc, charId: string): Card[] {
  const ids = new Set(doc.links.filter((l) => l.typeId === 'part' && (l.source === charId || l.target === charId))
    .map((l) => (l.source === charId ? l.target : l.source)));
  return doc.cards.filter((c) => c.type === 'event' && ids.has(c.id));
}

/** Move one event so it sits before `beforeId` (or at the end, or back to "no number"). */
export function moveEvent(doc: NovelDoc, eventId: string, beforeId: string | null | 'unplace', mode: TimeMode): NovelDoc {
  const events = doc.cards.filter((c) => c.type === 'event');
  const ev = events.find((e) => e.id === eventId);
  if (!ev) return doc;
  const patch = new Map<string, Partial<Card>>();
  if (beforeId === 'unplace') {
    patch.set(eventId, mode === 'story' ? { storyOrder: null } : { chapter: null, readOrder: null });
  } else {
    const list = sortEvents(events.filter((e) => e.id !== eventId), mode).placed;
    let idx = beforeId ? list.findIndex((e) => e.id === beforeId) : list.length;
    if (idx < 0) idx = list.length;
    if (mode === 'story') {
      list.splice(idx, 0, ev);
      list.forEach((e, i) => patch.set(e.id, { storyOrder: i + 1 }));
    } else {
      const left = list[idx - 1], right = list[idx];
      const chapter = left?.chapter ?? right?.chapter ?? ev.chapter ?? 1;
      list.splice(idx, 0, { ...ev, chapter });
      patch.set(eventId, { chapter });
      const counters = new Map<number, number>();
      for (const e of list) {
        const ch = e.chapter as number;
        const n = (counters.get(ch) || 0) + 1;
        counters.set(ch, n);
        patch.set(e.id, { ...(patch.get(e.id) || {}), readOrder: n });
      }
    }
  }
  const now = Date.now();
  return { ...doc, cards: doc.cards.map((c) => (patch.has(c.id) ? { ...c, ...patch.get(c.id), updated: now } : c)) };
}
