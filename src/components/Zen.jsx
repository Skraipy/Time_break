import { useState, useEffect, useRef } from 'react';
import './Zen.css';

const PHASE_HINTS = {
  in: 'Вдох — наполняйте лёгкие',
  hold: 'Задержка — сохраняйте спокойствие',
  hold2: 'Задержка — сохраняйте спокойствие',
  out: 'Выдох — отпускайте напряжение',
};

const TECHNIQUES = [
  {
    id: '4-4-6',
    label: '4–4–6',
    description: 'Вдох 4 сек · Задержка 4 сек · Выдох 6 сек',
    phases: [
      { key: 'in', label: 'Вдох', duration: 4 },
      { key: 'hold', label: 'Задержка', duration: 4 },
      { key: 'out', label: 'Выдох', duration: 6 },
    ],
  },
  {
    id: 'square',
    label: 'Квадрат',
    description: 'Вдох 4 · Задержка 4 · Выдох 4 · Задержка 4 сек',
    phases: [
      { key: 'in', label: 'Вдох', duration: 4 },
      { key: 'hold', label: 'Задержка', duration: 4 },
      { key: 'out', label: 'Выдох', duration: 4 },
      { key: 'hold2', label: 'Задержка', duration: 4 },
    ],
  },
  {
    id: '4-7-8',
    label: '4–7–8',
    description: 'Вдох 4 · Задержка 7 · Выдох 8 сек (расслабление)',
    phases: [
      { key: 'in', label: 'Вдох', duration: 4 },
      { key: 'hold', label: 'Задержка', duration: 7 },
      { key: 'out', label: 'Выдох', duration: 8 },
    ],
  },
  {
    id: 'short',
    label: 'Короткая',
    description: 'Вдох 3 · Задержка 3 · Выдох 4 сек',
    phases: [
      { key: 'in', label: 'Вдох', duration: 3 },
      { key: 'hold', label: 'Задержка', duration: 3 },
      { key: 'out', label: 'Выдох', duration: 4 },
    ],
  },
];

function useBreathing(running, phases) {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [cycleCount, setCycleCount] = useState(0);
  const phaseIndexRef = useRef(0);
  const phaseStartRef = useRef(null);

  phaseIndexRef.current = phaseIndex;

  useEffect(() => {
    setPhaseIndex(0);
    setProgress(0);
    phaseIndexRef.current = 0;
  }, [phases]);

  useEffect(() => {
    if (!running) {
      setPhaseIndex(0);
      setProgress(0);
      phaseIndexRef.current = 0;
      return;
    }

    phaseStartRef.current = Date.now();

    const interval = setInterval(() => {
      const idx = phaseIndexRef.current;
      const phase = phases[idx];
      if (!phase) return;
      const phaseDuration = phase.duration * 1000;
      const elapsed = Date.now() - phaseStartRef.current;
      const p = Math.min(elapsed / phaseDuration, 1);
      setProgress(p);

      if (p >= 1) {
        if (idx === phases.length - 1) {
          setCycleCount((c) => c + 1);
          setPhaseIndex(0);
          phaseIndexRef.current = 0;
        } else {
          const next = idx + 1;
          setPhaseIndex(next);
          phaseIndexRef.current = next;
        }
        phaseStartRef.current = Date.now();
        setProgress(0);
      }
    }, 50);

    return () => clearInterval(interval);
  }, [running, phases]);

  const phase = phases[phaseIndex];
  const scale =
    phase.key === 'in'
      ? 0.6 + 0.4 * progress
      : phase.key === 'hold'
        ? 1
        : phase.key === 'out'
          ? 1 - 0.4 * progress
          : 0.6;

  return { phase, progress, scale, cycleCount };
}

// Мелодия: частота (Hz), длительность (сек). Ля минор пентатоника — спокойный цикл
const MELODY = [
  { f: 261.63, d: 0.9 },  // C4
  { f: 329.63, d: 0.9 },  // E4
  { f: 392, d: 1 },       // G4
  { f: 329.63, d: 0.9 }, // E4
  { f: 261.63, d: 1 },   // C4
  { f: 220, d: 0.9 },    // A3
  { f: 261.63, d: 0.9 }, // C4
  { f: 293.66, d: 1 },   // D4
  { f: 261.63, d: 1.2 }, // C4 — разрешение
];

function useCalmMelody(volumeRef) {
  const ctxRef = useRef(null);
  const timeoutRef = useRef(null);

  const scheduleNotes = (startTime) => {
    const ctx = ctxRef.current;
    if (!ctx) return 0;
    const gainNode = ctx.createGain();
    gainNode.gain.value = 0;
    gainNode.connect(ctx.destination);

    let t = startTime;
    const volPct = volumeRef?.current ?? 70;
    const VOL = (volPct / 100) * 0.07;
    const ATTACK = 0.08;
    const RELEASE = 0.15;

    MELODY.forEach(({ f, d }) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.connect(gainNode);
      gainNode.gain.setValueAtTime(0, t);
      gainNode.gain.linearRampToValueAtTime(VOL, t + ATTACK);
      gainNode.gain.setValueAtTime(VOL, t + d - RELEASE);
      gainNode.gain.linearRampToValueAtTime(0, t + d);
      osc.start(t);
      osc.stop(t + d);
      t += d + 0.05;
    });

    return t - startTime;
  };

  const loop = () => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const start = ctx.currentTime;
    const duration = scheduleNotes(start);
    timeoutRef.current = setTimeout(loop, (duration + 0.2) * 1000);
  };

  const start = () => {
    if (ctxRef.current) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctxRef.current = ctx;
      loop();
    } catch (e) {
      console.warn('Audio not available', e);
    }
  };

  const stop = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
  };

  return { start, stop };
}

export default function Zen() {
  const [running, setRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [volume, setVolume] = useState(70);
  const [techniqueId, setTechniqueId] = useState(TECHNIQUES[0].id);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const volumeRef = useRef(70);
  volumeRef.current = volume;
  const audioRef = useRef(null);
  const technique = TECHNIQUES.find((t) => t.id === techniqueId) || TECHNIQUES[0];
  const { phase, scale, cycleCount } = useBreathing(running, technique.phases);
  const { start: startSound, stop: stopSound } = useCalmMelody(volumeRef);

  // Файлы из сборки: положите в public/ — zen-melody.mp3, zen-melody-2.mp3 и т.д.
  const ZEN_MELODY_FILES = [
    './zen-melody.mp3',
    './zen-melody-2.mp3',
    './zen-melody-3.mp3',
  ];

  const getRandomMelody = () => {
    if (!ZEN_MELODY_FILES.length) return null;
    return ZEN_MELODY_FILES[Math.floor(Math.random() * ZEN_MELODY_FILES.length)];
  };

  const playNextRandom = (audio) => {
    if (!audio) return;
    const src = getRandomMelody();
    if (!src) {
      startSound();
      return;
    }
    audio.src = src;
    audio.volume = (volumeRef.current ?? 70) / 100;
    audio.play().catch(() => {
      startSound();
    });
  };

  useEffect(() => {
    if (!soundOn) {
      stopSound();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
      }
      return;
    }
    const audio = audioRef.current;
    if (!audio) {
      startSound();
      return;
    }
    audio.loop = false;
    const onEnded = () => playNextRandom(audio);
    const onError = () => {
      startSound();
    };
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    playNextRandom(audio);
    return () => {
      stopSound();
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.pause();
    };
  }, [soundOn]);

  useEffect(() => {
    if (soundOn && audioRef.current && audioRef.current.src) {
      audioRef.current.volume = volume / 100;
    }
  }, [soundOn, volume]);

  const toggleSound = () => setSoundOn((v) => !v);

  useEffect(() => {
    if (!dropdownOpen) return;
    const onOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setDropdownOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [dropdownOpen]);

  return (
    <div className="zen">
      <div className="zen-card zen-breathing">
        <h2 className="zen-title">Дыхание</h2>
        <label className="zen-technique-label">
          <span className="zen-technique-text">Техника:</span>
          <div
            className={`zen-dropdown ${dropdownOpen ? 'zen-dropdown-open' : ''} ${running ? 'zen-dropdown-disabled' : ''}`}
            ref={dropdownRef}
          >
            <button
              type="button"
              className="zen-dropdown-trigger"
              onClick={() => !running && setDropdownOpen((o) => !o)}
              disabled={running}
              aria-expanded={dropdownOpen}
              aria-haspopup="listbox"
            >
              <span className="zen-dropdown-value">{technique.label}</span>
              <span className="zen-dropdown-chevron" aria-hidden>▼</span>
            </button>
            {dropdownOpen && (
              <ul
                className="zen-dropdown-list"
                role="listbox"
                aria-label="Техника дыхания"
              >
                {TECHNIQUES.map((t) => (
                  <li
                    key={t.id}
                    role="option"
                    aria-selected={t.id === techniqueId}
                    className={`zen-dropdown-option ${t.id === techniqueId ? 'zen-dropdown-option-selected' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setTechniqueId(t.id);
                      setDropdownOpen(false);
                    }}
                  >
                    {t.label}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </label>
        <p className="zen-hint">{technique.description}</p>

        <div className="zen-circle-wrap">
          <div
            className="zen-circle"
            style={{
              transform: `scale(${scale})`,
            }}
          />
        </div>

        <p className="zen-phase">{phase?.label}</p>
        <p className="zen-phase-hint">{phase ? PHASE_HINTS[phase.key] || '' : ''}</p>
        {cycleCount > 0 && (
          <p className="zen-cycles">Циклов: {cycleCount}</p>
        )}

        <button
          type="button"
          className={`zen-btn zen-btn-breathing ${running ? 'zen-btn-stop' : ''}`}
          onClick={() => setRunning((r) => !r)}
        >
          {running ? 'Стоп' : 'Начать'}
        </button>
      </div>

      <div className="zen-card zen-sound">
        <h2 className="zen-title">Мелодия</h2>
        
        <label className="zen-volume-label">
          <span className="zen-volume-text">Громкость: {volume}%</span>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="zen-volume"
          />
        </label>
        <audio ref={audioRef} />
        <button
          type="button"
          className={`zen-btn zen-btn-sound ${soundOn ? 'zen-btn-sound-on' : ''}`}
          onClick={toggleSound}
        >
          {soundOn ? 'Выключить мелодию' : 'Включить мелодию'}
        </button>
      </div>
    </div>
  );
}
