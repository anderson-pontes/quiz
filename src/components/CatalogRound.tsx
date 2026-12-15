import { useEffect, useState, type ReactNode } from 'react';
import type { PublicChallenge, PublicQuestion } from '../lib/database.types';
import { errorText } from '../lib/publicCatalog';
import { prepareRound } from '../utils/progress';
import styles from '../styles/QuizContainer.module.css';

export function CatalogNotice({ title, children, onExit }: {
  title: string;
  children?: ReactNode;
  onExit: () => void;
}) {
  return (
    <main className={styles.quizContainer}>
      <h1 data-screen-title tabIndex={-1}>{title}</h1>
      <div className={styles.notice}>{children}</div>
      <button className={styles.exitBtn} onClick={onExit}>Voltar</button>
    </main>
  );
}

interface Props<T extends PublicQuestion | PublicChallenge> {
  mode: 'questions' | 'challenges';
  load: (signal: AbortSignal) => Promise<T[]>;
  empty: string;
  onExit: () => void;
  children: (items: T[], resetItems: T[], reload: () => void) => ReactNode;
}

export function CatalogRound<T extends PublicQuestion | PublicChallenge>({ mode, empty, load, onExit, children }: Props<T>) {
  const [attempt, setAttempt] = useState(0);
  const [round, setRound] = useState<ReturnType<typeof prepareRound<T>>>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(items => {
      if (!controller.signal.aborted) setRound(prepareRound(items, mode));
    }).catch(reason => {
      if (!controller.signal.aborted) setError(errorText(reason));
    });
    return () => controller.abort();
  }, [attempt, load, mode]);

  const reload = () => {
    setRound(undefined);
    setError('');
    setAttempt(previous => previous + 1);
  };

  if (error) {
    return (
      <CatalogNotice title="Catálogo indisponível" onExit={onExit}>
        <p role="alert">{error}</p>
        <button className={styles.submitBtn} onClick={reload}>Tentar novamente</button>
      </CatalogNotice>
    );
  }
  if (!round) return <CatalogNotice title="Carregando catálogo" onExit={onExit} />;
  if (round.items.length === 0) return <CatalogNotice title={empty} onExit={onExit} />;
  return children(round.items, round.resetItems, reload);
}
