const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'notes.json');

const SAMPLE_TEST = [
  'Sample note - /test',
  'Note: Anyone with the link can edit this page, so avoid storing passwords or sensitive data here.'
].join('\n');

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

app.get('/health', (req, res) => {
  res.json({ ok: true, notes: Object.keys(notes).length });
});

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

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/:name', (req, res, next) => {
  const name = req.params.name;
  if (!isValidName(name)) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

loadNotes();

app.listen(PORT, () => {
  console.log('Shared notepad listening on port ' + PORT);
});
