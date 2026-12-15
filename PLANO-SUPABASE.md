# Plano de implementação do quiz com Supabase

O React, o Vite e os CSS Modules serão a base da aplicação. A rota `/` continuará aberta para jogar. A rota `/admin` reunirá o cadastro e a publicação do conteúdo. A primeira versão manterá o progresso dos jogadores no navegador e usará Supabase Auth para a equipe administrativa.

As migrações e a função pública foram aplicadas no projeto dedicado `quiz-ccb`. O frontend e o painel estão implementados no repositório. O [README](README.md) descreve o acesso local, a ativação da primeira conta por e-mail e a configuração de hospedagem.

## 1. Preparar o projeto no Supabase

O MCP está conectado e conseguiu listar os projetos. O único projeto visível na consulta foi `minha-saude`. Na implementação, a proposta é usar um projeto dedicado ao quiz. A escolha do projeto e do primeiro e-mail administrativo antecede as alterações remotas. Se a criação envolver cobrança, o custo será apresentado antes da confirmação.

No projeto escolhido, inspecionar tabelas e histórico de migrações via MCP. Versionar o esquema em `supabase/migrations`, validar em ambiente de desenvolvimento e aplicar as migrações no destino via MCP. Gerar os tipos TypeScript do banco. Configurar a URL e a chave publicável no frontend e manter os segredos das Edge Functions no Supabase. [Chaves da API](https://supabase.com/docs/guides/getting-started/api-keys) · [Variáveis das Edge Functions](https://supabase.com/docs/guides/functions/secrets)

## 2. Modelar e importar o catálogo

| Tabela | Dados e regras |
| --- | --- |
| `questions` | ID estável, categoria, dificuldade, enunciado, três ou quatro alternativas, resposta correta, explicação e estado de publicação. |
| `challenges` | ID estável, tipo (emoji, hino ou mímica), categoria, enunciado, resposta ou dica, referência opcional e estado de publicação. |
| `admin_users` | IDs das contas autorizadas no Supabase Auth. A concessão de acesso será feita por operação administrativa controlada. |

Usar UUIDs para itens novos, validar campos obrigatórios e a posição da resposta correta no banco e registrar as datas de criação e atualização. Os estados de conteúdo serão rascunho, publicado e arquivado. O painel oferecerá exclusão de rascunhos e arquivamento de conteúdo já publicado.

Importar as **174 perguntas e os 31 desafios** como conteúdo publicado, com uma chave de importação estável por item. Rodar a importação novamente deve conservar a contagem, os IDs e as edições feitas pelo painel. Conferir os totais por categoria, dificuldade e tipo, além de acentos, emojis, quebras de linha e gabaritos.

Congelar o mapa do catálogo atual para converter o histórico local quando a origem dos IDs for conhecida. Como as versões anteriores reutilizaram IDs sem registrar a versão, preservar o histórico legado e oferecer um reinício explícito quando a associação for ambígua. Versionar o novo armazenamento e limitar a renovação do ciclo ao filtro jogado.

## 3. Entregar o painel administrativo

Criar login, recuperação de acesso e encerramento de sessão. Restringir o CRUD à equipe autorizada. Aplicar permissões e políticas de segurança por linha (RLS) no banco para operações de leitura e escrita, inclusive quando a API for acessada diretamente. [RLS no Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Segurança da Data API](https://supabase.com/docs/guides/api/securing-your-api)

O painel terá telas de perguntas e desafios, com busca, filtros, formulários, prévia e ações de publicação e arquivamento. O formulário de pergunta permitirá marcar a resposta correta. O de desafio terá campos para resposta ou dica e referência. O painel mostrará erros de validação e confirmará ações de exclusão.

## 4. Integrar a área pública

Manter a seleção de categoria e dificuldade, a pontuação, as explicações e os três modos de desafio. Buscar apenas conteúdo publicado. Usar Edge Functions para listar enunciados e alternativas, corrigir uma alternativa enviada e revelar a resposta de um desafio sob demanda. O carregamento inicial da rodada terá somente os dados necessários para jogar.

Tratar carregamento, filtros sem conteúdo e falhas de conexão, com opção de tentar novamente. Corrigir o registro de conclusão para que sair de um desafio preserve sua disponibilidade. Configurar o deploy para servir a aplicação também quando `/admin` for aberto diretamente.

## 5. Validar e ativar

- No banco, confirmar que visitantes e contas sem permissão administrativa têm acesso somente às operações públicas previstas. Verificar permissões diretamente na API e rodar os advisors do Supabase.
- No navegador, testar login e CRUD, a publicação de uma pergunta e de um desafio, sua aparição no quiz e sua retirada após arquivamento.
- Completar e reiniciar uma rodada, conferir pontuação, feedback e histórico, e percorrer os três tipos de desafio.
- Reexecutar a importação para comprovar que ela preserva as edições e a identidade dos itens. Rodar o build e a suíte Playwright antes da troca do catálogo local pelo Supabase.
