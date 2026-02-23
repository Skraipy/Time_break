/**
 * 1) Приводит icon/icon.png к 256x256, если меньше.
 * 2) Генерирует icon/icon.ico из PNG (нужно для иконки exe в Windows).
 * Запуск: npm run icon:resize
 */
const fs = require('fs');
const path = require('path');

const iconDir = path.join(__dirname, '..', 'icon');
const pngPath = path.join(iconDir, 'icon.png');
const icoPath = path.join(iconDir, 'icon.ico');
const MIN_SIZE = 256;

if (!fs.existsSync(pngPath)) {
  console.warn('icon/icon.png не найден.');
  process.exit(0);
}

const sharp = require('sharp');
const pngToIco = require('png-to-ico');

function ensurePngSize() {
  return sharp(pngPath).metadata().then((meta) => {
    const w = meta.width || 0;
    const h = meta.height || 0;
    if (w >= MIN_SIZE && h >= MIN_SIZE) {
      console.log('icon.png уже не меньше 256x256.');
      return;
    }
    const size = Math.max(MIN_SIZE, w, h);
    const tmpPath = pngPath + '.tmp';
    return sharp(pngPath)
      .resize(size, size)
      .png()
      .toFile(tmpPath)
      .then(() => {
        fs.renameSync(tmpPath, pngPath);
        console.log('icon.png приведён к ' + size + 'x' + size + '.');
      });
  });
}

function buildIco() {
  return pngToIco(pngPath)
    .then((buf) => {
      fs.writeFileSync(icoPath, buf);
      console.log('icon.ico создан (для exe и установщика).');
    });
}

ensurePngSize()
  .then(buildIco)
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
