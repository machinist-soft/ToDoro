// Логика спайка: мост pywebview → bootstrap → fetch /api/ping с токеном.
(function () {
  'use strict';

  var summary = document.getElementById('summary');
  var logEl = document.getElementById('log');
  var themeBtn = document.getElementById('themeBtn');
  var pickBtn = document.getElementById('pickBtn');
  var quitBtn = document.getElementById('quitBtn');
  var drop = document.getElementById('drop');

  function line(text, kind) {
    var span = document.createElement('div');
    if (kind) { span.className = kind; }
    span.textContent = text; // только textContent, без innerHTML
    logEl.appendChild(span);
  }

  // --- тема: только атрибут data-theme на <html>, переключение на лету ---
  var dark = false;
  themeBtn.addEventListener('click', function () {
    dark = !dark;
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    themeBtn.textContent = dark ? 'Светлая тема' : 'Тёмная тема';
  });

  // --- мост pywebview ---
  var booted = false;
  var timeout = setTimeout(function () {
    if (!booted) {
      summary.textContent = 'Мост pywebview не ответил за 5 с';
      line('Таймаут pywebviewready', 'err');
    }
  }, 5000);

  window.addEventListener('pywebviewready', async function () {
    if (booted) { return; }
    booted = true;
    clearTimeout(timeout);
    try {
      line('pywebviewready получен');
      var boot = await window.pywebview.api.bootstrap();
      line('bootstrap(): port=' + boot.port + ', theme=' + boot.theme + ', version=' + boot.version);
      if (boot.theme === 'dark') {
        dark = true;
        document.documentElement.setAttribute('data-theme', 'dark');
        themeBtn.textContent = 'Светлая тема';
      }

      // 1) с правильным токеном
      var res = await fetch('/api/ping', { headers: { 'X-ToDoro-Key': boot.token } });
      var data = await res.json();
      line('GET /api/ping (с токеном): ' + res.status + ' ' + JSON.stringify(data), res.ok ? 'ok' : 'err');

      // 2) без токена — должен быть 403
      var deny = await fetch('/api/ping');
      line('GET /api/ping (без токена): ' + deny.status, deny.status === 403 ? 'ok' : 'err');

      var ok = res.ok && data.ok === true && deny.status === 403;
      summary.textContent = '';
      var label = document.createElement('span');
      label.textContent = ok ? 'Всё сработало: мост, сервер, токен ' : 'Есть ошибки — смотри лог ';
      summary.appendChild(label);
      var pill = document.createElement('span');
      pill.className = ok ? 'pill' : 'pill err';
      pill.textContent = ok ? 'OK' : 'ОШИБКА';
      summary.appendChild(pill);

      await window.pywebview.api.report({
        ok: ok,
        ping_status: res.status,
        deny_status: deny.status,
        port: boot.port,
        ua: navigator.userAgent,
        page_time: performance.now()
      });
    } catch (err) {
      summary.textContent = 'Ошибка: ' + err;
      line('Ошибка: ' + err, 'err');
      try { await window.pywebview.api.report({ ok: false, error: String(err) }); } catch (e) { /* мост недоступен */ }
    }
  });

  pickBtn.addEventListener('click', async function () {
    try {
      var files = await window.pywebview.api.pick_file();
      line('Диалог выбора файла вернул: ' + JSON.stringify(files), files && files.length ? 'ok' : '');
    } catch (err) {
      line('Ошибка диалога: ' + err, 'err');
    }
  });

  quitBtn.addEventListener('click', function () {
    window.pywebview.api.quit();
  });

  // Хук для автотеста диалога из Python (evaluate_js).
  window.__spikeAdmin = {
    pick: function () { pickBtn.click(); }
  };

  // --- drag&drop: HTML5 File API (для ручной проверки) ---
  ['dragenter', 'dragover'].forEach(function (name) {
    drop.addEventListener(name, function (e) {
      e.preventDefault();
      drop.classList.add('over');
    });
  });
  drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
  drop.addEventListener('drop', async function (e) {
    e.preventDefault();
    drop.classList.remove('over');
    var files = Array.from(e.dataTransfer.files || []);
    line('drop: файлов=' + files.length);
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var buf = await f.arrayBuffer();
      line('  ' + f.name + ': ' + f.size + ' байт, arrayBuffer=' + buf.byteLength + ', путь=' + (f.pywebviewFullPath || 'нет'));
    }
  });
})();
