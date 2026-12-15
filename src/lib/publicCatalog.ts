import { configurationMessage, publishableKey, supabaseUrl } from './supabaseConfig';
import { difficulties, type Category, type ChallengeType, type Level, type PublicChallenge, type PublicQuestion } from './database.types';

class CatalogError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function isContentChanged(error: unknown) {
  return error instanceof CatalogError && error.status === 409;
}

export function errorText(error: unknown) {
  return error instanceof Error || (error && typeof error === 'object' && 'message' in error)
    ? String(error.message)
    : 'Não foi possível concluir a operação. Tente novamente.';
}

async function request<T>(body: object, signal?: AbortSignal): Promise<T> {
  if (!supabaseUrl || !publishableKey) throw new Error(configurationMessage);
  const response = await fetch(`${supabaseUrl}/functions/v1/quiz-public`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: publishableKey },
    body: JSON.stringify(body),
    signal
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new CatalogError(result?.error ?? 'O catálogo está temporariamente indisponível.', response.status);
  }
  return result as T;
}

export async function getQuestions(category: Category, difficulty: Level, signal: AbortSignal) {
  const { items } = await request<{ items: PublicQuestion[] }>({ action: 'questions', category, difficulty }, signal);
  return items.sort((first, second) => difficulties.indexOf(first.difficulty) - difficulties.indexOf(second.difficulty));
}

export async function getChallenges(type: ChallengeType, signal: AbortSignal) {
  const { items } = await request<{ items: PublicChallenge[] }>({ action: 'challenges', type }, signal);
  return items;
}

export interface QuestionFeedback {
  correct: boolean;
  correctIndex: number;
  explanation: string;
}

export function checkQuestion(question: PublicQuestion, answerIndex: number, signal: AbortSignal) {
  return request<QuestionFeedback>({ action: 'answer', id: question.id, version: question.updated_at, answerIndex }, signal);
}

export interface ChallengeFeedback {
  answer: string;
  reference: string | null;
}

export function revealChallenge(challenge: PublicChallenge, signal: AbortSignal) {
  return request<ChallengeFeedback>({ action: 'reveal', id: challenge.id, version: challenge.updated_at }, signal);
}
