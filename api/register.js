const {
  registerUser,
  getAllUsers,
  parseJsonBody,
  handleCors,
  wantsHtml,
  sendJson,
  sendHtml,
  escapeHtml,
  renderPageLayout,
} = require('./_db');

// API 1: Register — https://www.sumairaghazal.com/api/register
module.exports = async (req, res) => {
  if (handleCors(req, res)) return;

  const host = req.headers.host || 'www.sumairaghazal.com';
  const urlObj = new URL(req.url || '/', `https://${host}`);

  if (req.method === 'GET') {
    if (wantsHtml(req, urlObj)) {
      const users = getAllUsers().slice(-10).reverse();
      const rowsHtml = users
        .map(
          (u) => `
        <tr>
          <td><span class="badge badge-id">#${u.id}</span></td>
          <td><strong>${escapeHtml(u.name)}</strong></td>
          <td>${escapeHtml(u.email)}</td>
          <td>${escapeHtml(u.created_at)}</td>
        </tr>`
        )
        .join('');

      const html = renderPageLayout({
        title: 'Register User API',
        subtitle: 'POST https://www.sumairaghazal.com/api/register — Table: user (id, name, email)',
        activePath: '/api/register',
        jsonLink: '/api/register?format=json',
        bodyHtml: `
          <div class="card">
            <h2>Register New User</h2>
            <div class="form-grid">
              <div><label>Full Name</label><input id="name" placeholder="e.g. Ali Raza" /></div>
              <div><label>Email</label><input id="email" type="email" placeholder="e.g. ali@bgnu.edu.pk" /></div>
              <div><label>Password</label><input id="password" type="password" placeholder="e.g. 123456" /></div>
            </div>
            <button onclick="doRegister()">Register User</button>
            <div id="msg" class="msg"></div>
          </div>
          <div class="card">
            <h2>Latest Users in Table (user)</h2>
            <div class="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Created At</th></tr></thead>
                <tbody id="tbody">${rowsHtml}</tbody>
              </table>
            </div>
          </div>
          <script>
            async function doRegister() {
              const msg = document.getElementById('msg');
              const res = await fetch('/api/register?format=json', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({
                  name: document.getElementById('name').value,
                  email: document.getElementById('email').value,
                  password: document.getElementById('password').value
                })
              });
              const data = await res.json();
              if (res.ok) {
                msg.className = 'msg ok';
                msg.textContent = 'Registered! User ID #' + data.user.id + ' — ' + data.user.name + ' (' + data.user.email + ')';
                const tr = document.createElement('tr');
                tr.innerHTML = '<td><span class="badge badge-id">#' + data.user.id + '</span></td><td><strong>' + data.user.name + '</strong></td><td>' + data.user.email + '</td><td>' + data.user.created_at + '</td>';
                document.getElementById('tbody').prepend(tr);
              } else {
                msg.className = 'msg err';
                msg.textContent = data.message || 'Registration failed';
              }
            }
          </script>
        `,
      });
      return sendHtml(res, 200, html);
    }

    return sendJson(res, 200, {
      status: 'live',
      api: 'register',
      method: 'POST',
      required_fields: ['name', 'email', 'password'],
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { status: 'error', message: 'Use POST method for register.' });
  }

  const body = await parseJsonBody(req);
  const result = registerUser(body);

  if (!result.ok) {
    return sendJson(res, result.status, { status: 'error', message: result.error });
  }

  return sendJson(res, 201, {
    status: 'success',
    message: 'User registered successfully!',
    user: result.user,
  });
};
