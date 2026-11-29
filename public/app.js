(function () {
  var nameInput = document.getElementById('nameInput');
  var openBtn = document.getElementById('openBtn');
  var downloadBtn = document.getElementById('downloadBtn');
  var copyLinkBtn = document.getElementById('copyLinkBtn');
  var copyTextBtn = document.getElementById('copyTextBtn');
  var fontToggleBtn = document.getElementById('fontToggleBtn');
  var themeToggle = document.getElementById('themeToggle');
  var editor = document.getElementById('editor');
  var statusEl = document.getElementById('status');
  var noteTitleEl = document.getElementById('noteTitle');
  var charCountEl = document.getElementById('charCount');
  var wordCountEl = document.getElementById('wordCount');
  var toastEl = document.getElementById('toast');

  var currentName = '';
  var saveTimer = null;
  var toastTimer = null;
  var loading = false;
  var lastSaved = '';

  // Restore Light / Dark theme preference
  var savedTheme = localStorage.getItem('notepad_theme');
  if (savedTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }

  themeToggle.addEventListener('click', function () {
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('notepad_theme', 'light');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('notepad_theme', 'dark');
    }
  });

  // Restore font preference (default is Monospace)
  var savedFont = localStorage.getItem('notepad_font');
  if (savedFont === 'serif') {
    editor.classList.add('serif-mode');
  }

  // Switch editor font between Monospace (default) and Serif
  fontToggleBtn.addEventListener('click', function () {
    editor.classList.toggle('serif-mode');
    var isSerif = editor.classList.contains('serif-mode');
    localStorage.setItem('notepad_font', isSerif ? 'serif' : 'mono');
    showToast(isSerif ? 'Switched to Serif font' : 'Switched to Monospace font');
  });

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2200);
  }

  function updateCounts() {
    var text = editor.value || '';
    if (charCountEl) {
      var chars = text.length;
      charCountEl.textContent = chars.toLocaleString('en-US') + (chars === 1 ? ' char' : ' chars');
    }
    if (wordCountEl) {
      var words = text.trim() ? text.trim().split(/\s+/).length : 0;
      wordCountEl.textContent = words.toLocaleString('en-US') + (words === 1 ? ' word' : ' words');
    }
    if (noteTitleEl && currentName) noteTitleEl.textContent = '/' + currentName;
  }

  function validName(name) {
    return /^[A-Za-z0-9][A-Za-z0-9-_]{0,63}$/.test(name);
  }

  function timeText(date) {
    var d = date || new Date();
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    var mo = String(d.getMonth() + 1).padStart(2, '0');
    return hh + ':' + mm + ' ' + dd + '-' + mo;
  }

  function setStatus(text, state) {
    statusEl.textContent = text;
    statusEl.setAttribute('data-state', state || 'idle');
  }

  function nameFromPath() {
    var p = window.location.pathname.replace(/^\/+|\/+$/g, '');
    return p.split('/')[0] || '';
  }

  function loadNote(name) {
    if (!validName(name)) {
      setStatus('Invalid note name. Use letters, numbers, - and _ only (1–64 chars).', 'error');
      return;
    }
    loading = true;
    currentName = name;
    nameInput.value = name;
    document.title = '/' + name + ' — Share Notepad';
    setStatus('Opening /' + name + '...', 'busy');

    fetch('/api/notes/' + encodeURIComponent(name))
      .then(function (r) {
        return r.json().then(function (d) { return { ok: r.ok, data: d }; });
      })
      .then(function (res) {
        loading = false;
        if (!res.ok) {
          setStatus(res.data.error || 'Could not open note.', 'error');
          return;
        }
        editor.value = res.data.content || '';
        lastSaved = editor.value;
        updateCounts();
        if (res.data.created) {
          setStatus('Created new note /' + name + ' — start typing, changes auto-save.', 'idle');
        } else {
          setStatus('Opened note /' + name + '.', 'idle');
        }
        editor.focus();
      })
      .catch(function () {
        loading = false;
        setStatus('Network error, could not load note.', 'error');
      });
  }

  function saveNote() {
    if (!currentName || loading) return;
    var content = editor.value;
    if (content === lastSaved) return;
    setStatus('Saving changes...', 'busy');

    fetch('/api/notes/' + encodeURIComponent(currentName), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: content })
    })
      .then(function (r) {
        if (!r.ok) throw new Error('Save failed');
        return r.json();
      })
      .then(function () {
        lastSaved = content;
        setStatus('Saved at ' + timeText(new Date()), 'idle');
      })
      .catch(function () {
        setStatus('Save failed, will retry when you keep typing.', 'error');
      });
  }

  function openFromInput() {
    var name = nameInput.value.trim();
    if (!name) {
      setStatus('Please enter a note name first, e.g. test', 'error');
      nameInput.focus();
      return;
    }
    if (!validName(name)) {
      setStatus('Invalid note name. Use letters, numbers, - and _ only (1–64 chars).', 'error');
      return;
    }
    if (window.location.pathname !== '/' + name) {
      window.history.pushState({}, '', '/' + name);
    }
    loadNote(name);
  }

  openBtn.addEventListener('click', openFromInput);
  nameInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') openFromInput();
  });

  editor.addEventListener('input', function () {
    if (saveTimer) clearTimeout(saveTimer);
    setStatus('Typing...', 'busy');
    updateCounts();
    saveTimer = setTimeout(saveNote, 600);
  });

  downloadBtn.addEventListener('click', function () {
    if (!currentName) return;
    var blob = new Blob([editor.value], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = currentName + '.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Downloaded ' + currentName + '.txt');
  });

  copyLinkBtn.addEventListener('click', function () {
    navigator.clipboard.writeText(window.location.href).then(function () {
      showToast('Shareable link copied to clipboard!');
    });
  });

  copyTextBtn.addEventListener('click', function () {
    if (!editor.value) {
      showToast('Note is empty');
      return;
    }
    navigator.clipboard.writeText(editor.value).then(function () {
      showToast('Note content copied to clipboard!');
    });
  });

  window.addEventListener('popstate', function () {
    var name = nameFromPath() || 'test';
    loadNote(name);
  });

  var initial = nameFromPath() || 'test';
  if (!nameFromPath()) {
    window.history.replaceState({}, '', '/test');
  }
  loadNote(initial);
})();
