import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import musicFile from '../assets/public/Super Mario Bros (NES) Music - Overworld Theme.mp3';
import styles from '../styles/BackgroundMusic.module.css';

function loadVolume() {
  try {
    const stored = localStorage.getItem('backgroundMusicVolume');
    const volume = stored === null ? 0.3 : Number(stored);
    return Number.isFinite(volume) && volume >= 0 && volume <= 1 ? volume : 0.3;
  } catch {
    return 0.3;
  }
}

export interface QuizSoundControl {
  playAnswer: (correct: boolean) => void;
}

const correctNotes = [523.25, 659.25, 783.99];
const incorrectNotes = [329.63, 261.63];

const BackgroundMusic = forwardRef<QuizSoundControl>(function BackgroundMusic(_props, control) {
  const audio = useRef<HTMLAudioElement>(null);
  const effects = useRef<{ context: AudioContext; output: GainNode }>();
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(loadVolume);
  const [error, setError] = useState(false);

  useEffect(() => () => {
    const engine = effects.current;
    effects.current = undefined;
    if (engine) void engine.context.close().catch(() => {});
  }, []);

  useImperativeHandle(control, () => ({
    playAnswer(correct) {
      const engine = effects.current;
      if (!engine || engine.context.state !== 'running' || audio.current?.paused !== false || volume === 0) return;

      const { context, output } = engine;
      const notes = correct ? correctNotes : incorrectNotes;
      const start = context.currentTime;
      notes.forEach((frequency, index) => {
        const onset = start + index * 0.09;
        const end = onset + 0.15;
        const tone = context.createOscillator();
        const envelope = context.createGain();
        tone.type = 'triangle';
        tone.frequency.value = frequency;
        envelope.gain.setValueAtTime(0, onset);
        envelope.gain.linearRampToValueAtTime(0.3, onset + 0.012);
        envelope.gain.setValueAtTime(0.3, onset + 0.045);
        envelope.gain.linearRampToValueAtTime(0, end);
        tone.connect(envelope).connect(output);
        tone.start(onset);
        tone.stop(end);
      });
    }
  }), [volume]);

  async function toggleMusic() {
    const player = audio.current;
    if (!player) return;
    setError(false);
    if (!player.paused) {
      player.pause();
      if (effects.current) effects.current.output.gain.value = 0;
      return;
    }
    try {
      if (typeof AudioContext !== 'undefined') {
        if (!effects.current) {
          const context = new AudioContext();
          const output = context.createGain();
          output.connect(context.destination);
          effects.current = { context, output };
        }
        const { context, output } = effects.current;
        output.gain.value = volume;
        void context.resume().catch(() => {});
      }
    } catch {
      // Navegadores sem Web Audio ainda podem tocar a trilha.
    }
    player.volume = volume;
    if (!player.hasAttribute('src')) player.src = musicFile;
    try {
      await player.play();
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === 'AbortError')) setError(true);
    }
  }

  function changeVolume(value: number) {
    setVolume(value);
    if (audio.current) audio.current.volume = value;
    if (effects.current) effects.current.output.gain.value = value;
    try {
      localStorage.setItem('backgroundMusicVolume', String(value));
    } catch {
      // O controle continua disponível com armazenamento bloqueado.
    }
  }

  return (
    <div className={styles.controls}>
      <audio ref={audio} loop preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button type="button" aria-pressed={playing} onClick={toggleMusic}>
        <span aria-hidden="true">♪</span> Som
      </button>
      {playing && (
        <label className={styles.volume}>
          <span>Volume</span>
          <input type="range" min="0" max="1" step="0.1" value={volume} onChange={event => changeVolume(Number(event.target.value))} />
        </label>
      )}
      {error && <p className={styles.message} role="alert">O som está indisponível.</p>}
    </div>
  );
});

export default BackgroundMusic;
