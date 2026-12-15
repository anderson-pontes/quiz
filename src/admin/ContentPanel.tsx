import { useEffect, useState, type FormEvent } from 'react';
import { categories, challengeLabels, difficulties, type Category, type ChallengeFields, type ChallengeRow, type ChallengeType, type ContentStatus, type Difficulty, type QuestionFields, type QuestionRow } from '../lib/database.types';
import { errorText } from '../lib/publicCatalog';
import type { AdminClient } from '../lib/supabase';
import styles from './Admin.module.css';

type Mode = 'questions' | 'challenges';
type CatalogRow = QuestionRow | ChallengeRow;
type Editor = { mode: 'questions'; row?: QuestionRow } | { mode: 'challenges'; row?: ChallengeRow };

const statusLabels: Record<ContentStatus, string> = {
  draft: 'Rascunho',
  published: 'Publicado',
  archived: 'Arquivado'
};
const statuses = Object.keys(statusLabels) as ContentStatus[];
const challengeTypes = Object.keys(challengeLabels) as ChallengeType[];
const PAGE_SIZE = 15;

export default function ContentPanel({ client }: { client: AdminClient }) {
  const [mode, setMode] = useState<Mode>('questions');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState<ContentStatus | ''>('');
  const [category, setCategory] = useState<Category | ''>('');
  const [group, setGroup] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<{ rows: CatalogRow[]; count: number }>();
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState('');
  const [editor, setEditor] = useState<Editor>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const match = '%' + term.replace(/[\\%_]/g, character => '\\' + character) + '%';
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const fetchQuestions = () => {
        let query = client.from('questions').select('*', { count: 'exact' });
        if (term) query = query.ilike('prompt', match);
        if (status) query = query.eq('status', status);
        if (category) query = query.eq('category', category);
        if (group) query = query.eq('difficulty', group as Difficulty);
        return query.order('created_at', { ascending: false }).order('id').range(from, to).abortSignal(controller.signal);
      };
      const fetchChallenges = () => {
        let query = client.from('challenges').select('*', { count: 'exact' });
        if (term) query = query.ilike('prompt', match);
        if (status) query = query.eq('status', status);
        if (category) query = query.eq('category', category);
        if (group) query = query.eq('type', group as ChallengeType);
        return query.order('created_at', { ascending: false }).order('id').range(from, to).abortSignal(controller.signal);
      };
      setResult(undefined);
      setLoadError('');
      const response = await (mode === 'questions' ? fetchQuestions() : fetchChallenges());
      if (controller.signal.aborted) return;
      if (response.error) {
        setLoadError(errorText(response.error));
        return;
      }
      const count = response.count ?? 0;
      const lastPage = Math.max(0, Math.ceil(count / PAGE_SIZE) - 1);
      if (page > lastPage) setPage(lastPage);
      else setResult({ rows: response.data ?? [], count });
    };
    void load();
    return () => controller.abort();
  }, [client, mode, term, status, category, group, page, revision]);

  const selectMode = (next: Mode) => {
    setMode(next);
    setEditor(undefined);
    setGroup('');
    setPage(0);
    setMessage('');
  };

  const saved = () => {
    setEditor(undefined);
    setMessage('Alterações salvas.');
    setRevision(value => value + 1);
  };

  const remove = async (row: CatalogRow) => {
    if (!window.confirm('Excluir este rascunho permanentemente?')) return;
    setMessage('');
    setPending(true);
    try {
      const table = 'difficulty' in row ? 'questions' : 'challenges';
      const { data, error } = await client.from(table).delete().eq('id', row.id).eq('updated_at', row.updated_at).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('A exclusão não foi realizada. Atualize a lista e confira o estado do item.');
      setMessage('Rascunho excluído.');
      setRevision(value => value + 1);
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setPending(false);
    }
  };

  if (editor?.mode === 'questions') {
    return <QuestionEditor client={client} row={editor.row} onSave={saved} onCancel={() => setEditor(undefined)} />;
  }
  if (editor?.mode === 'challenges') {
    return <ChallengeEditor client={client} row={editor.row} onSave={saved} onCancel={() => setEditor(undefined)} />;
  }

  return (
    <section className={styles.catalog} aria-labelledby="catalog-title">
      <nav className={styles.tabs} aria-label="Tipo de conteúdo">
        <button type="button" aria-pressed={mode === 'questions'} onClick={() => selectMode('questions')}>Perguntas</button>
        <button type="button" aria-pressed={mode === 'challenges'} onClick={() => selectMode('challenges')}>Desafios</button>
      </nav>
      <div className={styles.toolbar}>
        <h2 id="catalog-title">{mode === 'questions' ? 'Perguntas' : 'Desafios'}</h2>
        <button type="button" className={styles.primary} onClick={() => setEditor({ mode })}>
          {mode === 'questions' ? 'Nova pergunta' : 'Novo desafio'}
        </button>
      </div>
      <form className={styles.filters} onSubmit={event => {
        event.preventDefault();
        setTerm(search.trim());
        setPage(0);
      }}>
        <label>Buscar por enunciado
          <input type="search" value={search} onChange={event => {
            setSearch(event.target.value);
            if (!event.target.value) {
              setTerm('');
              setPage(0);
            }
          }} />
        </label>
        <button className={styles.secondary}>Buscar</button>
        <label>Categoria
          <select value={category} onChange={event => { setCategory(event.target.value as Category | ''); setPage(0); }}>
            <option value="">Todas</option>
            {categories.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>{mode === 'questions' ? 'Dificuldade' : 'Tipo'}
          <select value={group} onChange={event => { setGroup(event.target.value); setPage(0); }}>
            <option value="">Todos</option>
            {mode === 'questions'
              ? difficulties.map(value => <option key={value}>{value}</option>)
              : challengeTypes.map(value => <option key={value} value={value}>{challengeLabels[value]}</option>)}
          </select>
        </label>
        <label>Publicação
          <select value={status} onChange={event => { setStatus(event.target.value as ContentStatus | ''); setPage(0); }}>
            <option value="">Todas</option>
            {statuses.map(value => <option key={value} value={value}>{statusLabels[value]}</option>)}
          </select>
        </label>
      </form>
      {message && <p className={styles.feedback} role="status">{message}</p>}
      {loadError && (
        <div className={styles.feedback} role="alert">
          <span>{loadError}</span>
          <button type="button" className={styles.secondary} onClick={() => setRevision(value => value + 1)}>Tentar novamente</button>
        </div>
      )}
      {!result && !loadError && <p role="status">Carregando conteúdo…</p>}
      {result?.rows.length === 0 && <p>Nenhum item encontrado.</p>}
      {!!result?.rows.length && (
        <ul className={styles.list}>
          {result.rows.map(item => (
            <li key={item.id} className={styles.listItem}>
              <div className={styles.itemText}>
                <h3>{item.prompt}</h3>
                <p>{item.category} · {'difficulty' in item ? item.difficulty : challengeLabels[item.type]} · {statusLabels[item.status]}</p>
              </div>
              <div className={styles.actions}>
                <button type="button" className={styles.secondary} aria-label={'Editar ' + item.prompt}
                  onClick={() => setEditor('difficulty' in item ? { mode: 'questions', row: item } : { mode: 'challenges', row: item })}>Editar</button>
                {item.status === 'draft' && item.published_at === null && (
                  <button type="button" className={styles.danger} aria-label={'Excluir ' + item.prompt} disabled={pending}
                    onClick={() => void remove(item)}>Excluir</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {!!result?.count && (
        <nav className={styles.pagination} aria-label="Paginação do catálogo">
          <button type="button" className={styles.secondary} disabled={page === 0} onClick={() => setPage(value => value - 1)}>Anterior</button>
          <span>Página {page + 1} de {Math.ceil(result.count / PAGE_SIZE)} · {result.count} itens</span>
          <button type="button" className={styles.secondary} disabled={(page + 1) * PAGE_SIZE >= result.count} onClick={() => setPage(value => value + 1)}>Próxima</button>
        </nav>
      )}
    </section>
  );
}

interface EditorProps {
  client: AdminClient;
  onSave: () => void;
  onCancel: () => void;
}

function commonFields<T extends QuestionFields | ChallengeFields>(
  fields: T,
  setFields: (value: T) => void,
  publishedBefore: boolean
) {
  return (
    <div className={styles.fieldRow}>
      <label>Categoria
        <select value={fields.category} onChange={event => setFields({ ...fields, category: event.target.value as Category })}>
          {categories.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label>Publicação
        <select value={fields.status} onChange={event => setFields({ ...fields, status: event.target.value as ContentStatus })}>
          {statuses.filter(status => status !== 'draft' || !publishedBefore || fields.status === 'draft')
            .map(value => <option value={value} key={value}>{statusLabels[value]}</option>)}
        </select>
      </label>
    </div>
  );
}

function QuestionEditor({ client, row, onSave, onCancel }: EditorProps & { row?: QuestionRow }) {
  const [fields, setFields] = useState<QuestionFields>(() => row ? {
    category: row.category, difficulty: row.difficulty, prompt: row.prompt, options: row.options,
    correct_index: row.correct_index, explanation: row.explanation, status: row.status
  } : {
    category: 'Bíblia', difficulty: 'Fácil', prompt: '', options: ['', '', '', ''],
    correct_index: 0, explanation: '', status: 'draft'
  });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const values = { ...fields, prompt: fields.prompt.trim(), explanation: fields.explanation.trim(), options: fields.options.map(option => option.trim()) };
    if (!values.prompt || !values.explanation || values.options.some(option => !option)
      || new Set(values.options.map(option => option.toLocaleLowerCase('pt-BR'))).size !== values.options.length) {
      setError('Preencha o enunciado e a explicação e informe alternativas diferentes.');
      return;
    }
    setPending(true);
    try {
      const query = row
        ? client.from('questions').update(values).eq('id', row.id).eq('updated_at', row.updated_at)
        : client.from('questions').insert(values);
      const result = await query.select('id').maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) throw new Error('A pergunta mudou desde que foi aberta. Volte à lista para carregar a versão atual.');
      onSave();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setPending(false);
    }
  };

  return (
    <section className={styles.editor}>
      <h2>{row ? 'Editar pergunta' : 'Nova pergunta'}</h2>
      <form className={styles.form} onSubmit={save}>
        {commonFields(fields, setFields, Boolean(row?.published_at))}
        <label>Dificuldade
          <select value={fields.difficulty} onChange={event => setFields({ ...fields, difficulty: event.target.value as Difficulty })}>
            {difficulties.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>Enunciado
          <textarea rows={3} required maxLength={1000} value={fields.prompt} onChange={event => setFields({ ...fields, prompt: event.target.value })} />
        </label>
        <fieldset className={styles.answers}>
          <legend>Alternativas</legend>
          <label>Quantidade de alternativas
            <select value={fields.options.length} onChange={event => {
              const length = Number(event.target.value);
              setFields({
                ...fields, options: Array.from({ length }, (_, index) => fields.options[index] ?? ''),
                correct_index: Math.min(fields.correct_index, length - 1)
              });
            }}>
              <option value={3}>3</option>
              <option value={4}>4</option>
            </select>
          </label>
          {fields.options.map((option, index) => (
            <div key={index} className={styles.answerRow}>
              <label>Alternativa {'ABCD'[index]}
                <input required maxLength={500} value={option} onChange={event => {
                  const options = [...fields.options];
                  options[index] = event.target.value;
                  setFields({ ...fields, options });
                }} />
              </label>
              <label className={styles.radio}>
                <input type="radio" name="correct" checked={fields.correct_index === index}
                  onChange={() => setFields({ ...fields, correct_index: index })} />
                <span>Correta {'ABCD'[index]}</span>
              </label>
            </div>
          ))}
        </fieldset>
        <label>Explicação
          <textarea required rows={4} maxLength={4000} value={fields.explanation} onChange={event => setFields({ ...fields, explanation: event.target.value })} />
        </label>
        <details className={styles.preview}>
          <summary>Prévia da pergunta</summary>
          <p>{fields.prompt}</p>
          <ol type="A">{fields.options.map((option, index) => <li key={index}>{option}{index === fields.correct_index && ' (correta)'}</li>)}</ol>
          <p>{fields.explanation}</p>
        </details>
        <EditorActions pending={pending} error={error} onCancel={onCancel} />
      </form>
    </section>
  );
}

function ChallengeEditor({ client, row, onSave, onCancel }: EditorProps & { row?: ChallengeRow }) {
  const [fields, setFields] = useState<ChallengeFields>(() => row ? {
    category: row.category, type: row.type, prompt: row.prompt, answer: row.answer, reference: row.reference, status: row.status
  } : {
    category: 'Bíblia', type: 'emoji', prompt: '', answer: '', reference: null, status: 'draft'
  });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const values = { ...fields, prompt: fields.prompt.trim(), answer: fields.answer.trim(), reference: fields.reference?.trim() || null };
    if (!values.prompt || !values.answer) {
      setError('Preencha o enunciado e a resposta.');
      return;
    }
    setPending(true);
    try {
      const query = row
        ? client.from('challenges').update(values).eq('id', row.id).eq('updated_at', row.updated_at)
        : client.from('challenges').insert(values);
      const result = await query.select('id').maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) throw new Error('O desafio mudou desde que foi aberto. Volte à lista para carregar a versão atual.');
      onSave();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setPending(false);
    }
  };

  return (
    <section className={styles.editor}>
      <h2>{row ? 'Editar desafio' : 'Novo desafio'}</h2>
      <form className={styles.form} onSubmit={save}>
        {commonFields(fields, setFields, Boolean(row?.published_at))}
        <label>Tipo
          <select value={fields.type} onChange={event => {
            const type = event.target.value as ChallengeType;
            setFields({ ...fields, type, category: type === 'hino' ? 'Música' : 'Bíblia' });
          }}>
            {challengeTypes.map(value => <option key={value} value={value}>{challengeLabels[value]}</option>)}
          </select>
        </label>
        <label>Enunciado
          <textarea required rows={3} maxLength={1000} value={fields.prompt} onChange={event => setFields({ ...fields, prompt: event.target.value })} />
        </label>
        <label>Resposta ou dica
          <textarea required rows={4} maxLength={4000} value={fields.answer} onChange={event => setFields({ ...fields, answer: event.target.value })} />
        </label>
        <label>Referência
          <input maxLength={500} value={fields.reference ?? ''} onChange={event => setFields({ ...fields, reference: event.target.value })} />
        </label>
        <details className={styles.preview}>
          <summary>Prévia do desafio</summary>
          <p>{fields.prompt}</p>
          <p>{fields.answer}</p>
          {fields.reference && <p>{fields.reference}</p>}
        </details>
        <EditorActions pending={pending} error={error} onCancel={onCancel} />
      </form>
    </section>
  );
}

function EditorActions({ pending, error, onCancel }: { pending: boolean; error: string; onCancel: () => void }) {
  return (
    <>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primary} disabled={pending}>{pending ? 'Salvando…' : 'Salvar'}</button>
        <button type="button" className={styles.secondary} disabled={pending} onClick={onCancel}>Voltar à lista</button>
      </div>
    </>
  );
}
