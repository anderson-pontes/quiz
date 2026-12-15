import hero from '../assets/art/encontro-hero.webp';
import PlayCard from './PlayCard';
import type { Category } from '../lib/database.types';
import styles from '../styles/Play.module.css';

interface WelcomeScreenProps {
  onStartSelection: (category?: Category) => void;
  onOpenChallengeSelection: () => void;
}

export default function WelcomeScreen({ onStartSelection, onOpenChallengeSelection }: WelcomeScreenProps) {
  return (
    <main className={styles.welcome}>
      <section className={styles.hero} aria-labelledby="welcome-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>3º Encontro CCB</p>
          <h1 id="welcome-title" data-screen-title tabIndex={-1}>Quiz Bíblico <em>e Musical</em></h1>
          <p className={styles.intro}>Teste seus conhecimentos, decifre histórias da Bíblia e brinque com hinos e mímicas.</p>
          <div className={styles.heroActions}>
            <button className={styles.primary} type="button" onClick={() => onStartSelection()}>
              Iniciar quiz <span aria-hidden="true">→</span>
            </button>
            <button className={styles.secondary} type="button" onClick={onOpenChallengeSelection}>
              Modo desafios
            </button>
          </div>
          <p className={styles.organizers}>Organização de Centro Novo e Santa Luzia do Paruá</p>
        </div>
        <img
          className={styles.heroImage}
          src={hero}
          alt="Davi toca a lira ao lado de Ester, Moisés e Miriã, que segura um tamborim."
          fetchPriority="high"
        />
      </section>
      <section className={styles.shortcuts} aria-labelledby="theme-title">
        <h2 id="theme-title">Qual tema vamos jogar?</h2>
        <div className={styles.cardGrid}>
          <PlayCard art="noah" title="Bíblia" onClick={() => onStartSelection('Bíblia')}>
            Histórias e personagens bíblicos
          </PlayCard>
          <PlayCard art="instruments" title="Música" onClick={() => onStartSelection('Música')}>
            Instrumentos, notas e teoria musical
          </PlayCard>
        </div>
      </section>
    </main>
  );
}
