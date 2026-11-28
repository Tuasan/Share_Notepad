// Shared notepad - Render ready
// Only one address bar: notepad / <name> with one button "Mo / Tao"
// No list of all notes, no separate create button, no delete button.
// Changing the name and pressing the button must load that note at once.

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'notes.json');

const SAMPLE_TEST = [
  'Ghi chú mẫu - /test',
  '',
  'Đây là ví dụ notepad chia sẻ kiểu shrib.com.',
  'Ai vào đúng đường dẫn /test cũng thấy nội dung này và sửa được.',
  '',
  'Việc cần làm hôm nay:',
  '- Ghi nhanh ý tưởng vào đây',
  '- Chia sẻ link cho bạn bè cùng sửa',
  '- Nội dung tự lưu, không cần bấm Save',
  '',
  'Thử ngay:',
  '1. Sửa một dòng ở trên',
  '2. Tải lại trang, nội dung vẫn còn',
  '3. Đổi tên ghi chú khác, ví dụ /ghichu2, sẽ tạo ghi chú mới',
  '',
  'Lưu ý: ai có link đều sửa được, nên đừng ghi mật khẩu hay thông tin nhạy cảm vào đây.'
].join('\n');

// In-memory cache, loaded from the JSON file at startup.
let notes = {};
let saveTimer = null;

function loadNotes() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw || '{}');
      if (parsed && typeof parsed === 'object') notes = parsed;
    }
  } catch (e) {
    notes = {};
  }
  // Seed /test only if it does not already exist.
  if (!Object.prototype.hasOwnProperty.call(notes, 'test')) {
    notes.test = { content: SAMPLE_TEST, updated_at: new Date().toISOString() };
    saveNotesNow();
  }
}

function saveNotesNow() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(notes, null, 2), 'utf8');
    fs.renameSync(tmp, DATA_FILE);
  } catch (e) {
    // Keep serving from memory if the disk write fails.
    console.error('Save failed:', e.message);
  }
}

function saveNotesSoon() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNotesNow, 200);
}

function isValidName(name) {
  return typeof name === 'string' && /^[A-Za-z0-9][A-Za-z0-9-_]{0,63}$/.test(name);
}

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Health check for Render.
app.get('/health', (req, res) => {
  res.json({ ok: true, notes: Object.keys(notes).length });
});

// Get a note, create an empty one if it does not exist yet.
app.get('/api/notes/:name', (req, res) => {
  const name = req.params.name;
  if (!isValidName(name)) {
    return res.status(400).json({ error: 'Ten ghi chu khong hop le. Chi dung chu, so, - va _, dai 1-64 ky tu.' });
  }
  if (!Object.prototype.hasOwnProperty.call(notes, name)) {
    notes[name] = { content: '', updated_at: new Date().toISOString() };
    saveNotesSoon();
    return res.json({ name, content: '', created: true, updated_at: notes[name].updated_at });
  }
  return res.json({ name, content: notes[name].content, created: false, updated_at: notes[name].updated_at });
});

// Save a note.
app.put('/api/notes/:name', (req, res) => {
  const name = req.params.name;
  if (!isValidName(name)) {
    return res.status(400).json({ error: 'Ten ghi chu khong hop le. Chi dung chu, so, - va _, dai 1-64 ky tu.' });
  }
  const content = typeof req.body.content === 'string' ? req.body.content : '';
  if (content.length > 200000) {
    return res.status(400).json({ error: 'Noi dung qua dai.' });
  }
  notes[name] = { content, updated_at: new Date().toISOString() };
  saveNotesSoon();
  return res.json({ name, updated_at: notes[name].updated_at });
});

// Root: serve the SPA. The client defaults to /test.
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Any valid note path serves the SPA. The client reads the path name.
app.get('/:name', (req, res, next) => {
  const name = req.params.name;
  if (!isValidName(name)) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

loadNotes();

app.listen(PORT, () => {
  console.log('Shared notepad listening on port ' + PORT);
});
