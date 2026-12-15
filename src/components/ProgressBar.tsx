import React from 'react';
import styles from '../styles/ProgressBar.module.css';

interface ProgressBarProps {
  current: number;
  total: number;
  label: string;
}

const ProgressBar: React.FC<ProgressBarProps> = ({ current, total, label }) => {
  const progress = (current / total) * 100;

  return (
    <div className={styles.progressTrack} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={current}>
      <div 
        className={styles.progressFill} 
        style={{ width: `${progress}%` }}
      />
    </div>
  );
};

export default ProgressBar;
