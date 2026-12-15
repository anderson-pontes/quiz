import { useCallback, useEffect, useRef, useState } from 'react';
import { challengeLabels, type ChallengeType, type PublicChallenge } from '../lib/database.types';
import { errorText, getChallenges, isContentChanged, revealChallenge, type ChallengeFeedback } from '../lib/publicCatalog';
import { recordProgress } from '../utils/progress';
import { CatalogNotice, CatalogRound } from './CatalogRound';
import ProgressBar from './ProgressBar';
import styles from '../styles/ChallengeContainer.module.css';

const descriptions: Record<ChallengeType, string> = {
  emoji: 'Olhe para os emojis e tente adivinhar qual história bíblica eles representam!',
  mimica: 'Represente uma história ou personagem da Bíblia sem falar para a outra equipe adivinhar.',
  hino: 'Complete o trecho do hino ou siga a instrução do desafio.'
};

export default function ChallengeContainer({ type, onExit }: {
  type: ChallengeType;
  onExit: () => void;
}) {
  const load = useCallback((signal: AbortSignal) => getChallenges(type, signal), [type]);
  return (
    <CatalogRound mode="challenges" empty="Nenhum desafio publicado deste tipo" load={load} onExit={onExit}>
      {(items, resetItems, reload) => (
        <ChallengeRound items={items} resetItems={resetItems} type={type} onExit={onExit} onRestart={reload} />
      )}
    </CatalogRound>
  );
}

function ChallengeRound({ items, resetItems, type, onExit, onRestart }: {
  items: PublicChallenge[];
  resetItems: PublicChallenge[];
  type: ChallengeType;
  onExit: () => void;
  onRestart: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [feedback, setFeedback] = useState<ChallengeFeedback>();
  const [error, setError] = useState<{ message: string; changed: boolean }>();
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController>();
  const prompt = useRef<HTMLDivElement>(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => prompt.current?.focus(), [index]);

  const challenge = items[index];
  if (!challenge) {
    return (
      <CatalogNotice title="Rodada de desafios concluída" onExit={onExit}>
        <p>{completed} de {items.length} desafios concluídos.</p>
        <button className={styles.submitBtn} onClick={onRestart}>Jogar novamente</button>
      </CatalogNotice>
    );
  }

  const reveal = async () => {
    if (request.current || feedback) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError(undefined);
    try {
      const result = await revealChallenge(challenge, controller.signal);
      if (!controller.signal.aborted) setFeedback(result);
    } catch (reason) {
      if (!controller.signal.aborted) setError({ message: errorText(reason), changed: isContentChanged(reason) });
    } finally {
      request.current = undefined;
      if (!controller.signal.aborted) setPending(false);
    }
  };

  const next = () => {
    if (feedback) {
      recordProgress('challenges', challenge.id, completed === 0 ? resetItems : []);
      setCompleted(value => value + 1);
    }
    setIndex(value => value + 1);
    setFeedback(undefined);
    setError(undefined);
  };

  const last = index + 1 === items.length;
  let nextLabel = last ? 'Pular e encerrar rodada' : 'Pular desafio';
  if (feedback) nextLabel = last ? 'Concluir rodada' : 'Concluir e avançar';
  if (error?.changed) nextLabel = 'Atualizar rodada';

  return (
    <div className={styles.challengeContainer}>
      <header className={styles.header}>
        <span className={styles.typeBadge}>{challengeLabels[type]}</span>
        <button className={styles.exitBtn} onClick={onExit}>Sair</button>
      </header>
      <div className={styles.progressWrapper}>
        <ProgressBar current={index + 1} total={items.length} label="Progresso dos desafios" />
      </div>
      <main className={styles.content}>
        <h1 className={styles.title}>{challengeLabels[type]}</h1>
        <p className={styles.subtitle}>{descriptions[type]}</p>
        <div ref={prompt} tabIndex={-1} className={type === 'emoji' ? styles.promptEmoji : styles.promptText}>{challenge.prompt}</div>
        {feedback && (
          <div className={styles.answerBox} role="status">
            <strong>Resposta / Dica:</strong>
            <div className={styles.answerText}>{feedback.answer}</div>
            {feedback.reference && <div className={styles.answerReference}>{feedback.reference}</div>}
          </div>
        )}
        {error && <p className={styles.requestError} role="alert">{error.message}</p>}
      </main>
      <footer className={styles.footer}>
        <div className={styles.buttonsRow}>
          <button className={styles.secondaryBtn} onClick={reveal} disabled={pending || Boolean(feedback) || Boolean(error?.changed)}>
            {pending ? 'Carregando resposta…' : feedback ? 'Resposta exibida' : 'Mostrar resposta'}
          </button>
          <button className={styles.submitBtn} onClick={error?.changed ? onRestart : next} disabled={pending}>{nextLabel}</button>
        </div>
      </footer>
    </div>
  );
}
