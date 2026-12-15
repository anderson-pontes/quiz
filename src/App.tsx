import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import HomeScreen from './components/HomeScreen';
import QuizContainer from './components/QuizContainer';
import ChallengeContainer from './components/ChallengeContainer';
import ChallengeSelectionScreen from './components/ChallengeSelectionScreen';
import BackgroundMusic, { type QuizSoundControl } from './components/BackgroundMusic';
import type { Category, ChallengeType, Level } from './lib/database.types';
import styles from './styles/App.module.css';

const AdminApp = lazy(() => import('./admin/AdminApp'));

type Screen =
  | { kind: 'welcome' | 'challengeSelection' }
  | { kind: 'selection'; category?: Category; level?: Level }
  | { kind: 'quiz'; category: Category; level: Level }
  | { kind: 'challenge'; type: ChallengeType };

function App() {
  const isAdmin = /^\/admin\/?$/.test(window.location.pathname);
  if (isAdmin || new URLSearchParams(window.location.search).has('code')) {
    return <Suspense fallback={<p>Carregando painel…</p>}><AdminApp /></Suspense>;
  }
  return <PublicApp />;
}

function PublicApp() {
  const [screen, setScreen] = useState<Screen>({ kind: 'welcome' });
  const content = useRef<HTMLDivElement>(null);
  const sound = useRef<QuizSoundControl>(null);
  const previousScreen = useRef(screen.kind);

  useEffect(() => {
    if (previousScreen.current === screen.kind) return;
    previousScreen.current = screen.kind;
    window.scrollTo({ top: 0 });
    content.current?.querySelector<HTMLElement>('[data-screen-title]')?.focus({ preventScroll: true });
  }, [screen.kind]);

  const goHome = () => setScreen({ kind: 'welcome' });
  const openQuiz = (category?: Category) => setScreen({ kind: 'selection', category });
  const openChallenges = () => setScreen({ kind: 'challengeSelection' });
  const playing = screen.kind === 'quiz' || screen.kind === 'challenge';

  return (
    <div className={styles.app}>
      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <button className={styles.brand} type="button" onClick={goHome} aria-label="Quiz CCB, início">
            <span className={styles.brandBlock} aria-hidden="true">♪</span>
            <span>Quiz CCB</span>
          </button>
          {!playing && (
            <nav className={styles.navigation} aria-label="Modos de jogo">
              <button type="button" onClick={() => openQuiz()} aria-current={screen.kind === 'selection' ? 'page' : undefined}>Quiz</button>
              <button type="button" onClick={openChallenges} aria-current={screen.kind === 'challengeSelection' ? 'page' : undefined}>Desafios</button>
            </nav>
          )}
          <BackgroundMusic ref={sound} />
        </div>
      </header>
      <div ref={content} className={styles.content}>
        {screen.kind === 'welcome' && <WelcomeScreen onStartSelection={openQuiz} onOpenChallengeSelection={openChallenges} />}
        {screen.kind === 'selection' && (
          <HomeScreen
            key={screen.category ?? 'all'}
            initialCategory={screen.category}
            initialLevel={screen.level}
            onStartQuiz={(category, level) => setScreen({ kind: 'quiz', category, level })}
            onBackToWelcome={goHome}
          />
        )}
        {screen.kind === 'challengeSelection' && (
          <ChallengeSelectionScreen onStartChallenge={type => setScreen({ kind: 'challenge', type })} onBackToHome={goHome} />
        )}
        {screen.kind === 'quiz' && (
          <QuizContainer
            category={screen.category}
            level={screen.level}
            onExit={() => setScreen({ kind: 'selection', category: screen.category, level: screen.level })}
            onAnswer={correct => sound.current?.playAnswer(correct)}
          />
        )}
        {screen.kind === 'challenge' && <ChallengeContainer type={screen.type} onExit={openChallenges} />}
      </div>
      <footer className={styles.footer}>
        <span>Desenvolvido por Anderson P. S. Pontes</span>
        <a className={styles.adminLink} href="/admin">Administração</a>
      </footer>
    </div>
  );
}

export default App;
