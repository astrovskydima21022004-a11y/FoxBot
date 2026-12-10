# FoxBot

Discord-бот для заявок и отчётов по мероприятиям + десктопная панель управления на Electron.

## Структура проекта

```
index.js            headless-точка входа для хостинга (node index.js)
bot/
  bot.cjs           вся логика бота (discord.js), не зависит от Electron
  api.cjs           HTTP API для удалённой панели
  data-dir.cjs      каталог хранения applications.json и reports.json
electron/           десктопное приложение (main + preload + обёртка бота)
src/                интерфейс панели (React + Vite)
```

Логика бота одна и та же: десктоп запускает её через Electron, хостинг — через `index.js`.

## Запуск на хостинге

Требуется Node.js 18+.

1. Склонируйте репозиторий на хостинг.
2. Установите зависимости:

   ```bash
   npm install --omit=dev
   ```

3. Задайте токен бота одним из способов:
   - переменная окружения `DISCORD_TOKEN` или `DISCORD_BOT_TOKEN` (Bothost передаёт токен как `DISCORD_BOT_TOKEN` автоматически);
   - файл `.env` рядом с `index.js` (скопируйте `.env.example`).

4. Команда запуска:

   ```bash
   node index.js
   ```

5. В Developer Portal включите **Server Members Intent** (вкладка Bot), иначе бот не запустится.

Переменные окружения:

| Переменная | Обязательна | Описание |
|---|---|---|
| `DISCORD_TOKEN` / `DISCORD_BOT_TOKEN` | да | Токен бота (на Bothost используется `DISCORD_BOT_TOKEN`) |
| `DATA_DIR` | нет | Каталог данных, по умолчанию `./data` |
| `PANEL_API_KEY` | для панели | Ключ доступа к HTTP API; без него API отвечает 503 |
| `PORT` / `API_PORT` | нет | Порт API, по умолчанию 3000 |

### Bothost

- Ветка репозитория: `main`.
- Главный файл: `index.js` (определяется автоматически).
- Токен добавлять вручную не нужно: Bothost передаёт его в `DISCORD_BOT_TOKEN`.
- Данные сохраняются в `/app/data` (Bothost задаёт `DATA_DIR` сам).
- Для удалённой панели добавьте переменную `PANEL_API_KEY` и подключите домен (вкладка «Домен», внутренний порт 3000).
- Кастомный Dockerfile не включайте: автосборка Node.js надёжнее.

### Обновление на хостинге

```bash
git pull
npm install --omit=dev
```

Затем перезапустите процесс бота.

## Десктопная панель

```bash
npm install
npm run dev       # режим разработки
npm run desktop   # запуск Electron из собранного dist
npm start         # headless-бот (node index.js)
npm run dist      # portable-сборка в release/
```

Сборка на Windows: `build.ps1`.

## Панель через сервер

Приложение может не запускать бота локально, а подключаться к нему на хостинге.

1. В Bothost добавьте `PANEL_API_KEY` и подключите домен (вкладка «Домен», внутренний порт 3000).
2. В приложении на экране «Подключение к серверу» укажите адрес домена и этот ключ.
3. Приложение опрашивает `/api/state` и отправляет действия в API.

Эндпоинты: `GET /health`, `GET /api/state`, `POST /api/bot/restart`, `POST /api/bot/refresh`,
`POST /api/guilds/select`, `POST /api/roles/toggle`, `POST /api/applications/:id/approve|reject`,
`POST /api/applications/config`, `POST /api/panels/applications/publish`,
`POST /api/panels/reports/publish`, `POST /api/reports/digest`.

## Данные

Бот хранит заявки и отчёты в JSON:

- `applications.json`
- `reports.json`

На хостинге — в каталоге `DATA_DIR` (по умолчанию `data/`, в git не попадает).
На десктопе — в каталоге Electron `userData` (`%APPDATA%\FoxBot` или `%APPDATA%\foxbot-launcher`).

При переносе с десктопа на хостинг скопируйте эти два файла в `data/`.

## Безопасность

- Токен бота не хранится в репозитории: только переменные окружения или `.env` (он в `.gitignore`).
- Никогда не коммитьте `.env` и файлы из `data/`.
