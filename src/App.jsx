import { useState, useEffect } from 'react';
import Home from './components/Home';
import Settings from './components/Settings';
import Stats from './components/Stats';
import Zen from './components/Zen';
import './App.css';

const TABS = [
  { id: 'home', label: 'Главная' },
  { id: 'zen', label: 'Дзен' },
  { id: 'settings', label: 'Настройки' },
  { id: 'stats', label: 'Статистика' },
];


export default function App() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('home');
  const [refreshKey, setRefreshKey] = useState(0);
  const isElectron = typeof window.electronAPI !== 'undefined';

  useEffect(() => {
    if (!isElectron) {
      setLoading(false);
      return;
    }
    if (window.electronAPI?.getSettings) {
      window.electronAPI.getSettings().then((s) => {
        setSettings(s || {});
        setLoading(false);
      }).catch(() => {
        setSettings({});
        setLoading(false);
      });
    } else {
      setSettings({ work_limit_minutes: 60, idle_threshold: 120, check_interval: 30, show_on_startup: true });
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isElectron || !window.electronAPI?.onWindowShown) return;
    const cleanup = window.electronAPI.onWindowShown(() => {
      window.electronAPI.getSettings?.().then((s) => {
        setSettings(s || {});
        setRefreshKey((k) => k + 1);
      }).catch(() => {});
      requestAnimationFrame(() => { document.body.offsetHeight; });
    });
    return cleanup;
  }, []);

  if (!isElectron) {
    return (
      <div className="app-browser-message">
        <p className="app-browser-title">Time Break</p>
        <p>Откройте приложение через иконку в системном трее.</p>
      </div>
    );
  }

  if (loading || !settings) {
    return (
      <div className="app-loading">
        Загрузка…
      </div>
    );
  }

  return (
    <div className="app">
      <nav className="app-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`app-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.icon && <span className="app-tab-icon">{tab.icon}</span>}
            {tab.label}
          </button>
        ))}
      </nav>


      <main className="app-content">
        {activeTab === 'home' && <Home key={refreshKey} />}
        {activeTab === 'zen' && <Zen key={refreshKey} />}
        {activeTab === 'stats' && <Stats key={refreshKey} />}
        {activeTab === 'settings' && <Settings key={refreshKey} initialSettings={settings} />}
      </main>
    </div>
  );
}
