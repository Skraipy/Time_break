import { useState } from 'react';
import './Settings.css';

export default function Settings({ initialSettings }) {
  const [workLimit, setWorkLimit] = useState(String(initialSettings.work_limit_minutes ?? 60));
  const [idleThreshold, setIdleThreshold] = useState(String(initialSettings.idle_threshold ?? 120));
  const [checkInterval, setCheckInterval] = useState(String(initialSettings.check_interval ?? 30));
  const [showOnStartup, setShowOnStartup] = useState(initialSettings.show_on_startup ?? true);
  const [tipsInNotification, setTipsInNotification] = useState(initialSettings.tips_in_notification ?? true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const validate = () => {
    const minutes = parseInt(workLimit.trim() || '0', 10);
    if (minutes < 1) {
      setError('Время работы должно быть не менее 1 минуты.');
      return null;
    }
    if (minutes > 1440) {
      setError('Время работы не должно превышать 1440 минут (24 часа).');
      return null;
    }
    const idle = parseInt(idleThreshold.trim() || '0', 10);
    if (idle < 10) {
      setError('Порог простоя должен быть не менее 10 секунд.');
      return null;
    }
    if (idle > 3600) {
      setError('Порог простоя не должен превышать 3600 секунд (1 час).');
      return null;
    }
    const interval = parseInt(checkInterval.trim() || '0', 10);
    if (interval < 5) {
      setError('Интервал проверки должен быть не менее 5 секунд.');
      return null;
    }
    if (interval > 300) {
      setError('Интервал проверки не должен превышать 300 секунд (5 минут).');
      return null;
    }
    return { work_limit_minutes: minutes, idle_threshold: idle, check_interval: interval, show_on_startup: showOnStartup, tips_in_notification: tipsInNotification };
  };

  const handleSave = async () => {
    setError('');
    const data = validate();
    if (!data) return;
    try {
      if (window.electronAPI?.saveSettings) {
        await window.electronAPI.saveSettings(data);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError('Не удалось сохранить настройки.');
    }
  };

  const handleExit = () => {
    if (window.electronAPI?.quit) {
      window.electronAPI.quit();
    } else {
      window.close?.();
    }
  };

  return (
    <div className="settings">

      <div className="settings-card">
        <form
          className="settings-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
        >
          <label>
            Время работы до напоминания (минуты):
            <input
              type="number"
              value={workLimit}
              onChange={(e) => setWorkLimit(e.target.value)}
              placeholder="минуты"
              min={1}
              max={1440}
            />
          </label>
          <label>
            Порог простоя (сек без активности = перерыв):
            <input
              type="number"
              value={idleThreshold}
              onChange={(e) => setIdleThreshold(e.target.value)}
              placeholder="секунды"
              min={10}
              max={3600}
            />
          </label>
          <label>
            Интервал проверки активности (секунды):
            <input
              type="number"
              value={checkInterval}
              onChange={(e) => setCheckInterval(e.target.value)}
              placeholder="секунды"
              min={5}
              max={300}
            />
          </label>
          <label className="settings-checkbox">
            <input
              type="checkbox"
              checked={showOnStartup}
              onChange={(e) => setShowOnStartup(e.target.checked)}
            />
            Показывать окно при запуске
          </label>
          <label className="settings-checkbox">
            <input
              type="checkbox"
              checked={tipsInNotification}
              onChange={(e) => setTipsInNotification(e.target.checked)}
            />
            Совет в уведомлении
          </label>
          <p className="settings-hint">
            Уведомления показываются системой Windows в углу экрана поверх других окон и игр. Если не видите их во время игры — разрешите уведомления для приложения в Параметры → Система → Уведомления (и отключите режим концентрации для Time Break).
          </p>
        </form>
      </div>

      {error && <p className="settings-error">{error}</p>}
      {saved && <p className="settings-success">Настройки сохранены</p>}

      <div className="settings-actions">
        <button type="button" className="btn btn-exit" onClick={handleExit}>
          Выход
        </button>
        <button type="button" className="btn btn-save" onClick={handleSave}>
          Сохранить
        </button>
      </div>
    </div>
  );
}
