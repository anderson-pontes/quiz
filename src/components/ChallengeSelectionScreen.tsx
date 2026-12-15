import { challengeLabels, type ChallengeType } from '../lib/database.types';
import PlayCard, { type CardArt } from './PlayCard';
import styles from '../styles/Play.module.css';

const modes: { type: ChallengeType; art: CardArt; description: string }[] = [
  { type: 'emoji', art: 'daniel', description: 'Adivinhe a história bíblica pelas pistas em emoji.' },
  { type: 'hino', art: 'choir', description: 'Complete trechos e cante com a sua equipe.' },
  { type: 'mimica', art: 'noah', description: 'Represente uma cena bíblica sem falar.' }
];

interface ChallengeSelectionScreenProps {
  onStartChallenge: (type: ChallengeType) => void;
  onBackToHome: () => void;
}

export default function ChallengeSelectionScreen({ onStartChallenge, onBackToHome }: ChallengeSelectionScreenProps) {
  return (
    <main className={styles.selection}>
      <button className={styles.back} type="button" onClick={onBackToHome}>← Voltar para o início</button>
      <h1 data-screen-title tabIndex={-1}>Modo desafios</h1>
      <p className={styles.selectionIntro}>Escolha uma brincadeira para jogar com a sua equipe.</p>
      <div className={styles.challengeGrid}>
        {modes.map(({ type, art, description }) => (
          <PlayCard key={type} art={art} title={challengeLabels[type]} onClick={() => onStartChallenge(type)}>
            {description}
          </PlayCard>
        ))}
      </div>
    </main>
  );
}
