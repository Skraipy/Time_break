import { useState, useEffect } from 'react';
import './Stats.css';

function formatDuration(seconds) {
  if (seconds < 60) return `${seconds} сек`;
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  const mins = m % 60;
  if (h === 0) return `${mins} мин`;
  return mins > 0 ? `${h} ч ${mins} мин` : `${h} ч`;
}

function formatDate(iso, options = {}) {
  const d = new Date(iso + 'T12:00:00');
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Сегодня';
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Вчера';
  return d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
    ...options,
  });
}

function getWeekStart(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - (day === 0 ? 6 : day - 1);
  d.setDate(diff);
  return d.toISOString().slice(0, 10);
}

function getMonthStart(date) {
  return date.slice(0, 7) + '-01';
}

export default function Stats() {
  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState(null);
  const [timerState, setTimerState] = useState(null);

  useEffect(() => {
    const load = async () => {
      if (!window.electronAPI) return;
      try {
        const [s, cfg, t] = await Promise.all([
          window.electronAPI.getStats(),
          window.electronAPI.getSettings?.() || Promise.resolve({}),
          window.electronAPI.getTimerState?.() || Promise.resolve(null),
        ]);
        setStats(s || {});
        setSettings(cfg || { work_limit_minutes: 60 });
        setTimerState(t);
      } catch {
        setStats({});
        setSettings({ work_limit_minutes: 60 });
      }
    };
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  if (!stats) {
    return (
      <div className="stats">
        <div className="stats-loading">Загрузка…</div>
      </div>
    );
  }

  const daily = stats.daily || {};
  const workSeconds = stats.workSeconds || {};
  const workLimitMin = settings?.work_limit_minutes ?? 60;
  const workLimitSec = workLimitMin * 60;
  const today = new Date().toISOString().slice(0, 10);

  const dates = Object.keys(daily).sort((a, b) => b.localeCompare(a));
  const totalBreaks = Object.values(daily).reduce((a, b) => a + b, 0);

  const todayBreaks = daily[today] || 0;
  const todayWorkSec = (workSeconds[today] || 0) + (timerState?.activeSeconds || 0);
  const weekStart = getWeekStart(today);
  const weekBreaks = dates
    .filter((d) => d >= weekStart)
    .reduce((sum, d) => sum + (daily[d] || 0), 0);
  const weekWorkSec = dates
    .filter((d) => d >= weekStart)
    .reduce((sum, d) => sum + (workSeconds[d] || daily[d] * workLimitSec), 0);
  const monthStart = getMonthStart(today);
  const monthBreaks = dates
    .filter((d) => d >= monthStart)
    .reduce((sum, d) => sum + (daily[d] || 0), 0);
  const monthWorkSec = dates
    .filter((d) => d >= monthStart)
    .reduce((sum, d) => sum + (workSeconds[d] || daily[d] * workLimitSec), 0);

  let streak = 0;
  const sortedDates = [...dates].sort((a, b) => b.localeCompare(a));
  let checkDate = new Date(today);
  for (let i = 0; i < 365; i++) {
    const ds = checkDate.toISOString().slice(0, 10);
    if ((daily[ds] || 0) >= 1) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  const daysWithData = dates.length;
  const avgPerDay = daysWithData > 0 ? (totalBreaks / daysWithData).toFixed(1) : '0';
  const bestDay = dates.length
    ? dates.reduce((best, d) => ((daily[d] || 0) > (daily[best] || 0) ? d : best), dates[0])
    : null;

  const maxBreaks = Math.max(1, ...Object.values(daily));
  const chartDates = dates.slice(0, 14).reverse();

  return (
    <div className="stats">
      <div className="stats-grid">
        <div className="stats-card stats-card-compact">
          <span className="stats-value">{todayBreaks}</span>
          <span className="stats-label">Сегодня</span>
          <span className="stats-sublabel">{formatDuration(todayWorkSec)} работы</span>
        </div>
        <div className="stats-card stats-card-compact">
          <span className="stats-value">{weekBreaks}</span>
          <span className="stats-label">Неделя</span>
          <span className="stats-sublabel">{formatDuration(weekWorkSec)}</span>
        </div>
        <div className="stats-card stats-card-compact">
          <span className="stats-value">{monthBreaks}</span>
          <span className="stats-label">Месяц</span>
          <span className="stats-sublabel">{formatDuration(monthWorkSec)}</span>
        </div>
        <div className="stats-card stats-card-compact">
          <span className="stats-value">{totalBreaks}</span>
          <span className="stats-label">Всего</span>
          <span className="stats-sublabel">{daysWithData} дней</span>
        </div>
      </div>

      <div className="stats-row-cards">
        <div className="stats-card">
          <h3 className="stats-subtitle">Серия</h3>
          <p className="stats-streak">{streak} {streak === 1 ? 'день' : streak < 5 ? 'дня' : 'дней'} подряд</p>
          <p className="stats-hint">дней с хотя бы одним перерывом</p>
        </div>
        <div className="stats-card">
          <h3 className="stats-subtitle">В среднем</h3>
          <p className="stats-avg">{avgPerDay} перерывов в день</p>
          {bestDay && (
            <p className="stats-best">
              Рекорд: {daily[bestDay]} — {formatDate(bestDay)}
            </p>
          )}
        </div>
      </div>

      {chartDates.length > 0 && (
        <div className="stats-card">
          <h3 className="stats-subtitle">Последние 14 дней</h3>
          <div className="stats-chart">
            {chartDates.map((date) => {
              const count = daily[date] || 0;
              const pct = Math.round((count / maxBreaks) * 100);
              return (
                <div key={date} className="stats-chart-bar-wrap" title={`${formatDate(date)}: ${count}`}>
                  <div
                    className="stats-chart-bar"
                    style={{ height: `${Math.max(4, pct)}%` }}
                  />
                  <span className="stats-chart-label">{formatDate(date, { day: 'numeric', month: 'numeric' })}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {dates.length > 0 && (
        <div className="stats-card">
          <h3 className="stats-subtitle">По дням</h3>
          <ul className="stats-list">
            {dates.slice(0, 21).map((date) => {
              const count = daily[date] || 0;
              const work = workSeconds[date] ?? count * workLimitSec;
              return (
                <li key={date} className="stats-row">
                  <span className="stats-date">{formatDate(date)}</span>
                  <span className="stats-meta">
                    {count} перерывов · {formatDuration(work)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
