import { useState, type FormEvent } from 'react';
import { difficulties, type Category, type Level } from '../lib/database.types';
import PlayCard from './PlayCard';
import styles from '../styles/Play.module.css';

const levels: Level[] = [...difficulties, 'Mistas'];

interface HomeScreenProps {
  initialCategory?: Category;
  initialLevel?: Level;
  onStartQuiz: (category: Category, level: Level) => void;
  onBackToWelcome: () => void;
}

export default function HomeScreen({ initialCategory, initialLevel, onStartQuiz, onBackToWelcome }: HomeScreenProps) {
  const [category, setCategory] = useState(initialCategory);
  const [level, setLevel] = useState(initialLevel);

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (category && level) onStartQuiz(category, level);
  }

  return (
    <main className={styles.selection}>
      <button className={styles.back} type="button" onClick={onBackToWelcome}>← Voltar para o início</button>
      <h1 data-screen-title tabIndex={-1}>Prepare seu quiz</h1>
      <form className={styles.setup} onSubmit={start}>
        <fieldset>
          <legend>Selecione a categoria</legend>
          <div className={styles.cardGrid}>
            <PlayCard art="noah" title="Bíblia" selected={category === 'Bíblia'} onClick={() => setCategory('Bíblia')}>
              Histórias e personagens
            </PlayCard>
            <PlayCard art="instruments" title="Música" selected={category === 'Música'} onClick={() => setCategory('Música')}>
              Notas, instrumentos e teoria
            </PlayCard>
          </div>
        </fieldset>
        <fieldset>
          <legend>Selecione o nível</legend>
          <div className={styles.levels}>
            {levels.map(option => (
              <label key={option} className={styles.level}>
                <input type="radio" name="difficulty" checked={level === option} onChange={() => setLevel(option)} />
                <span>{option}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.setupFooter}>
          <p>{category && level ? `${category} · ${level}` : 'Escolha o tema e o nível para começar.'}</p>
          <button className={styles.primary} disabled={!category || !level}>
            Iniciar quiz <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
    </main>
  );
}
