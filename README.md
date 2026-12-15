# Quiz Bíblico e Musical

Quiz público em React e Vite, com perguntas de Bíblia e Música e desafios de emoji, hinos e mímica. O Supabase armazena o catálogo. O navegador guarda o progresso dos jogadores.

Em produção, acesse o [quiz na Vercel](https://quiz-theta-two-27.vercel.app/) ou o [painel administrativo](https://quiz-theta-two-27.vercel.app/admin).

## Executar localmente

```bash
npm ci
npm run dev
```

Crie um `.env.local` a partir de `.env.example` com a URL e a chave publicável do projeto Supabase. O ambiente configurado para este repositório usa o projeto `quiz-ccb`.

- Quiz público em [localhost:3000](http://localhost:3000/)
- Painel em [localhost:3000/admin](http://localhost:3000/admin)

## Administrar o conteúdo

No painel, use o e-mail convidado e selecione **Receber link de acesso**. Abra o link no mesmo navegador. Na primeira sessão com o e-mail verificado, o banco consome o convite e habilita a conta. A autenticação usa links por e-mail para acessos posteriores.

Cada pergunta tem categoria, dificuldade, alternativas, gabarito e explicação. Cada desafio tem tipo, enunciado, resposta ou dica e referência opcional. O catálogo público exibe os itens publicados. Rascunhos que nunca foram publicados podem ser excluídos. Itens já publicados podem ser arquivados.

Para convidar outra pessoa, a operação administrativa no banco registra o e-mail em `quiz_private.admin_invites`. O e-mail é armazenado em minúsculas. Para revogar o acesso, remova a associação em `public.admin_users` e qualquer convite pendente para a conta.

## Banco e publicação

- As migrações em `supabase/migrations` seguem a ordem registrada no projeto remoto. A carga inicial contém 174 perguntas e 31 desafios. A chave de importação conserva IDs e edições ao repetir a carga.
- A Edge Function `quiz-public` recebe a chave publicável e disponibiliza o catálogo publicado, a correção de respostas e a revelação dos desafios. Os segredos do servidor ficam no ambiente da função.
- O projeto `quiz` na Vercel usa `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` no ambiente de produção. O arquivo `vercel.json` direciona o acesso direto a `/admin` para a aplicação Vite.
- O arquivo `supabase/config.toml` registra o domínio de produção e os redirecionamentos administrativos autorizados, incluindo o endereço de desenvolvimento local. [Redirecionamentos do Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls)

## Verificações

Com o servidor local e a configuração do Supabase ativos, execute a suíte de navegador. Ela usa o catálogo remoto para o quiz e uma sessão simulada para testar os formulários administrativos.

```bash
npx playwright install chromium
npm run test:e2e
npm run build
```

Para usar um Chrome instalado, configure `QUIZ_BROWSER_CHANNEL=chrome`. Para usar outro endereço da aplicação, configure `QUIZ_BASE_URL`. O arquivo `supabase/tests/catalog.sql` verifica ativação, permissões e CRUD em um banco de desenvolvimento com as migrações aplicadas. Os dados de teste são revertidos ao final.
