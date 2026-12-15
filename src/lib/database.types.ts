import type { Enums, Tables } from './supabase.generated';

export type Category = Enums<'quiz_category'>;
export type Difficulty = Enums<'quiz_difficulty'>;
export type Level = Difficulty | 'Mistas';
export type ChallengeType = Enums<'challenge_type'>;
export type ContentStatus = Enums<'content_status'>;

export const categories: Category[] = ['Bíblia', 'Música'];
export const difficulties: Difficulty[] = ['Fácil', 'Médio', 'Difícil'];
export const challengeLabels: Record<ChallengeType, string> = {
  emoji: 'Desafios da Bíblia em Emoji',
  hino: 'Desafios de Hinos',
  mimica: 'Mímica Bíblica'
};

export interface QuestionFields {
  category: Category;
  difficulty: Difficulty;
  prompt: string;
  options: string[];
  correct_index: number;
  explanation: string;
  status: ContentStatus;
}

export interface ChallengeFields {
  category: Category;
  type: ChallengeType;
  prompt: string;
  answer: string;
  reference: string | null;
  status: ContentStatus;
}

export type QuestionRow = Tables<'questions'>;
export type ChallengeRow = Tables<'challenges'>;
export type PublicQuestion = Pick<QuestionRow, 'id' | 'category' | 'difficulty' | 'prompt' | 'options' | 'updated_at'>;
export type PublicChallenge = Pick<ChallengeRow, 'id' | 'legacy_id' | 'prompt' | 'updated_at'>;

