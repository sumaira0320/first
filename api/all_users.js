const {
  getAllUsers,
  handleCors,
  wantsHtml,
  sendJson,
  sendHtml,
  escapeHtml,
  renderPageLayout,
} = require('./_db');

// API 3: All Users (100+ users) — https://www.sumairaghazal.com/api/all_users
module.exports = async (req, res) => {
  if (handleCors(req, res)) return;

  const host = req.headers.host || 'www.sumairaghazal.com';
  const urlObj = new URL(req.url || '/', `https://${host}`);
  const loginUserId = urlObj.searchParams.get('login_user_id');
  const search = urlObj.searchParams.get('search') || '';

  const users = getAllUsers({
    loginUserId: loginUserId ? Number(loginUserId) : null,
    search,
  });

  if (wantsHtml(req, urlObj)) {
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
      title: `All Users Table (${users.length} Users)`,
      subtitle: 'Database Table: user (id, name, email) — Live on sumairaghazal.com',
      activePath: '/api/all_users',
      jsonLink: '/api/all_users?format=json',
      bodyHtml: `
        <div class="card">
          <h2>All Users (${users.length} Records)</h2>
          <div class="search-bar">
            <input id="q" type="text" placeholder="Search by name or email..." oninput="filterRows()" />
          </div>
          <div class="table-wrap">
            <table id="usersTable">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Created At</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
        <script>
          function filterRows() {
            const q = document.getElementById('q').value.toLowerCase();
            const rows = document.querySelectorAll('#usersTable tbody tr');
            rows.forEach(r => {
              r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none';
            });
          }
        </script>
      `,
    });
    return sendHtml(res, 200, html);
  }

  return sendJson(res, 200, {
    status: 'success',
    total_users: users.length,
    data: users,
  });
};
