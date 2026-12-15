import { useId, type ReactNode } from 'react';
import styles from '../styles/Play.module.css';

export type CardArt = 'noah' | 'instruments' | 'daniel' | 'choir';

interface PlayCardProps {
  art: CardArt;
  title: string;
  children: ReactNode;
  onClick: () => void;
  selected?: boolean;
}

export default function PlayCard({ art, title, children, onClick, selected }: PlayCardProps) {
  const description = useId();
  return (
    <button
      className={styles.playCard}
      type="button"
      onClick={onClick}
      aria-label={title}
      aria-describedby={description}
      aria-pressed={selected}
    >
      <span className={`${styles.cardArt} ${styles[art]}`} aria-hidden="true" />
      <span className={styles.cardText}>
        <strong>{title}</strong>
        <span id={description}>{children}</span>
      </span>
      <span className={styles.cardArrow} aria-hidden="true">{selected ? '✓' : '↗'}</span>
    </button>
  );
}
