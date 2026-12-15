import React from 'react';
import styles from '../styles/QuestionCard.module.css';
import type { PublicQuestion } from '../lib/database.types';

interface QuestionCardProps {
  question: PublicQuestion;
  questionNumber: number;
  totalQuestions: number;
}

const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  questionNumber,
  totalQuestions
}) => {
  return (
    <>
      <div className={styles.questionMeta}>
        Pergunta {questionNumber} de {totalQuestions} • Nível {question.difficulty}
      </div>
      <h2 className={styles.questionText}>
        {question.prompt}
      </h2>
    </>
  );
};

export default QuestionCard;
