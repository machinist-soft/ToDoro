# ToDoro

[![License: MIT](https://img.shields.io/github/license/machinist-soft/ToDoro?v=2)](LICENSE)
[![Release](https://img.shields.io/github/v/release/machinist-soft/ToDoro)](https://github.com/machinist-soft/ToDoro/releases/latest)
![Platform: Windows · Android](https://img.shields.io/badge/platform-Windows%20%C2%B7%20Android-blue)

Список дел, канбан-доска и матрица Эйзенхауэра для Windows и телефона на Android — для себя и для небольшой команды — с Тоторо-помощником.
*A to-do list, kanban board and Eisenhower matrix for Windows and Android phones — for yourself and a small team — with a Totoro helper.*

**[⬇ Скачать установщик / Download](https://github.com/machinist-soft/ToDoro/releases/latest)** ·
[📱 Android (APK)](https://github.com/machinist-soft/ToDoro/releases/latest/download/ToDoro.apk) ·
[Что нового / What's new](RELEASE_NOTES.md) ·
[Сообщить об ошибке / Report a bug](https://github.com/machinist-soft/ToDoro/issues/new?template=bug_report.yml)

![Общий список команды: исполнители, инициаторы, бизнес-единицы и Тоторо-помощник / Team list with assignees, initiators, business units and the Totoro helper](docs/screenshots/list.png)

> **Фан-проект / Fan project**
>
> Это некоммерческий любительский проект. Тоторо и Котобус — персонажи студии
> Ghibli (© Studio Ghibli). Их изображения в программе (папка `images` и
> `icon.ico`) — любительские рисунки, сделанные из любви к фильму. Программа не
> связана со студией Ghibli и не одобрена ею. Лицензия MIT распространяется только
> на код и не даёт никаких прав на персонажей. Если правообладатель попросит,
> изображения будут удалены.
>
> This is a non-commercial fan project. Totoro and the Catbus are characters
> owned by Studio Ghibli (© Studio Ghibli). Their images in this program (the
> `images` folder and `icon.ico`) are fan art made out of love for the film. This
> program is not affiliated with or endorsed by Studio Ghibli. The MIT License
> covers the code only and grants no rights to the characters. The images will be
> removed upon request of the rights holder.

## Возможности / Features

- **Задачи**: заголовок и описание, срок с календарём, напоминания, приоритет «Срочно / Важно»
  (матрица Эйзенхауэра), номер у каждой задачи. Новая задача — строкой «＋ Добавить задачу»
  прямо в колонке доски, четверти матрицы или над списком (или правой кнопкой мыши по
  колонке, четверти, дню календаря).
- **Умные подсказки** (без интернета): при вводе задачи ToDoro предлагает названия из ваших
  прошлых задач, понимает срок из текста («Сдать отчёт завтра в 10» — срок и напоминание
  поставятся сами), советует «срочно / важно» и список шагов по похожим задачам.
- **Повторяющиеся задачи**: каждый день, неделю, месяц, квартал,
  полгода или год, можно — до заданной даты;
  выполнили задачу — сразу появляется следующая с новым сроком.
- **Напоминания**: в срок окно ToDoro всплывает поверх остальных и показывает все просроченные
  задачи; щелчок по задаче открывает её. Окно можно открыть и самому из меню.
- **Файлы, картинки и комментарии** в каждой задаче: приложите документ или снимок экрана
  (Ctrl+V), обсудите задачу с командой прямо в её карточке.
- **Оформление описания**: жирный, курсив, зачёркнутый, списки и таблицы — кнопками над
  полем или Ctrl+B / Ctrl+I; таблица из Excel вставляется таблицей, а задача из письма Outlook
  сохраняет его жирный текст, списки и таблицы.
- **Список, канбан-доска, матрица Эйзенхауэра и календарь**: свои колонки-статусы с цветами, перетаскивание
  карточек и колонок; в матрице карточку переносят в другую четверть — меняется приоритет;
  календарь показывает задачи цветными плашками по срокам на месяц, с будущими повторами, — задачу можно
  перетащить на другой день;
  фильтры «Все / Активные / Выполненные / Просроченные», **поиск** (Ctrl+F), сортировка
  по любому столбцу; столбцы списка можно менять местами перетаскиванием.
- **Несколько списков**: личные и **общие для команды** — в общей сетевой папке, в том числе
  через VPN.
- **Задачи на телефоне Android**: личные и общие списки в приложении ToDoro — отметить, добавить,
  изменить, обсудить в комментариях; работает и без связи, напоминает о сроках, обновляется прямо с телефона. Установка и подключение — по QR-коду
  (☰ Меню → Подключить телефон); телефон берёт задачи у компьютера по домашней сети или VPN.
- **Бизнес-единицы**: необязательное поле задачи со справочником (подразделения, направления) —
  свой справочник у каждого списка, столбец в списке, сортировка и поиск.
- **Командная работа**: инициатор (можно поменять) и исполнитель задачи, «Мои задачи», уведомление «Вам назначены
  задачи», «кто и когда изменил», защита от затирания чужих правок.
- **Живой Тоторо-помощник** подсказывает, что просрочено и что важнее всего: моргает, радуется,
  волнуется и засыпает, когда всё сделано; **Котобус** увозит выполненные задачи.
- **Ознакомительный тур** при запуске: Тоторо по шагам показывает главные части окна (можно
  отключить и пройти снова из меню).
- **Задача из письма Outlook**: выделите письмо в Outlook и нажмите **Ctrl+Alt+T** — тема, текст,
  вложения и само письмо попадут в новую задачу, а письму поставится категория «В ToDoro»;
  письмо по такой задаче сразу адресовано отправителю. Значок ToDoro в трее запускается вместе
  с Windows, поэтому Ctrl+Alt+T работает, даже если ToDoro не открыт (значок можно выключить).
- **Задача со снимка экрана**: **Ctrl+Alt+S** в любой программе — выделите мышью область экрана,
  и снимок приложится к новой задаче.
- **Тёмная тема**, правая панель сворачивается в полоску (Ctrl+B), экспорт и импорт
  **CSV (Excel)**, письмо по задаче (с её файлами), подробная справка (F1).
- **Резервные копии**: личные списки копируются сами раз в день (копии за 14 дней); из меню
  можно сохранить копию выбранных списков в любое место и восстановить списки из копии —
  перед этим программа запомнит текущее состояние, так что восстановление можно отменить.
- **Обновления в один клик**: программа сама сообщает о новой версии и ставит её — задачи
  сохраняются; «Что нового» во всех версиях — прямо в программе.

*Tasks with due dates, reminders and urgent / important priority, added right in a board column, matrix quadrant or above the list (“＋ Добавить задачу”, or right-click a column, quadrant or calendar day) · repeating tasks (daily, weekly,
monthly, quarterly, half-yearly, yearly, optionally until a date): finish one and the next appears with a new due date · smart hints that work offline:
title suggestions from your past tasks, due dates understood from the text (“завтра в 10”),
priority and checklist suggestions from similar tasks · a reminders window with every
overdue task, one click opens a task · file attachments, pasted
screenshots and comments in every task · formatted descriptions (bold, italic, lists, tables — pasted from Excel or kept from an Outlook mail) · list, kanban board with
custom columns and Eisenhower matrix (drag a card to another quadrant to change its priority),
a month calendar with colour-coded task chips and upcoming repeats (drag a task to another day to move its due date),
filters, search, column sorting and drag-to-reorder columns · an optional business unit per task,
picked from each list’s own directory · several lists, personal and shared with a team via a network
folder (VPN works) · an Android app: personal and shared lists on your phone, comments, works offline,
due-date reminders, updates itself from the phone, installed and paired by QR code · initiator (editable) and assignee, “My tasks”, “assigned to you” notices, last editor,
protection against overwriting others’ edits · a living Totoro helper and the Catbus · a guided
tour on first launch · create a task from an Outlook e-mail (Ctrl+Alt+T): subject, text,
attachments and the message itself, replies go to the sender; a tray icon started with Windows
keeps Ctrl+Alt+T working even when ToDoro is closed · create a task from a screen area
snapshot (Ctrl+Alt+S) · dark theme, collapsible side panel (Ctrl+B),
CSV export / import, e-mail a task (with its files), built-in help · backups: personal lists are copied daily
(kept 14 days), save chosen lists to a file anywhere and restore them from it · one-click updates and an in-app “What’s new”.*

### Котобус увозит выполненную задачу / The Catbus carries away a finished task

![Котобус увозит выполненную задачу / The Catbus carries away a finished task](docs/screenshots/catbus.gif)

### Канбан-доска / Kanban board

Колонки-статусы со своими цветами; на карточках — срок, исполнитель и инициатор.
*Colored status columns; cards show the due date, assignee and initiator.*

![Канбан-доска / Kanban board](docs/screenshots/board.png)

### Матрица Эйзенхауэра / Eisenhower matrix

Задачи разложены по «срочно» и «важно»; перетащите карточку в другую четверть — сменится приоритет.
*Tasks sorted by urgent and important; drag a card to another quadrant to change its priority.*

![Матрица Эйзенхауэра / Eisenhower matrix](docs/screenshots/matrix.png)

### Календарь и повторяющиеся задачи / Calendar and repeating tasks

Задачи на месяц по срокам; бледные строки с 🔁 — будущие сроки повторяющихся задач. Двойной щелчок по дню — новая задача на этот день; перетащите задачу на другой день — срок перенесётся.
*A month of tasks by due date; faded 🔁 lines are upcoming repeats. Double-click a day to add a task for it; drag a task to another day to move its due date.*

![Календарь / Calendar](docs/screenshots/calendar.png)

### Оформление описания / Formatted description

Жирный, курсив, зачёркнутый, списки и таблицы — кнопками над полем описания или Ctrl+B / Ctrl+I; ячейки из Excel вставляются таблицей, задача из письма Outlook сохраняет его оформление.
*Bold, italic, strikethrough, lists and tables — with the buttons above the description or Ctrl+B / Ctrl+I; cells pasted from Excel become a table, and a task from an Outlook e-mail keeps its formatting.*

![Оформленное описание / Formatted description](docs/screenshots/rich.png)

### Умные подсказки / Smart hints

Начните писать задачу — ToDoro предложит похожие названия из ваших прошлых задач; «Сдать отчёт завтра в 10» сам поставит срок и напоминание. Без интернета.
*Start typing a task and ToDoro suggests titles from your past tasks; “завтра в 10” in the title sets the due date and a reminder. Works offline.*

![Умные подсказки / Smart hints](docs/screenshots/smart.png)

### Задача из письма Outlook / Task from an Outlook e-mail

Выделите письмо в Outlook и нажмите Ctrl+Alt+T — задача заполнится по письму, а письмо и вложения приложатся к ней.
*Select an e-mail in Outlook and press Ctrl+Alt+T — the task is filled in from the message, with the message and its attachments attached.*

![Новая задача из письма Outlook / New task from an Outlook e-mail](docs/screenshots/outlook.png)

### Задача со снимка экрана / Task from a screen snapshot

Нажмите Ctrl+Alt+S в любой программе и выделите мышью область экрана — откроется новая задача, а снимок приложится к ней.
*Press Ctrl+Alt+S in any app and select an area of the screen — a new task opens with the snapshot attached.*

![Новая задача со снимка экрана / New task from a screen snapshot](docs/screenshots/snip.png)

### Задачи на телефоне / Tasks on your phone

☰ Меню → Подключить телефон: по первому QR-коду телефон скачивает приложение с GitHub, по второму — подключается к компьютеру.
*Menu → Connect phone: the first QR code downloads the Android app from GitHub, the second pairs the phone with your PC.*

![Подключить телефон / Connect a phone](docs/screenshots/phone.png)

Приложение на телефоне выглядит как ToDoro на компьютере: список задач, карточка задачи с комментариями, светлая или тёмная тема (☰ Меню → Тема). Файлы задач на телефон не передаются. Новую версию приложения можно поставить прямо с телефона: ☰ Меню → О приложении и обновления.
*The phone app looks like ToDoro on the PC: the task list, a task card with comments, light or dark theme (☰ Menu → Theme). Task files are never sent to the phone. A new app version installs right from the phone: ☰ Menu → About and updates.*

<p>
<img src="docs/screenshots/android-list.png" width="260" alt="Список задач на телефоне / Task list on the phone">
<img src="docs/screenshots/android-card.png" width="260" alt="Карточка задачи на телефоне / Task card on the phone">
<img src="docs/screenshots/android-dark.png" width="260" alt="Тёмная тема на телефоне / Dark theme on the phone">
<img src="docs/screenshots/android-about.png" width="260" alt="О приложении и обновления / About and updates">
</p>

### Ознакомительный тур / Guided tour

При запуске Тоторо обводит рамкой главные части окна и объясняет их; тур можно отключить и пройти снова: ☰ Меню → Ознакомительный тур.
*On launch Totoro highlights the main parts of the window step by step; turn it off or replay it from the Menu.*

![Ознакомительный тур / Guided tour](docs/screenshots/tour.png)

### Тёмная тема / Dark theme

Светлая, тёмная или «как в Windows» — ☰ Меню → Настройки → Общие.
*Light, dark or follow Windows — Menu → Settings → General.*

![Тёмная тема / Dark theme](docs/screenshots/dark.png)

### Карточка и изменение задачи / Task card and editing

В правой панели — всё о задаче: описание, важность и срочность, срок, напоминание, инициатор, исполнитель, кто изменил.
Изменяется задача тут же — с выбором исполнителя из участников и инициатора (участник или любое имя).
В широкой панели поля формы встают в две колонки, а поле описания можно растянуть за полоску под ним.
Нужно больше места для задач — сверните панель в узкую полоску кнопкой «»» или **Ctrl+B**.
*The side panel shows everything about a task; edit it right there and pick an assignee.
In a wide panel the form fields go into two columns, and the description box can be resized by its handle.
Need more room? Collapse the panel to a thin strip with the » button or Ctrl+B.*

![Карточка задачи / Task card](docs/screenshots/card.png)

![Форма изменения задачи / Task edit form](docs/screenshots/form.png)

### Файлы и комментарии / Files and comments

В карточке задачи — вкладки «Файлы» (документы, фото, снимки экрана с превью) и «Комментарии» (переписка по задаче).
*Attach documents, photos and screenshots to a task and discuss it in the comments tab.*

![Файлы в задаче / Task files](docs/screenshots/files.png)

![Комментарии к задаче / Task comments](docs/screenshots/comments.png)

### Напоминания / Reminders

Когда приходит напоминание, окно показывает и все остальные просроченные задачи — щелчок по задаче
открывает её. В любой момент: **☰ Меню → Напоминания и просроченные…**
*When a reminder fires, the window lists every overdue task — click one to open it. Any time:
Menu → Reminders and overdue tasks.*

![Окно напоминаний / Reminders window](docs/screenshots/reminders.png)

### Что нового / What’s new

**☰ Меню → О программе → Что нового…** — изменения всех версий прямо в программе, без интернета.
*See the changes of every version right in the app, no internet needed.*

![Окно «Что нового» / What’s new window](docs/screenshots/whatsnew.png)

## Совместная работа / Teamwork

Задачи можно раскладывать по спискам: «Личный» и другие — только у вас, **общие** — видят и
меняют все участники.
*Keep tasks in several lists: personal ones are yours only, shared ones are visible to everyone.*

![Меню списков: личные и общие / Lists menu: personal and shared](docs/screenshots/lists.png)

**Как начать работать вместе / How to start:**

1. Установите ToDoro на каждом компьютере.
2. **☰ Меню → Настройки → Совместная работа**: укажите общую сетевую папку (одну и ту же у всех,
   например `\\сервер\Общая`) и своё имя, нажмите «Проверить подключение» и «Сохранить».
3. Меню списков → **Новый список** → **Общий — видят и меняют все участники**.

Изменения других участников появляются сами через несколько секунд. Каждый день программа
сохраняет резервные копии общих списков (за 14 дней). Если сеть или VPN пропали, программа не
зависает: откроет личный список, а когда связь вернётся — подключится сама.
*Set the same network folder and your name in Settings → Teamwork, then create a shared list.
Others’ changes show up within seconds; shared lists are backed up daily. If the network or VPN
drops, the app keeps working and reconnects by itself.*

![Настройки — совместная работа / Settings — teamwork](docs/screenshots/settings.png)

## Установка и обновление / Install and update

Скачайте `ToDoro-Setup-*.exe` в разделе [Releases](https://github.com/machinist-soft/ToDoro/releases/latest)
и запустите — права администратора не нужны. Дальше программа сама предложит обновиться, когда
выйдет новая версия. Если в рабочей сети нельзя скачивать `.exe`, возьмите `ToDoro-Setup-*.zip` —
внутри тот же установщик (программа при обновлении пробует архив сама).
*Download the installer from Releases and run it — no admin rights needed. The app offers updates
by itself. If your office network blocks `.exe` downloads, take `ToDoro-Setup-*.zip` — the same
installer in an archive (the app falls back to it by itself when updating).*

![Окно обновления / Update dialog](docs/screenshots/update.png)

Если Windows покажет «Система Windows защитила ваш компьютер» — нажмите «Подробнее» →
«Выполнить в любом случае» (у установщика нет платной цифровой подписи).

Личные задачи хранятся в `%APPDATA%\ToDoro` и не удаляются вместе с программой.
*Personal tasks are stored in `%APPDATA%\ToDoro` and are kept if the app is uninstalled.*

Из исходного кода нужен Python 3 с Tkinter / From source, requires Python 3 with Tkinter:

```
python todoro.py
```

### Разработка / Development

Правила работы и процесс — в `AGENTS.md`, текущее состояние — `docs/status.md`, технический контракт — `docs/contract.md`, техдолг — `docs/techdebt.md`, дизайн-система — `DESIGN.md`. Агенты и навыки OpenCode — в `.opencode/`.

```
py -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m unittest discover tests
```

*Rules and workflow live in `AGENTS.md`, project status in `docs/status.md`, the technical contract in `docs/contract.md`, tech debt in `docs/techdebt.md`, and the design system in `DESIGN.md`. OpenCode agents and skills are in `.opencode/`.*

## Нашли ошибку? / Found a bug?

[Сообщите об ошибке](https://github.com/machinist-soft/ToDoro/issues/new?template=bug_report.yml) или
[предложите идею](https://github.com/machinist-soft/ToDoro/issues/new?template=feature_request.yml) —
прямо из программы: **☰ Меню → Обратная связь**.
*[Report a bug](https://github.com/machinist-soft/ToDoro/issues/new?template=bug_report.yml) or
[suggest a feature](https://github.com/machinist-soft/ToDoro/issues/new?template=feature_request.yml).*

## Как устроена программа / Architecture

Сервера нет: задачи лежат в файлах SQLite на вашем компьютере, общие списки — в сетевой папке.
В интернет программа и приложение на телефоне обращаются только к GitHub — узнать, есть ли новая
версия, и скачать её (у файла с телефона сверяется контрольная сумма). Если подключить
телефон (☰ Меню → Подключить телефон), значок в трее отвечает ему по домашней сети или VPN.
Телефон хранит копию задач у себя: без связи их можно смотреть и менять, а правки уйдут на
компьютер, когда он снова будет доступен. Файлы задач на телефон не передаются — только их число.
*No server: tasks live in SQLite files on your PC, shared lists in a network folder. The only
internet requests, from the PC and from the phone, go to GitHub to check for and download a new
version (the phone verifies the download's checksum). When a phone is connected, the tray icon answers
it over the local network or VPN. The phone keeps its own copy of the tasks, so it works offline
and sends the changes once the PC is reachable again. Task files are never sent to the phone.*

Схема, файлы программы и приложения, тесты — в [docs/architecture.md](docs/architecture.md).
*Diagram, source files and tests — see [docs/architecture.md](docs/architecture.md).*

## Лицензия / License

Код — MIT, © 2026 Machinist Soft. См. [LICENSE](LICENSE). Тоторо и Котобус — исключение: см. [NOTICE.md](NOTICE.md).
Code is MIT-licensed, © 2026 Machinist Soft. See [LICENSE](LICENSE). The Totoro/Catbus images are excluded: see [NOTICE.md](NOTICE.md).

## Конфиденциальность и безопасность / Privacy and security

ToDoro ничего не собирает и не отправляет ваши задачи в интернет — подробнее в [PRIVACY.md](PRIVACY.md).
Об уязвимостях сообщайте приватно — см. [SECURITY.md](SECURITY.md).
*ToDoro collects nothing and never sends your tasks online — see [PRIVACY.md](PRIVACY.md).
Report vulnerabilities privately — see [SECURITY.md](SECURITY.md).*

---

<p align="center">
  <a href="https://github.com/machinist-soft">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/brand/machinist-soft-logo-dark.png">
      <img src="docs/brand/machinist-soft-logo-light.png" width="180" alt="Machinist Soft">
    </picture>
  </a>
  <br>
  <sub>Сделано в / Made by <a href="https://github.com/machinist-soft"><b>machinist-soft</b></a></sub><br>
  <sub><a href="http://machinistsoft.ru/">machinistsoft.ru</a> · <a href="mailto:info@machinistsoft.ru">info@machinistsoft.ru</a></sub>
</p>
