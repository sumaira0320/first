const fs = require('node:fs');
const path = require('node:path');

let DatabaseSync = null;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch {
  DatabaseSync = null;
}

let dbInstance = null;
let jsonStore = null;

function handleCors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}

function wantsHtml(req, urlObj) {
  if (urlObj.searchParams.get('format') === 'json') return false;
  if (urlObj.searchParams.get('format') === 'html') return true;
  const accept = (req.headers.accept || '').toLowerCase();
  return accept.includes('text/html');
}

function sendJson(res, statusCode, payload) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload, null, 2));
}

function sendHtml(res, statusCode, html) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(html);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderPageLayout({ title, subtitle, activePath, jsonLink, bodyHtml }) {
  const navItems = [
    { href: '/api/all_users', label: 'All Users (120)' },
    { href: '/api/register', label: 'Register' },
    { href: '/api/login', label: 'Login' },
    { href: '/api/send_request', label: 'Send Request' },
    { href: '/api/delete_request', label: 'Delete Request' },
  ];

  const navHtml = navItems
    .map(
      (item) =>
        `<a class="nav-link ${item.href === activePath ? 'active' : ''}" href="${item.href}">${item.label}</a>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} — sumairaghazal.com</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: #f4f6fb; color: #192344; padding: 20px 14px 48px; }
    .wrap { max-width: 980px; margin: 0 auto; }
    .header { background: linear-gradient(135deg, #192344, #5c4bc4); color: #fff; padding: 22px 24px; border-radius: 18px; margin-bottom: 16px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    .header h1 { margin: 0 0 4px; font-size: 22px; }
    .header p { margin: 0; font-size: 13px; opacity: 0.88; }
    .json-btn { background: rgba(255,255,255,0.18); color: #fff; text-decoration: none; padding: 8px 14px; border-radius: 10px; font-size: 12.5px; font-weight: 700; border: 1px solid rgba(255,255,255,0.28); }
    .json-btn:hover { background: rgba(255,255,255,0.28); }
    .nav { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    .nav-link { text-decoration: none; padding: 9px 14px; border-radius: 10px; background: #fff; color: #192344; font-weight: 700; font-size: 13px; border: 1px solid #e2e6f0; }
    .nav-link.active { background: #5c4bc4; color: #fff; border-color: #5c4bc4; }
    .card { background: #fff; border-radius: 16px; padding: 20px; border: 1px solid #e4e7f2; box-shadow: 0 6px 20px rgba(25,35,68,0.05); margin-bottom: 16px; }
    .card h2 { margin: 0 0 12px; font-size: 17px; color: #192344; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
    label { display: block; font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 5px; }
    input { width: 100%; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 14px; }
    button { background: #5c4bc4; color: #fff; border: none; padding: 11px 18px; border-radius: 10px; font-weight: 700; font-size: 13.5px; cursor: pointer; margin-top: 12px; }
    button.danger { background: #dc2626; }
    button:hover { opacity: 0.92; }
    .msg { margin-top: 12px; padding: 12px 14px; border-radius: 10px; font-size: 13.5px; font-weight: 600; display: none; }
    .msg.ok { display: block; background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .msg.err { display: block; background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
    th { background: #192344; color: #fff; text-align: left; padding: 11px 12px; font-weight: 700; white-space: nowrap; }
    td { padding: 10px 12px; border-bottom: 1px solid #edf0f7; }
    tr:nth-child(even) td { background: #fafbfe; }
    tr:hover td { background: #eef1ff; }
    .badge { display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 700; }
    .badge-id { background: #ede9fe; color: #5b21b6; }
    .badge-pending { background: #fef3c7; color: #92400e; }
    .badge-accepted { background: #dcfce7; color: #166534; }
    .search-bar { margin-bottom: 14px; max-width: 360px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <div>
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(subtitle)}</p>
      </div>
      <a class="json-btn" href="${jsonLink}">View Raw JSON</a>
    </div>
    <div class="nav">${navHtml}</div>
    ${bodyHtml}
  </div>
</body>
</html>`;
}

async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function getDbPath() {
  return process.env.VERCEL
    ? '/tmp/friendconnect.db'
    : path.join(__dirname, 'friendconnect.db');
}

function getJsonFallbackPath() {
  return process.env.VERCEL
    ? '/tmp/friendconnect_store.json'
    : path.join(__dirname, 'friendconnect_store.json');
}

function formatNow() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

const FIRST_NAMES = [
  'Ayesha', 'Ali', 'Fatima', 'Bilal', 'Zainab', 'Usman', 'Hira', 'Hamza',
  'Sana', 'Ahmed', 'Maryam', 'Hassan', 'Amina', 'Saad', 'Noor', 'Tariq',
  'Iqra', 'Danish', 'Mahnoor', 'Faisal', 'Laiba', 'Kamran', 'Kiran', 'Imran',
  'Hafsa', 'Salman', 'Nimra', 'Adnan', 'Rida', 'Waqas', 'Rabia', 'Zeeshan',
  'Sadia', 'Farhan', 'Bushra', 'Shahzaib', 'Areeba', 'Asad', 'Komal', 'Umar',
  'Mehwish', 'Taimoor', 'Saba', 'Junaid', 'Alishba', 'Owais', 'Nadia', 'Kashif',
  'Huma', 'Rehan', 'Saira', 'Arslan', 'Fiza', 'Muneeb', 'Esha', 'Haris',
  'Anam', 'Shoaib', 'Zoya', 'Noman'
];

const LAST_NAMES = [
  'Khan', 'Raza', 'Ahmed', 'Malik', 'Sheikh', 'Siddiqui', 'Tariq', 'Butt',
  'Chaudhry', 'Qureshi', 'Javed', 'Iqbal', 'Hussain', 'Akram', 'Shah',
  'Nadeem', 'Ashraf', 'Mirza', 'Abbasi', 'Bhatti', 'Gondal', 'Cheema',
  'Gill', 'Rana', 'Dar', 'Mughal', 'Saeed', 'Anwar', 'Saleem', 'Mehmood'
];

function generateSampleUsers(total = 120) {
  const users = [
    { name: 'Sumaira Ghazal', email: 'sumaira@bgnu.edu.pk', password: '123456' },
    { name: 'Muhammad Nabeel Akram', email: 'nabeel.akram@bgnu.edu.pk', password: '123456' },
  ];
  let idx = 0;
  while (users.length < total) {
    const first = FIRST_NAMES[idx % FIRST_NAMES.length];
    const last = LAST_NAMES[Math.floor(idx / 2) % LAST_NAMES.length];
    const number = users.length + 1;
    users.push({
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${number}@bgnu.edu.pk`,
      password: '123456',
    });
    idx++;
  }
  return users;
}

function getJsonStore() {
  if (jsonStore) return jsonStore;
  const p = getJsonFallbackPath();
  if (fs.existsSync(p)) {
    try {
      jsonStore = JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch {
      jsonStore = null;
    }
  }
  if (!jsonStore) {
    const now = formatNow();
    const samples = generateSampleUsers(120);
    jsonStore = {
      nextUserId: samples.length + 1,
      nextRequestId: 1,
      user: samples.map((u, i) => ({
        id: i + 1,
        name: u.name,
        email: u.email,
        password: u.password,
        created_at: now,
      })),
      user_request: [],
    };
    saveJsonStore();
  }
  return jsonStore;
}

function saveJsonStore() {
  try {
    fs.writeFileSync(getJsonFallbackPath(), JSON.stringify(jsonStore));
  } catch {
    // ignore
  }
}

function getDb() {
  if (!DatabaseSync) return null;
  if (dbInstance) return dbInstance;

  const db = new DatabaseSync(getDbPath());
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS user (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS user_request (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      date_time TEXT NOT NULL,
      request_status TEXT NOT NULL DEFAULT 'pending',
      FOREIGN KEY (sender_id) REFERENCES user(id) ON DELETE CASCADE,
      FOREIGN KEY (receiver_id) REFERENCES user(id) ON DELETE CASCADE
    );
  `);

  dbInstance = db;

  const row = db.prepare('SELECT COUNT(*) AS count FROM user').get();
  if ((row?.count ?? 0) < 100) {
    const samples = generateSampleUsers(120);
    const stmt = db.prepare(
      'INSERT OR IGNORE INTO user (name, email, password, created_at) VALUES (?, ?, ?, ?)'
    );
    const ts = formatNow();
    db.exec('BEGIN TRANSACTION');
    try {
      for (const u of samples) {
        stmt.run(u.name, u.email, u.password, ts);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return dbInstance;
}

function registerUser({ name, email, password }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '').trim();

  if (!cleanName || !cleanEmail || !cleanPassword) {
    return { ok: false, status: 400, error: 'Name, email, and password are required.' };
  }

  const db = getDb();
  const createdAt = formatNow();

  if (!db) {
    const store = getJsonStore();
    if (store.user.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, status: 409, error: 'Email already registered. Please login.' };
    }
    const u = {
      id: store.nextUserId++,
      name: cleanName,
      email: cleanEmail,
      password: cleanPassword,
      created_at: createdAt,
    };
    store.user.push(u);
    saveJsonStore();
    return {
      ok: true,
      status: 201,
      user: { id: u.id, name: u.name, email: u.email, created_at: u.created_at },
    };
  }

  const existing = db.prepare('SELECT id FROM user WHERE lower(email) = ?').get(cleanEmail);
  if (existing) {
    return { ok: false, status: 409, error: 'Email already registered. Please login.' };
  }

  const info = db
    .prepare('INSERT INTO user (name, email, password, created_at) VALUES (?, ?, ?, ?)')
    .run(cleanName, cleanEmail, cleanPassword, createdAt);

  return {
    ok: true,
    status: 201,
    user: {
      id: Number(info.lastInsertRowid),
      name: cleanName,
      email: cleanEmail,
      created_at: createdAt,
    },
  };
}

function loginUser({ email, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '').trim();

  if (!cleanEmail || !cleanPassword) {
    return { ok: false, status: 400, error: 'Email and password are required.' };
  }

  const db = getDb();
  if (!db) {
    const store = getJsonStore();
    const row = store.user.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!row || row.password !== cleanPassword) {
      return { ok: false, status: 401, error: 'Invalid email or password.' };
    }
    return {
      ok: true,
      status: 200,
      user: { id: row.id, name: row.name, email: row.email, created_at: row.created_at },
    };
  }

  const row = db
    .prepare('SELECT id, name, email, password, created_at FROM user WHERE lower(email) = ?')
    .get(cleanEmail);

  if (!row || row.password !== cleanPassword) {
    return { ok: false, status: 401, error: 'Invalid email or password.' };
  }

  return {
    ok: true,
    status: 200,
    user: {
      id: Number(row.id),
      name: row.name,
      email: row.email,
      created_at: row.created_at,
    },
  };
}

function getAllUsers({ loginUserId = null, search = '' } = {}) {
  const db = getDb();
  const q = String(search || '').trim().toLowerCase();

  let users;
  let reqs = [];

  if (!db) {
    const store = getJsonStore();
    users = q
      ? store.user.filter(
          (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
        )
      : [...store.user];
    if (loginUserId) {
      reqs = store.user_request
        .filter((r) => r.sender_id === Number(loginUserId) || r.receiver_id === Number(loginUserId))
        .sort((a, b) => b.id - a.id);
    }
  } else {
    users = q
      ? db
          .prepare(
            `SELECT id, name, email, created_at FROM user
             WHERE lower(name) LIKE ? OR lower(email) LIKE ? ORDER BY id ASC`
          )
          .all(`%${q}%`, `%${q}%`)
      : db.prepare('SELECT id, name, email, created_at FROM user ORDER BY id ASC').all();

    if (loginUserId) {
      reqs = db
        .prepare(
          `SELECT id, sender_id, receiver_id, date_time, request_status
           FROM user_request WHERE sender_id = ? OR receiver_id = ? ORDER BY id DESC`
        )
        .all(loginUserId, loginUserId);
    }
  }

  const requestMap = new Map();
  if (loginUserId) {
    for (const r of reqs) {
      const otherId =
        Number(r.sender_id) === Number(loginUserId)
          ? Number(r.receiver_id)
          : Number(r.sender_id);
      if (!requestMap.has(otherId)) {
        requestMap.set(otherId, {
          request_id: Number(r.id),
          sender_id: Number(r.sender_id),
          receiver_id: Number(r.receiver_id),
          date_time: r.date_time,
          request_status: r.request_status,
          direction: Number(r.sender_id) === Number(loginUserId) ? 'sent' : 'received',
        });
      }
    }
  }

  return users.map((u) => ({
    id: Number(u.id),
    name: u.name,
    email: u.email,
    created_at: u.created_at,
    request: requestMap.get(Number(u.id)) || null,
  }));
}

function getAllRequests() {
  const db = getDb();
  if (!db) {
    const store = getJsonStore();
    return [...store.user_request].sort((a, b) => b.id - a.id);
  }
  const rows = db
    .prepare(
      `SELECT id, sender_id, receiver_id, date_time, request_status
       FROM user_request ORDER BY id DESC`
    )
    .all();
  return rows.map((r) => ({
    id: Number(r.id),
    sender_id: Number(r.sender_id),
    receiver_id: Number(r.receiver_id),
    date_time: r.date_time,
    request_status: r.request_status,
  }));
}

function sendRequest({
  senderId,
  receiverId,
  senderName,
  senderEmail,
  receiverName,
  receiverEmail,
}) {
  const sId = Number(senderId);
  const rId = Number(receiverId);

  if (!sId || !rId) {
    return { ok: false, status: 400, error: 'Both login_user_id (sender_id) and receiver_id are required.' };
  }
  if (sId === rId) {
    return { ok: false, status: 400, error: 'Cannot send request to yourself.' };
  }

  const db = getDb();
  const dateTime = formatNow();

  if (!db) {
    const store = getJsonStore();
    let sender = store.user.find((u) => u.id === sId);
    if (!sender) {
      sender = {
        id: sId,
        name: String(senderName || `User #${sId}`).trim(),
        email: String(senderEmail || `user${sId}@bgnu.edu.pk`).trim().toLowerCase(),
        password: '123456',
        created_at: dateTime,
      };
      store.user.push(sender);
      if (store.nextUserId <= sId) store.nextUserId = sId + 1;
    }
    let receiver = store.user.find((u) => u.id === rId);
    if (!receiver) {
      receiver = {
        id: rId,
        name: String(receiverName || `User #${rId}`).trim(),
        email: String(receiverEmail || `user${rId}@bgnu.edu.pk`).trim().toLowerCase(),
        password: '123456',
        created_at: dateTime,
      };
      store.user.push(receiver);
      if (store.nextUserId <= rId) store.nextUserId = rId + 1;
    }
    const existing = store.user_request.find(
      (r) => (r.sender_id === sId && r.receiver_id === rId) || (r.sender_id === rId && r.receiver_id === sId)
    );
    if (existing) {
      return {
        ok: true,
        status: 200,
        message: 'Request already exists.',
        request: { ...existing, login_user_id: sId, sender_name: sender.name, receiver_name: receiver.name },
      };
    }
    const reqObj = {
      id: store.nextRequestId++,
      sender_id: sId,
      receiver_id: rId,
      date_time: dateTime,
      request_status: 'pending',
    };
    store.user_request.push(reqObj);
    saveJsonStore();
    return {
      ok: true,
      status: 201,
      message: `Friend request sent to ${receiver.name}!`,
      request: { ...reqObj, login_user_id: sId, sender_name: sender.name, receiver_name: receiver.name },
    };
  }

  let sender = db.prepare('SELECT id, name FROM user WHERE id = ?').get(sId);
  if (!sender) {
    const fallbackName = String(senderName || `User #${sId}`).trim();
    const fallbackEmail = String(senderEmail || `user${sId}@bgnu.edu.pk`).trim().toLowerCase();
    db.prepare(
      'INSERT OR IGNORE INTO user (id, name, email, password, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(sId, fallbackName, fallbackEmail, '123456', dateTime);
    sender = db.prepare('SELECT id, name FROM user WHERE id = ?').get(sId) || {
      id: sId,
      name: fallbackName,
    };
  }

  let receiver = db.prepare('SELECT id, name FROM user WHERE id = ?').get(rId);
  if (!receiver) {
    const fallbackName = String(receiverName || `User #${rId}`).trim();
    const fallbackEmail = String(receiverEmail || `user${rId}@bgnu.edu.pk`).trim().toLowerCase();
    db.prepare(
      'INSERT OR IGNORE INTO user (id, name, email, password, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(rId, fallbackName, fallbackEmail, '123456', dateTime);
    receiver = db.prepare('SELECT id, name FROM user WHERE id = ?').get(rId) || {
      id: rId,
      name: fallbackName,
    };
  }

  const existing = db
    .prepare(
      `SELECT id, sender_id, receiver_id, date_time, request_status FROM user_request
       WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
       ORDER BY id DESC LIMIT 1`
    )
    .get(sId, rId, rId, sId);

  if (existing) {
    return {
      ok: true,
      status: 200,
      message: 'Request already exists.',
      request: {
        id: Number(existing.id),
        login_user_id: sId,
        sender_id: Number(existing.sender_id),
        receiver_id: Number(existing.receiver_id),
        sender_name: sender.name,
        receiver_name: receiver.name,
        date_time: existing.date_time,
        request_status: existing.request_status,
      },
    };
  }

  const info = db
    .prepare(
      `INSERT INTO user_request (sender_id, receiver_id, date_time, request_status)
       VALUES (?, ?, ?, 'pending')`
    )
    .run(sId, rId, dateTime);

  return {
    ok: true,
    status: 201,
    message: `Friend request sent to ${receiver.name}!`,
    request: {
      id: Number(info.lastInsertRowid),
      login_user_id: sId,
      sender_id: sId,
      receiver_id: rId,
      sender_name: sender.name,
      receiver_name: receiver.name,
      date_time: dateTime,
      request_status: 'pending',
    },
  };
}

function deleteRequest({ requestId, senderId, receiverId }) {
  const db = getDb();
  if (!db) {
    const store = getJsonStore();
    const before = store.user_request.length;
    if (requestId) {
      store.user_request = store.user_request.filter((r) => r.id !== Number(requestId));
    } else if (senderId && receiverId) {
      const s = Number(senderId);
      const r = Number(receiverId);
      store.user_request = store.user_request.filter(
        (x) => !((x.sender_id === s && x.receiver_id === r) || (x.sender_id === r && x.receiver_id === s))
      );
    } else {
      return { ok: false, status: 400, error: 'Provide request_id or sender_id + receiver_id.' };
    }
    const deleted = before - store.user_request.length;
    if (deleted === 0) return { ok: false, status: 404, error: 'Request not found.' };
    saveJsonStore();
    return { ok: true, status: 200, deleted, message: 'Friend request deleted successfully.' };
  }

  let result;
  if (requestId) {
    result = db.prepare('DELETE FROM user_request WHERE id = ?').run(Number(requestId));
  } else if (senderId && receiverId) {
    result = db
      .prepare(
        `DELETE FROM user_request
         WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)`
      )
      .run(Number(senderId), Number(receiverId), Number(receiverId), Number(senderId));
  } else {
    return { ok: false, status: 400, error: 'Provide request_id or sender_id + receiver_id.' };
  }

  if (result.changes === 0) {
    return { ok: false, status: 404, error: 'Request not found.' };
  }

  return { ok: true, status: 200, deleted: result.changes, message: 'Friend request deleted successfully.' };
}

module.exports = {
  handleCors,
  wantsHtml,
  sendJson,
  sendHtml,
  escapeHtml,
  renderPageLayout,
  parseJsonBody,
  registerUser,
  loginUser,
  getAllUsers,
  getAllRequests,
  sendRequest,
  deleteRequest,
};
