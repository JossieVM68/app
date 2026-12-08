(function () {
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1800);
  }

  // Pantalla de "trabajando…" para acciones largas
  $$('form[data-busy]').forEach(function (f) {
    f.addEventListener('submit', function () {
      var b = document.getElementById('busy');
      document.getElementById('busy-msg').textContent = f.dataset.busy;
      b.hidden = false;
      $$('button', f).forEach(function (x) { x.disabled = true; });
    });
  });

  // Confirmar antes de borrar
  $$('form[data-confirm]').forEach(function (f) {
    f.addEventListener('submit', function (e) { if (!confirm(f.dataset.confirm)) e.preventDefault(); });
  });

  // Avisos: cerrar; el aviso del asistente se recuerda
  $$('.notice[data-notice]').forEach(function (n) {
    try { if (localStorage.getItem('oculto:' + n.dataset.notice)) return; } catch (e) {}
    n.hidden = false;
  });
  $$('[data-dismiss]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var box = btn.closest('.flash, .notice');
      if (box.dataset.notice) { try { localStorage.setItem('oculto:' + box.dataset.notice, '1'); } catch (e) {} }
      box.remove();
    });
  });
  // Los mensajes de éxito se van solos
  $$('.flash').forEach(function (f) {
    var sticky = f.dataset.poll || ['error', 'warn', 'info'].some(function (k) { return f.classList.contains(k); });
    if (!sticky && f.closest('.flashes')) setTimeout(function () { if (f.isConnected) f.remove(); }, 6000);
  });

  // Mostrar/ocultar secciones
  $$('[data-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var el = document.getElementById(btn.dataset.toggle); el.hidden = !el.hidden;
      $$('[data-toggle="' + btn.dataset.toggle + '"]').forEach(function (b) { b.setAttribute('aria-expanded', String(!el.hidden)); });
      if (!el.hidden) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var first = el.querySelector('input, textarea, select'); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 300);
      }
    });
  });

  // Pestañas (con flechas del teclado)
  $$('[data-tabs]').forEach(function (tabs) {
    var all = $$('[data-tab]', tabs);
    function show(t) {
      all.forEach(function (o) {
        var on = o === t;
        o.classList.toggle('on', on);
        o.setAttribute('role', 'tab'); o.setAttribute('aria-selected', String(on)); o.tabIndex = on ? 0 : -1;
        document.getElementById(o.dataset.tab).hidden = !on;
      });
    }
    all.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
        if (j === null) return;
        var n = all[(j + all.length) % all.length]; show(n); n.focus(); e.preventDefault();
      });
    });
    show(all.filter(function (t) { return t.classList.contains('on'); })[0] || all[0]);
  });

  // Copiar
  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var el = document.getElementById(btn.dataset.copy);
      var txt = el.value || el.textContent;
      var done = function () { toast('¡Copiado! Ya puedes pegarlo.'); };
      var legacy = function () { el.select(); document.execCommand('copy'); done(); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, legacy); else legacy();
    });
  });

  // Enviar al elegir en un select
  $$('select[data-autosubmit]').forEach(function (s) {
    s.addEventListener('change', function () { if (s.value) s.form.submit(); });
  });
  $$('select[data-autosubmit-any]').forEach(function (s) {
    s.addEventListener('change', function () { s.form.submit(); });
  });

  // Avisar si se sale con cambios sin guardar en los textos
  $$('form').forEach(function (f) {
    if (!f.querySelector('textarea')) return;
    var dirty = false;
    f.addEventListener('input', function () { dirty = true; });
    f.addEventListener('submit', function () { dirty = false; });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  });

  // Seguir el progreso de la búsqueda
  var st = document.querySelector('[data-poll]');
  if (st) {
    var label = st.querySelector('span') || st;
    var tick = function () {
      fetch('/api/estado-busqueda', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
        if (d.running) {
          var last = (d.log || []).slice(-1)[0];
          label.textContent = 'Buscando vacantes… ' + (last ? '(' + last + ')' : '');
          setTimeout(tick, 5000);
        } else { location.reload(); }
      }).catch(function () { setTimeout(tick, 10000); });
    };
    setTimeout(tick, 4000);
  }
  // App instalable: registra el service worker y muestra el botón «Instalar»
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  }
  var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) document.documentElement.classList.add('standalone');
  document.querySelectorAll('[data-installed]').forEach(function (el) { el.hidden = !standalone; });
  document.querySelectorAll('[data-not-installed]').forEach(function (el) { el.hidden = standalone; });
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferredPrompt = e;
    document.querySelectorAll('[data-install]').forEach(function (b) { b.hidden = false; });
  });
  document.querySelectorAll('[data-install]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        document.querySelectorAll('[data-install]').forEach(function (x) { x.hidden = true; });
      });
    });
  });
  window.addEventListener('appinstalled', function () {
    if (typeof toast === 'function') toast('¡Listo! La app quedó en tu pantalla de inicio.');
  });
})();
