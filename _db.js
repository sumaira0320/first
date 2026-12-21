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

function sendJson(res, statusCode, payload) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload, null, 2));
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

// Fallback JSON store (only if Node < 22.5)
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

// SQLite DB with exact 2 tables: user & user_request
function getDb() {
  if (!DatabaseSync) return null;
  if (dbInstance) return dbInstance;

  const db = new DatabaseSync(getDbPath());
  db.exec('PRAGMA foreign_keys = ON;');

  // Table 1: user (id, name, email, password)
  db.exec(`
    CREATE TABLE IF NOT EXISTS user (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  // Table 2: user_request (id, sender_id, receiver_id, date_time, request_status)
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

  // Auto-seed 120 users (100+ users requirement)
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

function sendRequest({ senderId, receiverId }) {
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
    const sender = store.user.find((u) => u.id === sId);
    const receiver = store.user.find((u) => u.id === rId);
    if (!sender || !receiver) {
      return { ok: false, status: 404, error: 'Sender or receiver user not found.' };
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

  const sender = db.prepare('SELECT id, name FROM user WHERE id = ?').get(sId);
  const receiver = db.prepare('SELECT id, name FROM user WHERE id = ?').get(rId);
  if (!sender || !receiver) {
    return { ok: false, status: 404, error: 'Sender or receiver user not found.' };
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
  sendJson,
  parseJsonBody,
  registerUser,
  loginUser,
  getAllUsers,
  sendRequest,
  deleteRequest,
};
