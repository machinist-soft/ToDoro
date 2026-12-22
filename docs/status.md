# Статус проекта

Живой документ: где проект сейчас, что сломано, что делать дальше. Обновляется после каждой законченной задачи. Читать первым при начале новой сессии.

Последнее обновление: 22.12.2026 (история main переписана — убраны ФИО и корпоративный e-mail владельца).

## Коротко

ToDoro `2.29.1`: настольное приложение (Python/Tkinter + SQLite) и Android-приложение (Kotlin/Compose) в `android/`. Проект переведён на правила шаблона: добавлены `AGENTS.md`, `opencode.json`, `.opencode/agents`, `.opencode/skills`, плагин `session-board`, память проекта (`docs/status.md`, `docs/contract.md`, `docs/techdebt.md`, `DESIGN.md`), окружение `.venv` и `requirements.txt`. Старые `.claude/` и `CLAUDE.md` удалены.

## 2026-12-22 — история main переписана: убраны ФИО и корпоративный e-mail (main)

- Из истории `main` убраны реальное ФИО и корпоративный e-mail владельца: коммиты `5c17acb` и `728b61d` переписаны (`165f4dc` и `1e35319`), автор и коммиттер — `Machinist <38082045+machinist-dev@users.noreply.github.com>`. Файлы не менялись (`git diff` пуст), тесты — 1285 OK.
- Force-push выполнен с `--force-with-lease`; локальная резервная ветка `backup-main-before-scrub` указывает на старую историю (на remote не отправлять).
- Осталось: старые SHA на GitHub могут ещё открываться по прямой ссылке; в старой истории есть noreply-логин `amfilippov` (штатный формат GitHub, не ФИО и не e-mail).

## Что работает (проверено вручную)

- `.venv` создано (Python 3.15.2), зависимости из `requirements.txt` установлены (`pillow 13`, `pywin32`, `segno`, `pyinstaller`).
- `.venv\Scripts\python.exe -m unittest discover tests` — 1285 тестов, все прошли (~146 с). Нестабильный тест `test_move_note_then_usual_hint` исправлен (TD-5 в архиве); пользовательские данные в `%APPDATA%\ToDoro` не тронуты.
- `opencode.json` подключает `docs/status.md`, `docs/contract.md`, `docs/techdebt.md`, `DESIGN.md` (проверено: инструкции подхватились в сессии).
- Плагин `.opencode/plugins/session-board/index.ts` скопирован и загрузился (инструменты `team.*` доступны).
- Агенты `.opencode/agents/`: `orchestrator` (primary), `analyst`, `desktop-dev`, `android-dev`, `tester`, `qa-reviewer`.
- Навыки `.opencode/skills/`: `audit`, `release`, `ui`.
- Жёсткие пути `D:\Claude\...` убраны из `tools/build_apk.py` и `tools/android_screenshots.py` (теперь `ANDROID_TOOLS`, по умолчанию `%USERPROFILE%\android-tools`), `android/README.md` обновлён.
- `.gitignore` дополнен `.venv/`, `.env`, кэшами проверок, `*.db`.
- `README.md` дополнен разделом «Разработка / Development».

## Известные проблемы

- TD-6 (P2): разовое сообщение Тоторо («Задача перенесена…») затирается любым `refresh()` в течение 5 с — найдено тестировщиком, исправление не делали (вне задачи переноса правил), см. `docs/techdebt.md`.
- TD-7 (P3): в полном прогоне тестов есть предупреждения (`ResourceWarning: unclosed database`, `Image.getdata is deprecated`, Tcl `bgerror` после закрытия окон) — на результат не влияют.
- Android-сборка не проверялась: нет установленных JDK/SDK/ключей в `ANDROID_TOOLS` на этой машине.

## Демо-данные

Отдельной демо-базы нет. Примеры задач создаёт `examples.py` (☰ Меню → Примеры задач) и скрипты скриншотов (`tools/make_screenshots.py`, `tools/android_screenshots.py`) на временных данных. Настоящие данные в `%APPDATA%\ToDoro` не трогать.

## Техдолг и очередь задач

Актуальный список — `docs/techdebt.md` (P0–P3: что сделать, где в коде, когда добавлено). Закрытые пункты — `docs/techdebt-archive.md`.

Сейчас в техдолге:

- TD-1 (P2) — разобрать старую ветку `audit` на GitHub (влить или удалить).
- TD-2 (P3) — большой монолитный `todoro.py`.
- TD-3 (P3) — полный набор тестов идёт около 2,5 минут.
- TD-4 (P3) — часть цветов (статусы по умолчанию, приоритеты) задана не через палитры.
- TD-6 (P2) — разовое сообщение Тоторо затирается обновлением списка.
- TD-7 (P3) — предупреждения в полном прогоне тестов.

Открытые идеи на GitHub: #3 «Проекты», #7 «Несколько сетевых папок».

## Как устроена «память» проекта

- `docs/status.md` (этот файл) — состояние проекта. **Обновлять после каждой задачи.** Свежие записи сверху, держим последние семь; старые переносим в `docs/status-archive.md` (не грузится в сессию).
- `docs/contract.md` — технические договорённости: схема SQLite, API `phone.py`, экраны, палитра, владельцы файлов.
- `docs/techdebt.md` — техдолг: что не забыть, где в коде, когда добавлено. Закрытое переносим в `docs/techdebt-archive.md`.
- `DESIGN.md` — дизайн-система (палитры, шрифты, компоненты, правила).
- `AGENTS.md` — правила работы, стек, команды, процесс.
- `opencode.json` — подключает `status.md`, `contract.md`, `techdebt.md` и `DESIGN.md` к каждой сессии через `instructions`, задаёт `default_agent: orchestrator`.
- `.opencode/agents/` — описания агентов, версионируются вместе с кодом.

Если задача меняет архитектуру, формат API или набор команд — правку нужно внести в контракт или `AGENTS.md`, а не только в код.

## Настройка агентов

- Агенты живут **только в проекте**: `.opencode/agents/`. Глобальных копий не держим, чтобы не было двух версий одного агента.
- Формат фронтматтера — V2: `permissions` + `shell`. Поле `temperature` в V2 не применяется — не добавлять.
- Модели: `analyst`, `tester`, `android-dev` — `deepseek/deepseek-flash`; `orchestrator`, `desktop-dev` и `qa-reviewer` без `model` — наследуют сильную модель сессии. `qa-reviewer` на дешёвую не переводить: это ворота качества.
- Сессия стартует с агентом `orchestrator` (`default_agent` в `opencode.json`).
- После создания/правки агентов перезапустить OpenCode, чтобы описания подхватились.
- Плагин `session-board` (`.opencode/plugins/session-board/`) собирает доску параллельных сессий и даёт инструменты `team.*`; `/team-sessions` показывает доску.
