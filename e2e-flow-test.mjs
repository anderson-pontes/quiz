import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { loadEnv } from 'vite';

const baseUrl = process.env.QUIZ_BASE_URL ?? 'http://localhost:3000';
const env = loadEnv('development', process.cwd(), 'VITE_');
const backend = env.VITE_SUPABASE_URL;
assert(backend, 'Configure o Supabase em .env.local para testar o quiz.');

const channel = process.env.QUIZ_BROWSER_CHANNEL;
const browser = await chromium.launch(channel ? { channel } : {});

async function check(name, run) {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  page.setDefaultTimeout(12_000);
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  try {
    await run(page, button);
    console.log('OK - ' + name);
  } finally {
    await page.close();
  }
}

async function openQuiz(page, button) {
  await page.goto(baseUrl);
  await button('Iniciar quiz').click();
  await button(/Música$/).click();
  await page.getByRole('radio', { name: 'Difícil' }).check();
  await button('Iniciar quiz').click();
}

async function mockAdmin(page) {
  const project = new URL(backend).hostname.split('.')[0];
  const time = Math.floor(Date.now() / 1000);
  const user = { id: randomUUID(), email: 'quiz-admin-fixture@example.invalid', aud: 'authenticated' };
  const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const token = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({ sub: user.id, exp: time + 3600 }) + '.fixture';
  await page.addInitScript(({ storageKey, session }) => localStorage.setItem(storageKey, JSON.stringify(session)), {
    storageKey: 'sb-' + project + '-auth-token',
    session: {
      user,
      access_token: token,
      refresh_token: 'test-refresh-token',
      expires_at: time + 3600,
      expires_in: 3600,
      token_type: 'bearer'
    }
  });

  const tables = { questions: [], challenges: [] };
  let version = 0;
  await page.route(backend + '/rest/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const headers = { 'access-control-allow-origin': '*' };
    if (url.pathname.endsWith('/rpc/claim_quiz_admin_invite')) {
      return route.fulfill({ json: true, headers });
    }
    const table = tables[url.pathname.split('/').at(-1)];
    assert(table, 'Tabela inesperada no teste do painel');

    if (method === 'GET') {
      return route.fulfill({ json: table, headers: {
        ...headers,
        'content-range': table.length === 0 ? '*/0' : '0-' + (table.length - 1) + '/' + table.length
      } });
    }
    if (method === 'POST') {
      const row = { ...request.postDataJSON(), id: randomUUID(), updated_at: 'test-' + (++version), published_at: null };
      if (row.status === 'published') row.published_at = row.updated_at;
      table.push(row);
      return route.fulfill({ json: { id: row.id }, headers });
    }
    const rowIndex = table.findIndex(row => 'eq.' + row.id === url.searchParams.get('id')
      && 'eq.' + row.updated_at === url.searchParams.get('updated_at'));
    assert(rowIndex >= 0, 'O painel deve enviar o ID e a versão que está editando');
    const row = table[rowIndex];
    if (method === 'PATCH') {
      Object.assign(row, request.postDataJSON(), { updated_at: 'test-' + (++version) });
      if (row.status === 'published') row.published_at ??= row.updated_at;
    } else {
      assert.equal(method, 'DELETE');
      assert.equal(row.status, 'draft');
      table.splice(rowIndex, 1);
    }
    return route.fulfill({ json: { id: row.id }, headers });
  });
  return tables;
}

try {
  await check('rodada remota completa, pontuação, resultado e reinício', async (page, button) => {
    await openQuiz(page, button);
    const progress = page.getByRole('progressbar', { name: 'Progresso do quiz' });
    await progress.waitFor();
    const total = Number(await progress.getAttribute('aria-valuemax'));
    assert(total > 0);
    assert(await button('Confirmar Resposta').isDisabled());
    let correct = 0;
    for (let index = 0; index < total; index++) {
      await page.getByRole('group', { name: 'Alternativas' }).getByRole('button').first().click();
      await button('Confirmar Resposta').click();
      const next = button(index + 1 === total ? 'Ver Resultados' : 'Próxima Pergunta');
      await next.waitFor();
      const feedback = await page.getByRole('status').textContent();
      if (feedback.startsWith('Resposta correta.')) correct++;
      assert(await page.getByText('Pontos: ' + correct * 10, { exact: true }).isVisible());
      await next.click();
    }
    await page.getByRole('heading', { name: 'Quiz Finalizado!' }).waitFor();
    assert(await page.getByText(correct + ' / ' + total, { exact: true }).isVisible());
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.quiz_answered_v2).length), total);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    await button('Reiniciar Quiz').click();
    await progress.waitFor();
    assert.equal(await progress.getAttribute('aria-valuenow'), '1');
  });

  await check('três modos remotos, revelação, saída sem concluir e avanço', async (page, button) => {
    await page.goto(baseUrl);
    await button('Modo desafios').click();
    for (const mode of [/Desafios da Bíblia em Emoji/, /Desafios de Hinos/, /Mímica Bíblica/]) {
      const select = async () => {
        await button(mode).click();
        await page.getByRole('progressbar', { name: 'Progresso dos desafios' }).waitFor();
      };
      await select();
      await button('Mostrar resposta').click();
      await page.getByRole('status').filter({ hasText: 'Resposta / Dica' }).waitFor();
      const previous = await page.evaluate(() => localStorage.quiz_challenges_v2);
      await button('Sair').click();
      assert.equal(await page.evaluate(() => localStorage.quiz_challenges_v2), previous);
      await select();
      await button('Mostrar resposta').click();
      await button('Concluir e avançar').waitFor();
      await button('Concluir e avançar').click();
      assert.equal(await page.getByRole('progressbar', { name: 'Progresso dos desafios' }).getAttribute('aria-valuenow'), '2');
      await button('Sair').click();
    }
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.quiz_challenges_v2).length), 3);
  });

  await check('acesso direto ao painel apresenta o login', async page => {
    await page.goto(baseUrl + '/admin');
    await page.getByRole('heading', { name: 'Entrar no painel' }).waitFor();
    assert(await page.getByRole('textbox', { name: 'E-mail' }).isVisible());
  });

  await check('cadastro, edição, publicação, arquivamento e exclusão na interface com API simulada', async (page, button) => {
    const rows = await mockAdmin(page);
    await page.goto(baseUrl + '/admin');
    await button('Nova pergunta').click();
    await page.getByLabel('Enunciado').fill('Qual alternativa representa a nota Dó?');
    for (const [letter, option] of Object.entries({ A: 'Dó', B: 'Ré', C: 'Mi', D: 'Fá' })) {
      await page.getByLabel('Alternativa ' + letter, { exact: true }).fill(option);
    }
    await page.getByLabel('Explicação').fill('A primeira alternativa representa a nota Dó.');
    await page.getByLabel('Publicação').selectOption('published');
    await button('Salvar').click();
    await button(/Editar Qual alternativa/).click();
    await page.getByLabel('Publicação').selectOption('archived');
    await button('Salvar').click();
    await page.getByText('Bíblia · Fácil · Arquivado', { exact: true }).waitFor();
    assert.equal(rows.questions[0].status, 'archived');

    await button('Desafios').click();
    await button('Novo desafio').click();
    await page.getByLabel('Enunciado').fill('Represente um personagem.');
    await page.getByLabel('Resposta ou dica').fill('Personagem fictício.');
    await button('Salvar').click();
    await button(/Editar Represente/).click();
    await page.getByLabel('Resposta ou dica').fill('Dica atualizada.');
    await button('Salvar').click();
    await button(/Excluir Represente/).waitFor();
    assert.equal(rows.challenges[0].answer, 'Dica atualizada.');
    page.once('dialog', dialog => dialog.accept());
    await button(/Excluir Represente/).click();
    await page.getByText('Nenhum item encontrado.', { exact: true }).waitFor();
    assert.equal(rows.challenges.length, 0);
  });
} finally {
  await browser.close();
}
