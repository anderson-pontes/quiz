import { useCallback, useEffect, useRef, useState } from 'react';
import type { Category, Level, PublicQuestion } from '../lib/database.types';
import { checkQuestion, errorText, getQuestions, isContentChanged, type QuestionFeedback } from '../lib/publicCatalog';
import { acknowledgeLegacyQuestionHistory, hasLegacyQuestionHistory, recordProgress } from '../utils/progress';
import { CatalogNotice, CatalogRound } from './CatalogRound';
import ProgressBar from './ProgressBar';
import QuestionCard from './QuestionCard';
import OptionButton from './OptionButton';
import ResultScreen from './ResultScreen';
import styles from '../styles/QuizContainer.module.css';

interface QuizContainerProps {
  category: Category;
  level: Level;
  onExit: () => void;
}

export default function QuizContainer({ category, level, onExit }: QuizContainerProps) {
  const load = useCallback((signal: AbortSignal) => getQuestions(category, level, signal), [category, level]);
  const [legacyNotice, setLegacyNotice] = useState(hasLegacyQuestionHistory);

  if (legacyNotice) {
    return (
      <CatalogNotice title="O catálogo do quiz mudou" onExit={onExit}>
        <p>Seu histórico anterior foi guardado. As perguntas agora usam novos identificadores e esta versão começa com um novo histórico.</p>
        <button className={styles.submitBtn} onClick={() => {
          acknowledgeLegacyQuestionHistory();
          setLegacyNotice(false);
        }}>Começar novo histórico</button>
      </CatalogNotice>
    );
  }

  return (
    <CatalogRound mode="questions" empty="Nenhuma pergunta publicada para este filtro" load={load} onExit={onExit}>
      {(items, resetItems, reload) => (
        <QuizRound items={items} resetItems={resetItems} onExit={onExit} onRestart={reload} />
      )}
    </CatalogRound>
  );
}

function QuizRound({ items, resetItems, onExit, onRestart }: {
  items: PublicQuestion[];
  resetItems: PublicQuestion[];
  onExit: () => void;
  onRestart: () => void;
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number>();
  const [feedback, setFeedback] = useState<QuestionFeedback>();
  const [error, setError] = useState<{ message: string; changed: boolean }>();
  const [checking, setChecking] = useState(false);
  const request = useRef<AbortController>();

  useEffect(() => () => request.current?.abort(), []);

  const currentQuestion = items[currentIndex];
  if (!currentQuestion) {
    return <ResultScreen score={score} totalQuestions={items.length} onRestart={onRestart} onBackToHome={onExit} />;
  }

  const confirm = async () => {
    if (selectedAnswer === undefined || request.current || feedback) return;
    const controller = new AbortController();
    request.current = controller;
    setChecking(true);
    setError(undefined);
    try {
      const result = await checkQuestion(currentQuestion, selectedAnswer, controller.signal);
      if (controller.signal.aborted) return;
      setFeedback(result);
      if (result.correct) setScore(value => value + 10);
      recordProgress('questions', currentQuestion.id, currentIndex === 0 ? resetItems : []);
    } catch (reason) {
      if (!controller.signal.aborted) setError({ message: errorText(reason), changed: isContentChanged(reason) });
    } finally {
      request.current = undefined;
      if (!controller.signal.aborted) setChecking(false);
    }
  };

  const next = () => {
    setCurrentIndex(value => value + 1);
    setSelectedAnswer(undefined);
    setFeedback(undefined);
    setError(undefined);
  };

  const lastQuestion = currentIndex + 1 === items.length;
  let actionLabel = 'Confirmar Resposta';
  let action: () => void = confirm;
  if (checking) actionLabel = 'Conferindo resposta…';
  if (feedback) {
    action = next;
    actionLabel = lastQuestion ? 'Ver Resultados' : 'Próxima Pergunta';
  }
  if (error?.changed) {
    action = onRestart;
    actionLabel = 'Atualizar rodada';
  }

  return (
    <div className={styles.quizContainer}>
      <header className={styles.header}>
        <span className={styles.categoryBadge}>{currentQuestion.category}</span>
        <div className={styles.headerActions}>
          <div className={styles.scoreDisplay}>Pontos: {score}</div>
          <button className={styles.exitBtn} onClick={onExit}>Sair</button>
        </div>
      </header>
      <ProgressBar current={currentIndex + 1} total={items.length} label="Progresso do quiz" />
      <main>
        <QuestionCard question={currentQuestion} questionNumber={currentIndex + 1} totalQuestions={items.length} />
        <div className={styles.optionsGrid} role="group" aria-label="Alternativas">
          {currentQuestion.options.map((option, index) => (
            <OptionButton
              key={index}
              option={option}
              letter={'ABCD'[index]}
              isSelected={selectedAnswer === index}
              isCorrect={feedback?.correctIndex === index}
              isWrong={Boolean(feedback && selectedAnswer === index && !feedback.correct)}
              onClick={() => setSelectedAnswer(index)}
              disabled={checking || Boolean(feedback) || Boolean(error?.changed)}
            />
          ))}
        </div>
        {feedback && (
          <div className={styles.explanation} role="status">
            <strong>{feedback.correct ? 'Resposta correta. ' : 'Resposta incorreta. '}</strong>{feedback.explanation}
          </div>
        )}
        {error && <p className={styles.requestError} role="alert">{error.message}</p>}
      </main>
      <footer className={styles.footer}>
        <button className={styles.submitBtn} onClick={action} disabled={checking || (!error?.changed && selectedAnswer === undefined)}>
          {actionLabel}
        </button>
      </footer>
    </div>
  );
}
