(function () {
  var nameInput = document.getElementById('nameInput');
  var openBtn = document.getElementById('openBtn');
  var downloadBtn = document.getElementById('downloadBtn');
  var editor = document.getElementById('editor');
  var statusEl = document.getElementById('status');
  var noteTitleEl = document.getElementById('noteTitle');
  var charCountEl = document.getElementById('charCount');
  var wordCountEl = document.getElementById('wordCount');

  function updateCounts() {
    var text = editor.value || '';
    if (charCountEl) charCountEl.textContent = text.length.toLocaleString('vi-VN') + ' ký tự';
    if (wordCountEl) {
      var words = text.trim() ? text.trim().split(/\s+/).length : 0;
      wordCountEl.textContent = words.toLocaleString('vi-VN') + ' từ';
    }
    if (noteTitleEl && currentName) noteTitleEl.textContent = '/' + currentName;
  }

  var currentName = '';
  var saveTimer = null;
  var loading = false;
  var lastSaved = '';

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

  function setStatus(text) {
    statusEl.textContent = text;
  }

  function nameFromPath() {
    var p = window.location.pathname.replace(/^\/+|\/+$/g, '');
    return p.split('/')[0] || '';
  }

  function loadNote(name) {
    if (!validName(name)) {
      setStatus('Tên ghi chú không hợp lệ. Chỉ dùng chữ, số, - và _, dài 1-64 ký tự.');
      return;
    }
    loading = true;
    currentName = name;
    nameInput.value = name;
    setStatus('Đang mở /' + name + '...');
    fetch('/api/notes/' + encodeURIComponent(name))
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        loading = false;
        if (!res.ok) {
          setStatus(res.data.error || 'Không mở được ghi chú.');
          return;
        }
        // This is the key fix: always replace the editor with the loaded note.
        editor.value = res.data.content || '';
        lastSaved = editor.value;
        updateCounts();
        if (res.data.created) {
          setStatus('Đã tạo ghi chú mới /' + name + ' - input...');
        } else {
          setStatus('Đã mở ghi chú /' + name + '.');
        }
        editor.focus();
      })
      .catch(function () {
        loading = false;
        setStatus('Lỗi mạng, không mở được ghi chú.');
      });
  }

  function saveNote() {
    if (!currentName || loading) return;
    var content = editor.value;
    if (content === lastSaved) return;
    setStatus('Đang lưu...');
    fetch('/api/notes/' + encodeURIComponent(currentName), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: content })
    })
      .then(function (r) { return r.json(); })
      .then(function () {
        lastSaved = content;
        setStatus('Đã lưu ' + timeText(new Date()));
      })
      .catch(function () {
        setStatus('Lưu thất bại, sẽ thử lại khi bạn gõ tiếp.');
      });
  }

  function openFromInput() {
    var name = nameInput.value.trim();
    if (!name) {
      setStatus('Nhập tên ghi chú trước, ví dụ test.');
      return;
    }
    if (!validName(name)) {
      setStatus('Tên ghi chú không hợp lệ. Chỉ dùng chữ, số, - và _, dài 1-64 ký tự.');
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
    setStatus('Đang gõ...');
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
