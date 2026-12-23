"""Вспомогательная проверка спайка: ищет окно DevTools среди всех окон Windows."""
import ctypes
import time

user32 = ctypes.windll.user32
proc = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
user32.GetWindowThreadProcessId.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_ulong)]
user32.IsWindowVisible.argtypes = [ctypes.c_void_p]
user32.GetWindowTextW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_int]
user32.GetClassNameW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_int]
user32.EnumWindows.argtypes = [proc, ctypes.c_void_p]


def scan():
    found = []

    def callback(hwnd, _):
        if not user32.IsWindowVisible(hwnd):
            return True
        title = ctypes.create_unicode_buffer(256)
        cls = ctypes.create_unicode_buffer(256)
        user32.GetWindowTextW(hwnd, title, 256)
        user32.GetClassNameW(hwnd, cls, 256)
        t = title.value
        c = cls.value
        if "devtools" in t.lower() or "Chrome_WidgetWin" in c or "webview" in c.lower():
            owner = ctypes.c_ulong()
            user32.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
            found.append((int(hwnd or 0), t, c, owner.value))
        return True

    user32.EnumWindows(proc(callback), None)
    return found


for step in range(10):
    time.sleep(0.5)
    items = scan()
    print(f"t={step * 0.5 + 0.5:.1f}s", items, flush=True)
