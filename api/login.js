const {
  loginUser,
  parseJsonBody,
  handleCors,
  wantsHtml,
  sendJson,
  sendHtml,
  renderPageLayout,
} = require('./_db');

// API 2: Login — https://www.sumairaghazal.com/api/login
module.exports = async (req, res) => {
  if (handleCors(req, res)) return;

  const host = req.headers.host || 'www.sumairaghazal.com';
  const urlObj = new URL(req.url || '/', `https://${host}`);

  if (req.method === 'GET') {
    if (wantsHtml(req, urlObj)) {
      const html = renderPageLayout({
        title: 'Login API',
        subtitle: 'POST https://www.sumairaghazal.com/api/login — Verify email & password from user table',
        activePath: '/api/login',
        jsonLink: '/api/login?format=json',
        bodyHtml: `
          <div class="card">
            <h2>User Login Test</h2>
            <div class="form-grid">
              <div><label>Email</label><input id="email" type="email" value="sumaira@bgnu.edu.pk" /></div>
              <div><label>Password</label><input id="password" type="password" value="123456" /></div>
            </div>
            <button onclick="doLogin()">Login</button>
            <div id="msg" class="msg"></div>
          </div>
          <div class="card" id="resultCard" style="display:none;">
            <h2>Logged-in User Record</h2>
            <div class="table-wrap">
              <table>
                <thead><tr><th>login_user_id</th><th>Name</th><th>Email</th><th>Created At</th></tr></thead>
                <tbody id="tbody"></tbody>
              </table>
            </div>
          </div>
          <script>
            async function doLogin() {
              const msg = document.getElementById('msg');
              const res = await fetch('/api/login?format=json', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({
                  email: document.getElementById('email').value,
                  password: document.getElementById('password').value
                })
              });
              const data = await res.json();
              if (res.ok && data.user) {
                msg.className = 'msg ok';
                msg.textContent = 'Login Successful! login_user_id = #' + data.user.id;
                document.getElementById('resultCard').style.display = 'block';
                document.getElementById('tbody').innerHTML =
                  '<tr><td><span class="badge badge-id">#' + data.user.id + '</span></td><td><strong>' +
                  data.user.name + '</strong></td><td>' + data.user.email + '</td><td>' + data.user.created_at + '</td></tr>';
              } else {
                msg.className = 'msg err';
                msg.textContent = data.message || 'Login failed';
              }
            }
          </script>
        `,
      });
      return sendHtml(res, 200, html);
    }

    return sendJson(res, 200, {
      status: 'live',
      api: 'login',
      method: 'POST',
      required_fields: ['email', 'password'],
      demo_account: { email: 'sumaira@bgnu.edu.pk', password: '123456' },
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { status: 'error', message: 'Use POST method for login.' });
  }

  const body = await parseJsonBody(req);
  const result = loginUser(body);

  if (!result.ok) {
    return sendJson(res, result.status, { status: 'error', message: result.error });
  }

  return sendJson(res, 200, {
    status: 'success',
    message: 'Login successful!',
    user: result.user,
  });
};
