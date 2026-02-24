Еслихотите добавить еще музыки, то добавляются они уже в виде **zen-melody-N.mp3**, где N это номер песни.
Дополнительно нужно добавить в Zen.jsx строчки кода на примере:
```
const ZEN_MELODY_FILES = [
    './zen-melody.mp3',
    './zen-melody-2.mp3',
    './zen-melody-3.mp3',
    ...
    './zen-melody-N.mp3',
  ];
```
После нужно будет пересобрать проект командой
```
npm run electron:build
```
