import React from 'react';
import styles from '../styles/OptionButton.module.css';

interface OptionButtonProps {
  option: string;
  letter: string;
  isSelected: boolean;
  isCorrect?: boolean;
  isWrong?: boolean;
  onClick: () => void;
  disabled?: boolean;
}

const OptionButton: React.FC<OptionButtonProps> = ({
  option,
  letter,
  isSelected,
  isCorrect,
  isWrong,
  onClick,
  disabled = false
}) => {
  const stateClass = isCorrect ? styles.correct : isWrong ? styles.wrong : isSelected ? styles.selected : '';

  return (
    <button
      className={`${styles.optionBtn} ${stateClass}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={isSelected}
    >
      <span className={styles.optionLetter}>{letter}.</span>
      {option}
      {isCorrect && <span className={styles.marker} aria-hidden="true">✓</span>}
      {isWrong && <span className={styles.marker} aria-hidden="true">×</span>}
    </button>
  );
};

export default OptionButton;
