import { useState, useEffect } from 'react';
import './Home.css';

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function Home() {
  const [timerState, setTimerState] = useState(null);
  const [tip, setTip] = useState(null);

  const refresh = async () => {
    if (window.electronAPI?.getTimerState) {
      const state = await window.electronAPI.getTimerState();
      setTimerState(state);
    }
  };

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (window.electronAPI?.getRandomBreakTip) {
      window.electronAPI.getRandomBreakTip().then(setTip).catch(() => setTip(null));
    }
  }, []);

  const togglePause = async () => {
    if (!timerState || !window.electronAPI?.setPause) return;
    await window.electronAPI.setPause(!timerState.isPaused);
    refresh();
  };

  const reset = async () => {
    if (window.electronAPI?.resetTimer) {
      await window.electronAPI.resetTimer();
      refresh();
    }
  };

  if (!timerState) {
    return (
      <div className="home">
        <div className="home-loading">Загрузка…</div>
      </div>
    );
  }

  const { activeSeconds, workLimitSeconds, isPaused } = timerState;
  const remainingSeconds = Math.max(0, workLimitSeconds - activeSeconds);
  const progress = workLimitSeconds > 0 ? (activeSeconds / workLimitSeconds) * 100 : 0;

  return (
    <div className="home">
      <div className="home-card">
        <div className="home-progress-wrap">
          <svg className="home-progress-ring" viewBox="0 0 120 120">
            <circle
              className="home-progress-bg"
              cx="60"
              cy="60"
              r="52"
            />
            <circle
              className="home-progress-fill"
              cx="60"
              cy="60"
              r="52"
              style={{
                strokeDasharray: 326.7,
                strokeDashoffset: 326.7 - (326.7 * progress) / 100,
              }}
            />
          </svg>
          <div className="home-progress-inner">
            <span className="home-timer">{formatTime(remainingSeconds)}</span>
          </div>
        </div>
        <h2 className="home-title">До перерыва</h2>
        <p className="home-hint">
          {isPaused ? 'Таймер на паузе' : 'Оставшееся время активной работы'}
        </p>
        <div className="home-actions">
          <button
            type="button"
            className={`btn btn-pause ${isPaused ? 'btn-resume' : ''}`}
            onClick={togglePause}
          >
            {isPaused ? 'Продолжить' : 'Пауза'}
          </button>
          <button type="button" className="btn btn-reset" onClick={reset}>
            Сбросить
          </button>
        </div>
      </div>

      <div className="home-tip-card">
        <span className="home-tip-icon">💡</span>
        <span className="home-tip-text">{tip ?? '…'}</span>
      </div>
    </div>
  );
}
