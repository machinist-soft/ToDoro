"""Технический спайк pywebview (этап 0 ТЗ web-ui).

Проверяет: окно WebView2 через pywebview на Python 3.15, локальный
ThreadingHTTPServer на 127.0.0.1 со случайным портом и токеном X-ToDoro-Key,
JS-мост (bootstrap → fetch /api/ping), темы через CSS-переменные, DevTools
по --debug, нативный диалог выбора файла, иконку, замеры времени старта.

Запуск из исходников:
    .venv\\Scripts\\python.exe spike\\spike.py --log %TEMP%\\spike.log --auto-close 1

Временные данные (%APPDATA%\\ToDoro) спайк не трогает. Tkinter не используется.
"""
from __future__ import annotations

import argparse
import ctypes
import json
import os
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

T_PROCESS = time.perf_counter()  # старт модуля (после загрузки Python)
WALL_START = time.time()

LIGHT_BG = "#f4f6fb"
DARK_BG = "#15181e"
STATIC_FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/theme.css": ("theme.css", "text/css; charset=utf-8"),
    "/app.js": ("app.js", "application/javascript; charset=utf-8"),
}

_LOG_PATH: Path | None = None
_LOG_LOCK = threading.Lock()


def log(message: str) -> None:
    """Пишет строку в консоль (если есть) и в файл журнала."""
    line = f"{time.perf_counter() - T_PROCESS:7.3f}s | {time.time():.3f} | {message}"
    with _LOG_LOCK:
        if sys.stderr is not None:
            try:
                print(line, file=sys.stderr, flush=True)
            except Exception:
                pass
        if _LOG_PATH is not None:
            try:
                with _LOG_PATH.open("a", encoding="utf-8") as fh:
                    fh.write(line + "\n")
            except OSError:
                pass


def resource_dir() -> Path:
    """Папка ресурсов: рядом со скриптом или в распакованной сборке."""
    if getattr(sys, "frozen", False):
        return Path(getattr(sys, "_MEIPASS", Path(sys.executable).parent))
    return Path(__file__).resolve().parent


def web_dir() -> Path:
    """Папка со статикой (в сборке — _MEIPASS/web)."""
    base = resource_dir()
    candidate = base / "web"
    return candidate if candidate.is_dir() else base


class SpikeServer(ThreadingHTTPServer):
    """Локальный HTTP-сервер: статика без токена, /api/ping — с токеном."""

    allow_reuse_address = True
    daemon_threads = True

    def __init__(self, address, web_root: Path, token: str):
        self.web_root = web_root
        self.token = token
        super().__init__(address, SpikeHandler)


class SpikeHandler(BaseHTTPRequestHandler):
    server_version = "ToDoroSpike/1.0"
    server: SpikeServer

    def log_message(self, fmt, *args):  # не засорять вывод и не логировать токен
        pass

    def _send(self, status: int, body: bytes, content_type: str, extra: dict | None = None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _send_json(self, status: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self._send(status, body, "application/json; charset=utf-8")

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if self.command == "HEAD":
            pass
        if path == "/api/ping":
            self._ping()
            return
        entry = STATIC_FILES.get(path)
        if entry is None:
            self._send_json(404, {"error": {"message": "Не найдено", "code": "not_found"}})
            return
        name, content_type = entry
        try:
            body = (self.server.web_root / name).read_bytes()
        except OSError:
            self._send_json(500, {"error": {"message": "Файл недоступен", "code": "static"}})
            return
        self._send(200, body, content_type)

    do_HEAD = do_GET

    def do_POST(self):
        self._send_json(405, {"error": {"message": "Метод не поддерживается", "code": "method"}})

    def _ping(self):
        key = self.headers.get("X-ToDoro-Key", "")
        if not secrets.compare_digest(key, self.server.token):
            self._send_json(403, {"error": {"message": "Нет доступа", "code": "forbidden"}})
            return
        port = self.server.server_address[1]
        self._send_json(200, {"ok": True, "message": "pong", "port": port, "wall_time": time.time()})


class Api:
    """JS-мост pywebview: bootstrap, report, pick_file, quit."""

    def __init__(self, state: "SpikeState"):
        # Имя с подчёркиванием: pywebview не обходит приватные атрибуты при
        # построении JS-объекта (иначе рекурсия по window.native/.NET).
        self._state = state

    def bootstrap(self) -> dict:
        log("JS→Python bootstrap()")
        self._state.marks["bootstrap"] = time.perf_counter()
        return {
            "port": self._state.port,
            "token": self._state.token,
            "theme": self._state.theme,
            "version": "spike",
            "dialog_check": self._state.args.dialog_check,
        }

    def report(self, info: dict) -> bool:
        self._state.marks["report"] = time.perf_counter()
        log(f"JS→Python report(): {json.dumps(info, ensure_ascii=False)}")
        self._state.report_info = info
        self._state.report_event.set()
        return True

    def pick_file(self):
        log("JS→Python pick_file(): открываю create_file_dialog")
        if self._state.args.dialog_check:
            threading.Thread(target=self._state.close_own_dialog, name="spike-dialog", daemon=True).start()
        try:
            result = self._state.window.create_file_dialog(
                self._state.file_dialog_open,
                directory=str(Path.home()),
                allow_multiple=False,
                file_types=("Все файлы (*.*)",),
            )
        except Exception as exc:  # важно: сообщить, если вызов из потока JS ломается
            log(f"pick_file: исключение {type(exc).__name__}: {exc}")
            return {"error": f"{type(exc).__name__}: {exc}"}
        log(f"pick_file: результат {result!r}")
        return list(result) if result else None

    def quit(self) -> bool:
        log("JS→Python quit(): закрываю окно")
        self._state.window.destroy()
        return True


class SpikeState:
    def __init__(self, args, port: int, token: str, theme: str):
        self.args = args
        self.port = port
        self.token = token
        self.theme = theme
        self.window = None
        self.marks: dict[str, float] = {}
        self.report_info: dict | None = None
        self.report_event = threading.Event()
        self.file_dialog_open = 10  # webview.FileDialog.OPEN, уточняется в main()

    def own_windows(self) -> list[tuple[int, str, str]]:
        """Видимые окна верхнего уровня нашего процесса (для DevTools/диалога)."""
        user32 = ctypes.windll.user32
        pid = os.getpid()
        found: list[tuple[int, str, str]] = []
        proc = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
        user32.GetWindowThreadProcessId.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_ulong)]
        user32.IsWindowVisible.argtypes = [ctypes.c_void_p]
        user32.GetWindowTextW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_int]
        user32.GetClassNameW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_int]
        user32.EnumWindows.argtypes = [proc, ctypes.c_void_p]

        def callback(hwnd, _):
            owner = ctypes.c_ulong()
            user32.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
            if owner.value != pid:
                return True
            if not user32.IsWindowVisible(hwnd):
                return True
            title_buf = ctypes.create_unicode_buffer(256)
            class_buf = ctypes.create_unicode_buffer(256)
            user32.GetWindowTextW(hwnd, title_buf, 256)
            user32.GetClassNameW(hwnd, class_buf, 256)
            found.append((int(hwnd or 0), title_buf.value, class_buf.value))
            return True

        user32.EnumWindows(proc(callback), None)
        return found

    def devtools_windows(self) -> list[tuple[int, str, str, int]]:
        """Видимые окна всех процессов с заголовком про DevTools."""
        user32 = ctypes.windll.user32
        found: list[tuple[int, str, str, int]] = []
        proc = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
        user32.GetWindowThreadProcessId.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_ulong)]
        user32.IsWindowVisible.argtypes = [ctypes.c_void_p]
        user32.GetWindowTextW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_int]
        user32.GetClassNameW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_int]
        user32.EnumWindows.argtypes = [proc, ctypes.c_void_p]

        def callback(hwnd, _):
            if not user32.IsWindowVisible(hwnd):
                return True
            title_buf = ctypes.create_unicode_buffer(256)
            class_buf = ctypes.create_unicode_buffer(256)
            user32.GetWindowTextW(hwnd, title_buf, 256)
            user32.GetClassNameW(hwnd, class_buf, 256)
            if "devtools" in title_buf.value.lower() or "devtools" in class_buf.value.lower():
                owner = ctypes.c_ulong()
                user32.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
                found.append((int(hwnd or 0), title_buf.value, class_buf.value, owner.value))
            return True

        user32.EnumWindows(proc(callback), None)
        return found

    def close_own_dialog(self) -> None:
        """Автотест диалога: найти видимое окно #32770 своего процесса и закрыть."""
        user32 = ctypes.windll.user32
        user32.PostMessageW.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_size_t, ctypes.c_ssize_t]
        for _ in range(60):
            time.sleep(0.1)
            for hwnd, title, cls in self.own_windows():
                if cls == "#32770":
                    log(f"dialog-check: найдено окно диалога hwnd={hwnd} title={title!r}, отправляю WM_CLOSE")
                    user32.PostMessageW(ctypes.c_void_p(hwnd), 0x0010, 0, 0)
                    return
        log("dialog-check: окно диалога #32770 не появилось")


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="Спайк pywebview для ToDoro")
    parser.add_argument("--log", default=os.environ.get("TODORO_SPIKE_LOG", ""), help="файл журнала")
    parser.add_argument("--theme", choices=("light", "dark"), default="light")
    parser.add_argument("--debug", action="store_true", help="webview.start(debug=True) — DevTools")
    parser.add_argument("--auto-close", type=float, default=None, help="закрыть окно через N секунд после report")
    parser.add_argument("--ready-timeout", type=float, default=20.0, help="ждать report от JS, секунд")
    parser.add_argument("--dialog-check", action="store_true", help="автоматически открыть и закрыть диалог файла")
    parser.add_argument("--screenshot", default="", help="снять окно в PNG после готовности")
    parser.add_argument("--toggle-theme", action="store_true", help="нажать кнопку темы перед скриншотом")
    parser.add_argument("--no-icon", action="store_true", help="не передавать icon в webview.start")
    return parser.parse_args(argv)


def diagnose_python() -> None:
    from importlib import metadata

    log(f"Python {sys.version.split()[0]} ({sys.executable}), frozen={getattr(sys, 'frozen', False)}")
    for package in ("pywebview", "pythonnet", "clr_loader", "cffi"):
        try:
            log(f"версия {package}: {metadata.version(package)}")
        except metadata.PackageNotFoundError:
            log(f"версия {package}: не установлен")


def controller(state: SpikeState, args) -> None:
    """Фоновый поток pywebview: ждёт report от JS, затем опции автотеста."""
    log("gui: старт функции func (окно создаётся)")
    reported = state.report_event.wait(args.ready_timeout)
    if reported:
        report_ms = (state.marks.get("report", 0) - T_PROCESS) * 1000
        log(f"gui: страница готова, report через {report_ms:.0f} мс от старта процесса")
    else:
        log("gui: report от JS не получен (таймаут)")

    if args.dialog_check and reported:
        log("dialog-check: вызываю pick_file через JS...")
        state.window.evaluate_js("window.__spikeAdmin ? window.__spikeAdmin.pick() : null")

    if args.toggle_theme and reported:
        log("переключаю тему кнопкой на странице")
        log(f"evaluate_js: {state.window.evaluate_js('document.getElementById(\"themeBtn\").click(); document.documentElement.dataset.theme')!r}")

    if args.screenshot:
        time.sleep(0.8)
        try:
            import win32gui
            from PIL import ImageGrab

            hwnd = win32gui.FindWindow(None, "ToDoro Spike")
            if not hwnd:
                raise RuntimeError("окно ToDoro Spike не найдено")
            left, top, right, bottom = win32gui.GetWindowRect(hwnd)
            image = ImageGrab.grab(bbox=(left, top, right, bottom))
            image.save(args.screenshot)
            log(f"скриншот окна: {args.screenshot} ({image.size[0]}x{image.size[1]})")
        except Exception as exc:
            log(f"скриншот не удался: {type(exc).__name__}: {exc}")

    if args.auto_close is not None:
        log(f"gui: авто-закрытие через {args.auto_close} с")
        time.sleep(args.auto_close)
        log("gui: window.destroy()")
        state.window.destroy()


def main(argv=None) -> int:
    global _LOG_PATH
    args = parse_args(argv)
    if args.log:
        _LOG_PATH = Path(args.log)
        _LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
        _LOG_PATH.write_text("", encoding="utf-8")

    log("== старт спайка ==")
    diagnose_python()

    t_import = time.perf_counter()
    import webview  # импортируем после лога, чтобы измерить отдельно

    log(f"импорт webview: {(time.perf_counter() - t_import) * 1000:.0f} мс")

    token = secrets.token_urlsafe(24)
    state = SpikeState(args, 0, token, args.theme)
    server = SpikeServer(("127.0.0.1", 0), web_dir(), token)
    port = server.server_address[1]
    state.port = port
    threading.Thread(target=server.serve_forever, name="spike-http", daemon=True).start()
    log(f"сервер ThreadingHTTPServer на 127.0.0.1:{port} (статика: {web_dir()})")

    state.file_dialog_open = webview.FileDialog.OPEN

    icon_path = resource_dir() / "icon.ico"
    if not icon_path.is_file() and not getattr(sys, "frozen", False):
        icon_path = Path(__file__).resolve().parent.parent / "icon.ico"
    icon_arg = None if args.no_icon or not icon_path.is_file() else str(icon_path)
    log(f"иконка для окна: {icon_arg or 'не задана'}")

    # AppUserModelID — как в ToDoro; должен помочь панели задач и группировке окон.
    try:
        result = ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("ToDoro.Spike")
        log(f"SetCurrentProcessExplicitAppUserModelID: {result}")
    except Exception as exc:
        log(f"SetCurrentProcessExplicitAppUserModelID не удался: {exc}")

    t_window = time.perf_counter()
    window = webview.create_window(
        "ToDoro Spike",
        url=f"http://127.0.0.1:{port}/",
        js_api=Api(state),
        width=1100,
        height=760,
        min_size=(800, 600),
        background_color=DARK_BG if args.theme == "dark" else LIGHT_BG,
        text_select=True,
    )
    state.window = window
    log(f"create_window: {(time.perf_counter() - t_window) * 1000:.0f} мс")

    def on_shown() -> None:
        # Внимание: обработчики событий pywebview выполняются в отдельном потоке.
        # Обращаться к window.native (WinForms-объектам) оттуда нельзя — можно
        # получить взаимоблокировку с потоком UI. Читаем окно только через Win32.
        log("событие shown")

        def probe() -> None:
            time.sleep(0.6)
            windows = state.own_windows()
            log(f"видимые окна процесса: {windows}")
            if args.debug:
                log(f"окна DevTools: {state.devtools_windows()}")
            user32 = ctypes.windll.user32
            user32.SendMessageW.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_size_t, ctypes.c_ssize_t]
            user32.SendMessageW.restype = ctypes.c_ssize_t
            for hwnd, title, cls in windows:
                if title == "ToDoro Spike":
                    big = user32.SendMessageW(ctypes.c_void_p(hwnd), 0x007F, 1, 0)  # WM_GETICON, ICON_BIG
                    small = user32.SendMessageW(ctypes.c_void_p(hwnd), 0x007F, 0, 0)  # WM_GETICON, ICON_SMALL
                    log(f"окно {title!r} ({cls}): WM_GETICON big={big}, small={small}")

        threading.Thread(target=probe, name="spike-windows", daemon=True).start()

    def on_loaded() -> None:
        log("событие loaded (страница загружена)")

    def on_closing() -> None:
        log("событие closing (окно закрывается)")
        return None

    def on_closed() -> None:
        log("событие closed")

    window.events.shown += on_shown
    window.events.loaded += on_loaded
    window.events.closing += on_closing
    window.events.closed += on_closed

    t_start = time.perf_counter()
    log("webview.start()")
    try:
        webview.start(
            func=controller,
            args=(state, args),
            gui="edgechromium",
            debug=args.debug,
            icon=icon_arg,
            private_mode=True,
        )
        log("webview.start() завершён")
    finally:
        server.shutdown()
        server.server_close()
        log("сервер остановлен")
        alive = [t.name for t in threading.enumerate() if t is not threading.current_thread()]
        log(f"живые потоки после закрытия: {alive}")
    log(f"итого от webview.start до выхода: {(time.perf_counter() - t_start) * 1000:.0f} мс")
    return 0


if __name__ == "__main__":
    sys.exit(main())
