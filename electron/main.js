const { app, BrowserWindow, Tray, Menu, Notification, powerMonitor, nativeImage, ipcMain, globalShortcut } = require('electron');
const path = require('path');

// При автозапуске (например из shell:startup) CWD может быть не папка приложения —
// из-за этого Chromium не находит ICU data (icudtl.dat) и выдаёт ERROR: Invalid file descriptor to ICU data.
if (app.isPackaged && process.platform === 'win32') {
  try {
    process.chdir(path.dirname(process.execPath));
  } catch (_) {}
}

const Store = require('electron-store');

app.disableHardwareAcceleration();

app.setName('Time Break');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.timebreak.app');
}

let store;
let statsStore;

const BREAK_TIPS = [
  'Закройте глаза на 20 секунд',
  'Посмотрите вдаль 30 секунд',
  'Потянитесь вверх, в стороны',
  'Сделайте вращения головой',
  'Массаж шеи и плеч',
  'Моргайте 10 раз быстро',
  'Встаньте и пройдитесь',
  'Наклоны в стороны',
  'Вращения плечами',
  'Глубокий вдох и выдох 3 раза',
  // добавлять советы
];

const APP_NAME = 'Time Break';
let tray = null;
let settingsWindow = null;
let activeSeconds = 0;
let timerInterval = null;
let isPaused = false;
let isQuitting = false;
let isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function getWindowUrl() {
  if (isDev) {
    return 'http://localhost:5173';
  }
  return `file://${path.join(__dirname, '../dist/index.html')}`;
}

const iconDir = path.join(__dirname, '..', 'icon');

function getAppIconPath() {
  const fs = require('fs');
  let dir = iconDir;
  if (app.isPackaged && process.resourcesPath) {
    dir = path.join(process.resourcesPath, 'icon');
    if (!fs.existsSync(dir)) {
      dir = path.join(process.resourcesPath, 'app.asar.unpacked', 'icon');
    }
  }
  if (!fs.existsSync(dir)) return null;
  const ico = path.join(dir, 'icon.ico');
  const png = path.join(dir, 'icon.png');
  if (fs.existsSync(ico)) return ico;
  if (fs.existsSync(png)) return png;
  return null;
}

function getIconDir() {
  if (app.isPackaged && process.resourcesPath) {
    const fs = require('fs');
    const direct = path.join(process.resourcesPath, 'icon');
    if (fs.existsSync(direct)) return direct;
    return path.join(process.resourcesPath, 'app.asar.unpacked', 'icon');
  }
  return iconDir;
}


function getAppIconImage() {
  const fs = require('fs');
  const iconPath = getAppIconPath();
  if (!iconPath) return null;
  let img = nativeImage.createFromPath(iconPath);
  if (img.isEmpty()) {
    try {
      const buf = fs.readFileSync(iconPath);
      img = nativeImage.createFromBuffer(buf);
    } catch (e) {}
  }
  return img.isEmpty() ? null : img;
}

// это замена иконки если не прогрузилась или баг
const TRAY_ICON_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function createTrayIcon() {
  const fs = require('fs');
  const dir = getIconDir();
  const candidates = [
    path.join(dir, 'icon.png'),
    path.join(dir, 'icon.ico'),
    path.join(dir, 'tray.png'),
    path.resolve(__dirname, 'tray-icon.png'),
  ];
  for (const iconPath of candidates) {
    if (fs.existsSync(iconPath)) {
      let img = nativeImage.createFromPath(iconPath);
      if (img.isEmpty()) {
        const buf = fs.readFileSync(iconPath);
        img = nativeImage.createFromBuffer(buf);
      }
      if (!img.isEmpty()) {
        const size = process.platform === 'win32' ? 32 : 16;
        const resized = img.resize({ width: size, height: size });
        return resized.isEmpty() ? img : resized;
      }
    }
  }
  let img = nativeImage.createFromBuffer(Buffer.from(TRAY_ICON_BASE64, 'base64'));
  if (img.isEmpty()) img = nativeImage.createFromDataURL('data:image/png;base64,' + TRAY_ICON_BASE64);
  if (img.isEmpty()) return img;
  const size = process.platform === 'win32' ? 32 : 16;
  const resized = img.resize({ width: size, height: size });
  return resized.isEmpty() ? img : resized;
}

function showNotification(title, body, duration = 5) {
  if (Notification.isSupported()) {
    const opts = { title, body };
    const img = getAppIconImage();
    if (img) opts.icon = img;
    new Notification(opts).show();
  }
}

function formatWorkTime(minutes) {
  if (minutes === 60) return 'час';
  if (minutes < 60) return `${minutes} минут`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hours} ${hours < 5 ? 'часа' : 'часов'}`;
  return `${hours} ч ${mins} мин`;
}

function getRandomTip() {
  return BREAK_TIPS[Math.floor(Math.random() * BREAK_TIPS.length)];
}

function showBreakNotification() {
  const minutes = store.get('work_limit_minutes', 60);
  const text = formatWorkTime(minutes);
  const body = store.get('tips_in_notification', true)
    ? `Вы работаете уже больше ${text}. ${getRandomTip()}.`
    : `Вы работаете уже больше ${text}. Встаньте, сделайте разминку.`;
  showNotification('Время разминки', body, 10);
}

function getIdleSeconds() {
  return powerMonitor.getSystemIdleTime();
}

function runTimer() {
  if (timerInterval) clearInterval(timerInterval);
  const TICK_MS = 1000;

  timerInterval = setInterval(() => {
    if (isPaused) return;
    const workLimit = store.get('work_limit_minutes', 60) * 60;
    const idleThreshold = store.get('idle_threshold', 120);
    const idle = getIdleSeconds();

    if (idle < idleThreshold) {
      activeSeconds += 1;
      if (activeSeconds >= workLimit) {
        showBreakNotification();
        const today = new Date().toISOString().slice(0, 10);
        const stats = statsStore.get('daily', {});
        const workStats = statsStore.get('workSeconds', {});
        stats[today] = (stats[today] || 0) + 1;
        workStats[today] = (workStats[today] || 0) + workLimit;
        statsStore.set('daily', stats);
        statsStore.set('workSeconds', workStats);
        activeSeconds = 0;
      }
    } else {
      activeSeconds = 0;
    }
  }, TICK_MS);
}

function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.setBackgroundColor('#1a1a2e');
    settingsWindow.show();
    settingsWindow.focus();
    settingsWindow.webContents.reload();
    return;
  }

  const iconPath = getAppIconPath();
  const iconImage = getAppIconImage();

  settingsWindow = new BrowserWindow({
    width: 600,
    height: 700,
    minWidth: 420,
    minHeight: 520,
    title: 'Настройки — Time Break',
    backgroundColor: '#1a1a2e',
    icon: iconImage || iconPath || undefined,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  settingsWindow.loadURL(getWindowUrl());
  settingsWindow.setMenu(null);

  settingsWindow.once('ready-to-show', () => {
    settingsWindow.show();
  });

  settingsWindow.on('show', () => {
    if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.webContents) {
      settingsWindow.webContents.send('window-shown');
    }
  });

  settingsWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      settingsWindow.hide();
    }
  });

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

function setupTray() {
  try {
    const icon = createTrayIcon();
    if (icon.isEmpty()) {
      console.error('Time Break: не удалось загрузить иконку трея');
      return;
    }

    tray = new Tray(icon);
    tray.setToolTip(APP_NAME);
  } catch (err) {
    console.error('Time Break: ошибка создания трея', err);
    return;
  }

  const updateContextMenu = () => {
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Настройки', click: () => createSettingsWindow() },
      { label: 'Сбросить таймер', click: () => { activeSeconds = 0; } },
      { label: isPaused ? 'Продолжить' : 'Пауза', click: () => { isPaused = !isPaused; updateContextMenu(); } },
      { type: 'separator' },
      { label: 'Выход', click: () => quitApp() },
    ]);
    tray.setContextMenu(contextMenu);
  };

  updateContextMenu();
  tray.on('click', () => createSettingsWindow());

  setInterval(() => {
    if (!tray || tray.isDestroyed()) return;
    const remaining = Math.max(0, store.get('work_limit_minutes', 60) * 60 - activeSeconds);
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    const status = isPaused ? 'Пауза' : `${m}:${s.toString().padStart(2, '0')}`;
    tray.setToolTip(`${APP_NAME} — до перерыва: ${status}`);
  }, 1000);
}

function quitApp() {
  isQuitting = true;
  globalShortcut.unregisterAll();
  if (timerInterval) clearInterval(timerInterval);
  if (settingsWindow && !settingsWindow.isDestroyed()) settingsWindow.destroy();
  if (tray) tray.destroy();
  app.exit(0);
}

ipcMain.handle('get-settings', () => (store ? store.store : {}));
ipcMain.handle('get-random-break-tip', () => getRandomTip());
ipcMain.handle('get-timer-state', () => ({
  activeSeconds,
  workLimitSeconds: store ? store.get('work_limit_minutes', 60) * 60 : 3600,
  isPaused,
}));
ipcMain.handle('set-pause', (_, paused) => {
  isPaused = !!paused;
  return true;
});
ipcMain.handle('reset-timer', () => {
  activeSeconds = 0;
  return true;
});
ipcMain.handle('get-stats', () => (statsStore ? statsStore.store : {}));
ipcMain.on('quit-app', () => quitApp());
ipcMain.handle('save-settings', (_, settings) => {
  if (!store) return false;
  store.set(settings);
  runTimer();
  return true;
});

app.whenReady().then(() => {
  store = new Store({
    defaults: {
      work_limit_minutes: 60,
      idle_threshold: 120,
      check_interval: 30,
      show_on_startup: true,
      tips_in_notification: true,
    },
  });
  statsStore = new Store({ name: 'stats' });

  if (process.platform !== 'win32') {
    console.warn('Приложение оптимизировано для Windows.');
  }

  setupTray();
  runTimer();

  try {
    globalShortcut.register('CommandOrControl+Shift+B', () => {
      isPaused = !isPaused;
    });
  } catch (e) {
    console.warn('Горячая клавиша не зарегистрирована:', e.message);
  }

  const showOnStartup = store.get('show_on_startup', true);
  if (showOnStartup) {
    createSettingsWindow();
  }

  const minutes = store.get('work_limit_minutes', 60);
  showNotification(
    'Time Break запущен',
    `Отсчёт времени за компьютером начался. Напоминание о разминке — через ${minutes} минут.`
  );
});

app.on('window-all-closed', () => {
  if (process.platform === 'darwin') {
    app.dock?.hide();
  }
});

app.on('before-quit', (e) => {
  if (!isQuitting) {
    e.preventDefault();
    if (settingsWindow && !settingsWindow.isDestroyed()) {
      settingsWindow.hide();
    }
  }
});
