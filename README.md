# Контент-ферма: Shorts о стартапах

Полностью автоматический конвейер. Два раза в день он сам выпускает вертикальное видео (Shorts) о свежей новости из мира стартапов и публикует его на YouTube.

```
RSS (TechCrunch, Crunchbase) + Hacker News
        │  свежие истории, которые ещё не выходили
        ▼
Claude: выбирает лучшую историю и пишет сценарий (хук, 4–7 сцен, заголовок, описание, хэштеги)
        ▼
Озвучка: Microsoft Edge TTS (бесплатно) или ElevenLabs (лучше качество) + тайминги слов
        ▼
Remotion: видео 1080×1920, анимированные заголовки, субтитры с подсветкой слов
        ▼
YouTube Data API: загрузка как Shorts → история записывается в data/state.json
```

По расписанию всё запускает GitHub Actions (`.github/workflows/content-farm.yml`), сервер не нужен.

## Структура

| Путь | Что внутри |
|---|---|
| `pipeline/run.ts` | Оркестратор одного цикла |
| `pipeline/sources.ts` | Сбор новостей и текстов статей |
| `pipeline/script.ts` | Промпт и схема сценария для Claude |
| `pipeline/tts.ts` | Озвучка и тайминги слов |
| `pipeline/timeline.ts` | Привязка сцен и субтитров ко времени |
| `pipeline/render.ts` | Рендер через Remotion |
| `pipeline/youtube.ts` | Загрузка на YouTube |
| `src/video/` | Шаблон видео (React/Remotion) |
| `data/state.json` | Истории, которые уже вышли (защита от повторов) |

## Запуск на своём компьютере

```bash
npm install
```

```bash
pip install edge-tts
```

```bash
cp .env.example .env
```

Заполните `.env`. Проверить шаблон видео без ключей:

```bash
npm run farm:test
```

Полный цикл без загрузки на YouTube (нужен `ANTHROPIC_API_KEY`):

```bash
npm run farm:dry
```

Готовое видео и сценарий появятся в `out/`. Редактировать дизайн удобно в Remotion Studio:

```bash
npm run dev
```

## Настройка YouTube (один раз)

1. В [Google Cloud Console](https://console.cloud.google.com/) создайте проект и включите **YouTube Data API v3**.
2. Настройте **OAuth consent screen** (External) и переведите приложение в статус **In production**. В статусе *Testing* refresh-токен перестаёт работать через 7 дней, и ферма молча остановится.
3. Создайте **OAuth client ID** типа *Web application*. В поле **Authorized redirect URIs** добавьте `https://developers.google.com/oauthplayground`. Сохраните client ID и client secret.
4. Получите refresh-токен прямо в браузере, ничего не устанавливая:
   1. Откройте [OAuth 2.0 Playground](https://developers.google.com/oauthplayground).
   2. Нажмите на шестерёнку справа вверху, отметьте **Use your own OAuth credentials** и вставьте client ID и secret.
   3. Слева, в поле *Input your own scopes*, введите `https://www.googleapis.com/auth/youtube.upload` и нажмите **Authorize APIs**.
   4. Войдите в Google-аккаунт, к которому привязан канал, и разрешите доступ. Если Google предупредит, что приложение не проверено, нажмите **Дополнительно → Перейти на страницу**.
   5. Нажмите **Exchange authorization code for tokens** и скопируйте **Refresh token**.

   Есть и другой способ, если на компьютере установлен Node.js. Создайте OAuth client типа *Desktop app*, впишите client ID и secret в `.env` и выполните команду ниже:

   ```bash
   npm run youtube:auth
   ```

5. **Важно.** Пока Google не проверил API-проект, все видео, загруженные через API, получают статус *private*. Чтобы ролики выходили публично, подайте заявку на [аудит YouTube API](https://support.google.com/youtube/contact/yt_api_form). До одобрения ферма работает, но видео нужно публиковать вручную.
6. Квота по умолчанию: 10 000 единиц в сутки, одна загрузка стоит около 1 600 (актуальную цену проверьте в документации API). Это примерно 6 видео в день.

## Реалистичный голос и музыка (ElevenLabs)

Без ключа ElevenLabs ферма озвучивает ролики бесплатным голосом Microsoft Edge и выпускает их без музыки. С ключом:

- **Голос:** модель `eleven_v4`. Если она не вернёт тайминги слов, ферма возьмёт `eleven_multilingual_v2`. Если ElevenLabs недоступен (кончились кредиты), ролик всё равно выйдет с голосом Edge.
- **Музыка:** Claude выбирает настроение ролика (`upbeat`, `inspiring`, `tense`, `chill`). Для каждого настроения ферма один раз генерирует до 3 инструментальных треков по 90 секунд, сохраняет их в `public/music/<настроение>/` и дальше использует повторно. Свои лицензированные `.mp3` можно просто положить в эти папки.

Настройка:
1. Зарегистрируйтесь на [elevenlabs.io](https://elevenlabs.io) и оформите план **Starter** или выше. На бесплатном плане голоса из библиотеки через API недоступны, а музыку нельзя использовать коммерчески. Одного Starter хватает на 2 ролика в день.
2. **Developers → API Keys → Create API Key.** Если ключ с ограничениями, разрешите *Text to Speech*, *Music Generation* и *Voices (read)*.
3. Добавьте ключ в GitHub как секрет `ELEVENLABS_API_KEY`.
4. Выберите голос: **Voice Library** → фильтр *Language: Russian* → прослушайте → **Add to my voices**. В **My Voices** скопируйте *Voice ID* и добавьте его в GitHub как **переменную** (вкладка *Variables*, не *Secrets*) `ELEVENLABS_VOICE_ID`.
5. Громкость музыки задаётся переменной `MUSIC_VOLUME` (по умолчанию `0.08`). Чтобы выключить музыку, задайте переменную `MUSIC` со значением `false`.

## Автозапуск на GitHub Actions

1. Создайте приватный репозиторий и запушьте туда проект.
2. Добавьте секреты в **Settings → Secrets and variables → Actions → Secrets**: `ANTHROPIC_API_KEY`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` и по желанию `ELEVENLABS_API_KEY`.
3. По желанию задайте переменные (вкладка **Variables**): `BRAND_NAME`, `CONTENT_LANG`, `EDGE_VOICE`, `YOUTUBE_PRIVACY`, `RSS_FEEDS`.
4. Первый раз запустите вручную: **Actions → content-farm → Run workflow**, отметьте *dry_run* и скачайте видео из артефактов.
5. Дальше ферма работает сама в 09:17 и 18:17 по Москве. Расписание меняется в `cron` внутри workflow.

## Сколько это стоит

- Claude (сценарий): порядка нескольких центов за ролик (≈15–20 тыс. входных токенов).
- Озвучка Edge TTS бесплатна. ElevenLabs стоит от $5 в месяц.
- GitHub Actions бесплатен для публичных репозиториев. Для приватных бесплатно 2 000 минут в месяц, а один ролик занимает около 5 минут.
- Remotion бесплатен для частных лиц и команд до 3 человек. Компании нужна [лицензия](https://www.remotion.dev/docs/license).

## Что учесть

- **Монетизация.** YouTube не монетизирует «неаутентичный», массово штампованный контент. Чтобы канал прошёл проверку в партнёрскую программу, ролики должны давать ценность: конкретные факты, свой взгляд и разнообразие подачи. Промпт уже требует фактов только из статьи и без выдумок. Со временем стоит разнообразить шаблоны и голоса.
- **Точность.** Claude пишет только по тексту статьи, но полный автомат всё равно может ошибиться. Сценарий каждого ролика сохраняется в `out/<id>.json` и в артефактах Actions. Время от времени просматривайте его.
- **TikTok и Instagram.** API публикации TikTok требует проверки приложения, Instagram Reels требует бизнес-аккаунт и публичный URL видео. Эти площадки удобно добавить следующим шагом через `pipeline/`.

## Идеи для развития

- Фоновое стоковое видео по теме сцены (Pexels API) вместо абстрактного фона.
- Несколько вариантов шаблона и голоса, которые чередуются.
- Telegram-уведомление с превью после каждой публикации.
- Публикация в TikTok и Instagram Reels.
