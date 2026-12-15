import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

function keys(variable: string): Record<string, string> {
  return JSON.parse(Deno.env.get(variable) ?? '{}');
}

const acceptedKeys = new Set(Object.values(keys('SUPABASE_PUBLISHABLE_KEYS')));
const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
if (anonKey) acceptedKeys.add(anonKey);

const serverKey = keys('SUPABASE_SECRET_KEYS').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const supabaseUrl = Deno.env.get('SUPABASE_URL');
if (!supabaseUrl || !serverKey) throw new Error('Configuração do Supabase indisponível.');

const db = createClient(supabaseUrl, serverKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store'
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const categories = ['Bíblia', 'Música'];
const difficulties = ['Fácil', 'Médio', 'Difícil', 'Mistas'];
const challengeTypes = ['emoji', 'hino', 'mimica'];

const json = (value: object, status = 200) => Response.json(value, { status, headers });
const badRequest = () => json({ error: 'Dados inválidos.' }, 400);

function catalogError(error: { message: string }) {
  console.error(error.message);
  return json({ error: 'O catálogo está temporariamente indisponível.' }, 503);
}

async function listQuestions(category: string, difficulty: string) {
  let query = db.from('questions')
    .select('id,category,difficulty,prompt,options,updated_at')
    .eq('status', 'published')
    .eq('category', category);

  if (difficulty !== 'Mistas') query = query.eq('difficulty', difficulty);
  const { data, error } = await query.order('created_at').order('id');
  return error ? catalogError(error) : json({ items: data });
}

async function listChallenges(type: string) {
  const { data, error } = await db.from('challenges')
    .select('id,legacy_id,prompt,updated_at')
    .eq('status', 'published')
    .eq('type', type)
    .order('created_at')
    .order('id');
  return error ? catalogError(error) : json({ items: data });
}

async function checkAnswer(id: string, version: string, answerIndex: number) {
  const { data, error } = await db.from('questions')
    .select('options,correct_index,explanation,updated_at')
    .eq('status', 'published')
    .eq('id', id)
    .maybeSingle();
  if (error) return catalogError(error);
  if (!data || data.updated_at !== version) return changedContent();
  if (answerIndex >= data.options.length) return badRequest();
  return json({
    correct: answerIndex === data.correct_index,
    correctIndex: data.correct_index,
    explanation: data.explanation
  });
}

async function revealChallenge(id: string, version: string) {
  const { data, error } = await db.from('challenges')
    .select('answer,reference,updated_at')
    .eq('status', 'published')
    .eq('id', id)
    .maybeSingle();
  if (error) return catalogError(error);
  if (!data || data.updated_at !== version) return changedContent();
  return json({ answer: data.answer, reference: data.reference });
}

function changedContent() {
  return json({ error: 'Este item mudou durante a rodada. Atualize a rodada para continuar.' }, 409);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json({ error: 'Método inválido.' }, 405);
  const key = request.headers.get('apikey');
  if (!key || !acceptedKeys.has(key)) return json({ error: 'Chave de acesso inválida.' }, 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return badRequest();
  const { action, category, difficulty, type, id, version, answerIndex } = body;

  switch (action) {
    case 'questions':
      return categories.includes(category) && difficulties.includes(difficulty)
        ? listQuestions(category, difficulty)
        : badRequest();
    case 'challenges':
      return challengeTypes.includes(type) ? listChallenges(type) : badRequest();
    case 'answer':
    case 'reveal':
      if (typeof id !== 'string' || !uuid.test(id) || typeof version !== 'string') return badRequest();
      if (action === 'reveal') return revealChallenge(id, version);
      if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) return badRequest();
      return checkAnswer(id, version, answerIndex);
    default:
      return badRequest();
  }
});
