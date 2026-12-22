# Технический контракт

Единый источник правды для параллельной разработки настольного приложения и Android-приложения. Все агенты проекта (`.opencode/agents/`) строго следуют этому файлу, чтобы результат стыковался без конфликтов.

Дополнение к контракту — `docs/status.md`: текущее состояние проекта, известные поломки и очередь задач; `DESIGN.md` — дизайн-система; `docs/architecture.md` — схема и список файлов.

## 1. Общие соглашения

- Настольное приложение: Python 3.13+, стандартный Tkinter, встроенный SQLite. Без сервера и без внешней БД.
- Зависимости: `requirements.txt` (`pillow>=13`, `pywin32`, `segno`, `pyinstaller`). Окружение — `.venv`.
- Android: Kotlin, Jetpack Compose, Material 3, Gradle; JDK 17+, Android SDK 35. Отдельное приложение в `android/`, не собирается из Python.
- Данные: по файлу SQLite на список. Личный список — `%APPDATA%\ToDoro\todoro.db` (там же настройки и реестр списков), остальные личные — `%APPDATA%\ToDoro\lists\`, общие (командные) — в сетевой папке (SMB, часто через VPN). Тесты и скрипты работают только с временными файлами: подменяют `db.DATA_DIR`, `db.DB_PATH`, `db.LISTS_DIR`, `db.OLD_DB_PATHS`.
- Миграции схемы — только добавление столбцов через `NEW_COLUMNS` в `db.py` при открытии базы (`CREATE TABLE IF NOT EXISTS` + `ALTER TABLE ADD COLUMN`). Старые версии программы в общих списках должны продолжать работать: существующие столбцы не переименовывать и не удалять.
- Доступ к SQLite — через `db.py` (и `team.py`, `phone.py` поверх него). SQL только с параметрами `?`, без f-строк и конкатенации с данными пользователя.
- Сеть и общая папка — только в фоне (`in_background()`, `team.Probe`), никогда в потоке окна Tk. Открытие списка ничего не пишет. Не использовать `journal_mode=PERSIST/TRUNCATE` и WAL на общих файлах.
- Настройки — таблица `settings (key TEXT PRIMARY KEY, value TEXT)` в `todoro.db` (`db.get_setting` / `db.set_setting`). Примеры ключей: `theme` (`light`/`dark`/`system`), `phone_token`.
- Автотесты — `unittest`, папка `tests/`, запуск `.venv\Scripts\python.exe -m unittest discover tests`. Тесты не трогают `%APPDATA%\ToDoro`, не ходят в сеть и не трогают Outlook; оконные тесты создают окна Tk за краем экрана и не показывают их пользователю (см. `WindowTestCase` в `tests/test_quick_add.py`).
- Комментарии в коде, строки интерфейса, docstring'и и сообщения коммитов — на русском.

## 2. Данные (SQLite)

Схема описана в `db.py` (`connect`). Таблицы одного списка:

- **`tasks`** — задачи. Базовые столбцы: `id INTEGER PRIMARY KEY AUTOINCREMENT`, `title TEXT NOT NULL`, `done INTEGER NOT NULL DEFAULT 0`, `created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP`. Добавляемые через `NEW_COLUMNS`: `due_at`, `remind_before`, `reminded`, `urgent`, `important`, `is_example`, `body`, `status_id`, `done_at`, `created_by`, `assignee`, `updated_by`, `updated_at`, `version`, `mail_id`, `mail_from`, `initiator`, `unit_id`, `repeat`, `repeat_until`, `repeat_next`. Полный список с комментариями — в `NEW_COLUMNS`.
  - `version` растёт при каждом изменении; обновления передают версию, с которой открыта форма, и при несовпадении не затирают чужие правки.
  - `status_id` ссылается на `statuses.id`, `unit_id` — на `units.id`, `repeat_next` — на следующую задачу повтора.
- **`statuses`** — колонки канбан-доски: `id`, `name`, `color`, `position`, `is_done`. При создании списка заводятся «Новая» (`#3b82f6`), «В работе» (`#f59e0b`), «Выполнено» (`#22c55e`).
- **`attachments`** — вложения задач: `id`, `task_id`, `name`, `size`, `added_by`, `added_at`, `data BLOB` (содержимое хранится в базе списка). Индекс `attachments_task(task_id)`.
- **`comments`** — комментарии: `id`, `task_id`, `author`, `text`, `created_at`. Индекс `comments_task(task_id)`.
- **`units`** — справочник бизнес-единиц списка: `id`, `name`, `position`.
- **`settings`** — настройки (ключ-значение) в `todoro.db`.

Дополнительно в `todoro.db` лежат реестр списков и служебные данные участников; общие списки обслуживает `team.py` (папка, участники, ежедневные копии). Резервные копии личных списков — `backup.py` (`LIST_TABLES` — только таблицы списков, `settings` не входит).

Правила изменений в данных: новое поле — строка в `NEW_COLUMNS` с безопасным значением по умолчанию; миграция не должна писать в файл при простом открытии списка; перенос/восстановление копий не должно ломать версии задач.

## 3. Роли и права

- Серверной авторизации и ролей нет. Участники общего списка различаются по имени (`created_by`, `assignee`, `initiator`, `author`, `added_by`); общая папка доступна тем, у кого есть к ней сетевой доступ.
- Телефон подключается по секретному ключу `phone_token` (заголовок `Authorization: Bearer <ключ>`). Ключ создаётся в окне «Подключить телефон» (`phone.new_token`), передаётся в QR-коде; «Отключить телефон» стирает ключ и сервер перестаёт слушать сеть.
- Файлы задач (вложения) телефону не передаются и с телефона не принимаются — это осознанное правило безопасности.

## 4. API `phone.py` (HTTP + JSON, UTF-8)

Сервер работает внутри значка в трее, включается только при наличии `phone_token`. Полный список и детали — в docstring `phone.py`:

- `GET /` — страница «ToDoro работает» (без ключа).
- `GET /api/v1/hello` — версия, имя, компьютер.
- `GET /api/v1/lists` — все списки.
- `GET /api/v1/sync` — все списки сразу с задачами (копия для телефона) и версия ToDoro на компьютере (`APP_VERSION`).
- `GET /api/v1/lists/<список>` — колонки, задачи, участники.
- `POST /api/v1/lists/<список>/tasks` — новая задача.
- `GET /api/v1/lists/<список>/tasks/<номер>` — задача с комментариями.
- `PATCH /api/v1/lists/<список>/tasks/<номер>` — изменить (с проверкой `version`).
- `DELETE /api/v1/lists/<список>/tasks/<номер>` — удалить.
- `POST .../tasks/<номер>/comments` — `{"text": ...}`; `DELETE .../tasks/<номер>/comments/<id>` — удалить комментарий.

Правила: любое изменение API `phone.py` делается вместе с `Api.kt`, `Repo.kt` и `tests/test_phone.py`; входные поля проверяются по типу и значению; ответы об ошибках не раскрывают пути и трейсбеки; ключ не логируется; файлы задач не передаются. Сервер однопоточный и должен быть устойчив к медленным/молчащим клиентам.

## 5. Экраны

Настольное приложение (`todoro.py`): главное окно `TodoApp` с представлениями «Список», «Канбан-доска» (`KanbanBoard`), «Матрица Эйзенхауэра» (`EisenhowerMatrix`), «Календарь»; правая панель задачи (карточка/форма, вкладки «Описание», «Файлы», «Комментарии»); фильтры «Все / Активные / Выполненные / Просроченные», поиск (Ctrl+F), сортировка; меню списков (личные и общие), настройки, напоминания, подключение телефона, резервные копии, «Что нового», «О программе», справка (F1), ознакомительный тур. Диалоги и сообщения — `ui.*`.

Android (`android/app/src/main/java/com/machinist/todoro/`): экран списка (`MainScreen.kt`), карточка задачи (`TaskCard.kt`), форма (`TaskForm.kt`), комментарии (`Comments.kt`), «О приложении и обновления» (`About.kt`); светлая/тёмная тема (`Theme.kt`).

Переменные/имена полей, общие для ПК и Android, фиксируются здесь и в `db.py` до реализации. Подробная схема файлов — `docs/architecture.md`.

## 6. Взаимодействие частей

- Окно Tk вызывает функции `db.py`, `team.py`, `backup.py`, `updater.py`, `outlook.py`, `snip.py`, `phone.py`; долгие операции — в фоновом потоке с возвратом результата в поток окна.
- `phone.py` переиспользует `db.py` и `team.py`, поэтому версии, авторы, исполнители и общие списки ведут себя так же, как в окне.
- Android общается только с `phone.py` по Wi-Fi/VPN; `Repo.kt` хранит офлайн-копию и очередь правок, `SyncWorker.kt` синхронизирует в фоне, `Reminders.kt` показывает уведомления, `Updates.kt` проверяет GitHub Releases и сверяет sha256 APK.
- Открытие списка, переключение представлений и простое чтение не должны писать в файл списка.

## 7. Дизайн-система

Источник правды — `DESIGN.md` в корне проекта. Кратко: светлая и тёмная темы, синий акцент (`ACCENT`), бирюзовый бренд (`BRAND`), системный шрифт Segoe UI (Windows) / Material 3 (Android), светофорные статусы и приоритетные цвета.

Палитры хранятся в `PALETTES` (`todoro.py`) и `LightPalette`/`DarkPalette` (`Theme.kt`) синхронно. Новые hex-коды вне палитр не добавляются. Изменение внешнего вида проверяется глазами в обеих темах.

## 8. Промпты ИИ

Нет. Умные подсказки (`smart.py`) работают локально и офлайн, без обращения к ИИ-сервисам. В интернет приложение и телефон обращаются только к GitHub Releases для проверки и установки обновлений.

## 9. Владельцы файлов (не трогать чужое)

- **desktop-dev**: `todoro.py`, `db.py`, `team.py`, `backup.py`, `outlook.py`, `snip.py`, `tray.py`, `phone.py`, `updater.py`, `help_text.py`, `examples.py`, `smart.py`, `richtext.py`, `tools/build_installer.py`, `tools/make_screenshots.py`, `tools/make_images.py`, `tools/make_icon.py`, `installer/`, `images/`, `icon.ico`, `requirements.txt`, `.gitignore`.
- **android-dev**: `android/**` (кроме `android/local.properties` — он личный и в `.gitignore`), `tools/build_apk.py`, `tools/android_screenshots.py`, `tools/make_android_icons.py`.
- **tester**: `tests/**`.
- **orchestrator**: `docs/**`, `AGENTS.md`, `README.md`, `DESIGN.md`, `RELEASE_NOTES.md`, `CONTRIBUTING.md`, `PRIVACY.md`, `SECURITY.md`, `NOTICE.md`, `LICENSE`, `.github/**`, `opencode.json`, `.opencode/**`.

Пограничные случаи:

- Новое поле задачи почти всегда требует правок с двух сторон: `desktop-dev` меняет `db.py`/`NEW_COLUMNS`, API `phone.py`; `android-dev` — `Model.kt`/`Api.kt`/`Repo.kt`; `tester` — `tests/test_phone.py` и тесты БД. Формат фиксируется в этом файле заранее.
- Меняется API `phone.py` — сначала правка раздела 4 контракта, затем обе стороны и тесты.
- `RELEASE_NOTES.md`, `docs/status.md`, `docs/contract.md`, `docs/techdebt.md` правит `orchestrator`; исполнители сообщают в отчёте, что туда добавить.
- Контракт — единственное место, где согласуются имена полей, эндпоинтов и ключей настроек. Менять их «по месту» нельзя.

## 10. Проверка изменений

1. Прогнать тесты: `.venv\Scripts\python.exe -m unittest discover tests` — все должны проходить (на свежей машине сначала `.venv\Scripts\python.exe -m pip install -r requirements.txt`).
2. Запустить линтер по изменённым файлам: `.venv\Scripts\python.exe -m ruff check <файлы>` (F821 о цветах темы в `todoro.py` — ложные).
3. Если менялся Kotlin — собрать: из `android/` с заданными `JAVA_HOME` и `GRADLE_USER_HOME` выполнить `.\gradlew.bat compileReleaseKotlin --console=plain -q` (долгая сборка — в фоне); при необходимости `tools/build_apk.py` и `tools/android_screenshots.py`.
4. Проверить глазами: запустить приложение на временных данных и снять только нужное окно/диалог (`tools/make_screenshots.py` или скрипт по образцу); для тёмной темы — отдельно `dark`.
5. Проверить, что настоящие данные в `%APPDATA%\ToDoro` не изменились.
6. Обновить `docs/status.md` (и при необходимости `docs/techdebt.md`, `docs/contract.md`, `README.md`, `RELEASE_NOTES.md`).

Новая логика — с тестом (пишет `tester`). Тесты используют временные файлы (`TempDir` в `tests/test_core.py`), подменяют сеть, `os.startfile`, `subprocess`, `outlook.mark_added` и `ui.*`.
