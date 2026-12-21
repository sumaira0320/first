const {
  deleteRequest,
  getAllRequests,
  parseJsonBody,
  handleCors,
  wantsHtml,
  sendJson,
  sendHtml,
  escapeHtml,
  renderPageLayout,
} = require('./_db');

// API 5: Delete Request — https://www.sumairaghazal.com/api/delete_request
module.exports = async (req, res) => {
  if (handleCors(req, res)) return;

  const host = req.headers.host || 'www.sumairaghazal.com';
  const urlObj = new URL(req.url || '/', `https://${host}`);

  if (req.method === 'GET') {
    if (wantsHtml(req, urlObj)) {
      const requests = getAllRequests();
      const rowsHtml = requests.length
        ? requests
            .map(
              (r) => `
          <tr>
            <td><span class="badge badge-id">#${r.id}</span></td>
            <td>#${r.sender_id}</td>
            <td>#${r.receiver_id}</td>
            <td>${escapeHtml(r.date_time)}</td>
            <td><span class="badge badge-pending">${escapeHtml(r.request_status)}</span></td>
          </tr>`
            )
            .join('')
        : '<tr><td colspan="5" style="text-align:center;color:#64748b;">No active requests in user_request table.</td></tr>';

      const html = renderPageLayout({
        title: 'Delete Request API',
        subtitle: 'POST / DELETE https://www.sumairaghazal.com/api/delete_request',
        activePath: '/api/delete_request',
        jsonLink: '/api/delete_request?format=json',
        bodyHtml: `
          <div class="card">
            <h2>Delete Friend Request</h2>
            <div class="form-grid">
              <div><label>sender_id (login_user_id)</label><input id="sender_id" type="number" value="1" /></div>
              <div><label>receiver_id</label><input id="receiver_id" type="number" value="2" /></div>
            </div>
            <button class="danger" onclick="doDelete()">Delete Request</button>
            <div id="msg" class="msg"></div>
          </div>
          <div class="card">
            <h2>Current user_request Table</h2>
            <div class="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>sender_id</th><th>receiver_id</th><th>date_time</th><th>request_status</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          </div>
          <script>
            async function doDelete() {
              const msg = document.getElementById('msg');
              const res = await fetch('/api/delete_request?format=json', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({
                  sender_id: Number(document.getElementById('sender_id').value),
                  receiver_id: Number(document.getElementById('receiver_id').value)
                })
              });
              const data = await res.json();
              if (res.ok) {
                msg.className = 'msg ok';
                msg.textContent = data.message || 'Deleted!';
              } else {
                msg.className = 'msg err';
                msg.textContent = data.message || 'Delete failed';
              }
            }
          </script>
        `,
      });
      return sendHtml(res, 200, html);
    }

    return sendJson(res, 200, {
      status: 'live',
      api: 'delete_request',
      method: 'POST or DELETE',
      required_fields: ['request_id OR (sender_id + receiver_id)'],
    });
  }

  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return sendJson(res, 405, {
      status: 'error',
      message: 'Use POST or DELETE method for delete_request.',
    });
  }

  const body = await parseJsonBody(req);

  const requestId = body.request_id ?? urlObj.searchParams.get('request_id');
  const senderId =
    body.sender_id ?? body.login_user_id ?? urlObj.searchParams.get('sender_id');
  const receiverId = body.receiver_id ?? urlObj.searchParams.get('receiver_id');

  const result = deleteRequest({ requestId, senderId, receiverId });

  if (!result.ok) {
    return sendJson(res, result.status, { status: 'error', message: result.error });
  }

  return sendJson(res, 200, {
    status: 'success',
    message: result.message,
    deleted: result.deleted,
  });
};
