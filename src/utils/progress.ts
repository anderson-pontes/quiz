import type { PublicChallenge, PublicQuestion } from '../lib/database.types';

type CatalogItem = PublicQuestion | PublicChallenge;
type Mode = 'questions' | 'challenges';

const keys: Record<Mode, string> = {
  questions: 'quiz_answered_v2',
  challenges: 'quiz_challenges_v2'
};
const memory: Partial<Record<string, unknown[]>> = {};

function read(key: string): unknown[] {
  if (memory[key]) return memory[key];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function write(key: string, values: unknown[]) {
  try {
    localStorage.setItem(key, JSON.stringify(values));
    delete memory[key];
  } catch {
    memory[key] = values;
  }
}

function isLegacyCompleted(item: CatalogItem, legacy: Set<unknown>): boolean {
  return 'legacy_id' in item && item.legacy_id !== null && legacy.has(item.legacy_id);
}

export function hasLegacyQuestionHistory() {
  return read('quiz_answered_all').length > 0 && read('quiz_answered_legacy_acknowledged').length === 0;
}

export function acknowledgeLegacyQuestionHistory() {
  write('quiz_answered_legacy_acknowledged', [true]);
}

export function prepareRound<T extends CatalogItem>(items: T[], mode: Mode) {
  const completed = new Set(read(keys[mode]));
  const legacy = new Set(mode === 'challenges' ? read('quiz_challenges_done') : []);
  const remaining = items.filter(item => !completed.has(item.id) && !isLegacyCompleted(item, legacy));
  const resetItems = remaining.length === 0 ? items : [];
  return { items: remaining.length > 0 ? remaining : items, resetItems };
}

export function recordProgress(mode: Mode, id: string, resetItems: CatalogItem[]) {
  const key = keys[mode];
  const resetIds = new Set(resetItems.map(item => item.id));
  const completed = read(key).filter(saved => typeof saved === 'string' && !resetIds.has(saved));
  write(key, [...new Set([...completed, id])]);

  if (mode === 'challenges' && resetItems.length > 0) {
    const legacy = read('quiz_challenges_done');
    const legacyIds = new Set(resetItems.flatMap(item => (
      'legacy_id' in item && item.legacy_id !== null ? [item.legacy_id] : []
    )));
    write('quiz_challenges_done', legacy.filter(saved => typeof saved === 'number' && !legacyIds.has(saved)));
  }
}
