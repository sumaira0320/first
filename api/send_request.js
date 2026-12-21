const {
  sendRequest,
  getAllRequests,
  parseJsonBody,
  handleCors,
  wantsHtml,
  sendJson,
  sendHtml,
  escapeHtml,
  renderPageLayout,
} = require('./_db');

// API 4: Send Request — https://www.sumairaghazal.com/api/send_request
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
        : '<tr><td colspan="5" style="text-align:center;color:#64748b;">No requests sent yet. Use the form above to send a request!</td></tr>';

      const html = renderPageLayout({
        title: 'Send Request API',
        subtitle: 'Table: user_request (id, sender_id, receiver_id, date_time, request_status)',
        activePath: '/api/send_request',
        jsonLink: '/api/send_request?format=json',
        bodyHtml: `
          <div class="card">
            <h2>Send Friend Request</h2>
            <div class="form-grid">
              <div><label>login_user_id (sender_id)</label><input id="sender_id" type="number" value="1" /></div>
              <div><label>receiver_id</label><input id="receiver_id" type="number" value="2" /></div>
            </div>
            <button onclick="doSend()">Send Request</button>
            <div id="msg" class="msg"></div>
          </div>
          <div class="card">
            <h2>user_request Table</h2>
            <div class="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>sender_id (login_user_id)</th><th>receiver_id</th><th>date_time</th><th>request_status</th></tr></thead>
                <tbody id="tbody">${rowsHtml}</tbody>
              </table>
            </div>
          </div>
          <script>
            async function doSend() {
              const msg = document.getElementById('msg');
              const res = await fetch('/api/send_request?format=json', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({
                  login_user_id: Number(document.getElementById('sender_id').value),
                  receiver_id: Number(document.getElementById('receiver_id').value)
                })
              });
              const data = await res.json();
              if (res.ok && data.data) {
                const r = data.data;
                msg.className = 'msg ok';
                msg.textContent = data.message + ' (login_user_id: #' + r.sender_id + ', receiver_id: #' + r.receiver_id + ')';
                const tbody = document.getElementById('tbody');
                if (tbody.textContent.includes('No requests sent yet')) tbody.innerHTML = '';
                const tr = document.createElement('tr');
                tr.innerHTML = '<td><span class="badge badge-id">#' + r.id + '</span></td><td>#' + r.sender_id + '</td><td>#' + r.receiver_id + '</td><td>' + r.date_time + '</td><td><span class="badge badge-pending">' + r.request_status + '</span></td>';
                tbody.prepend(tr);
              } else {
                msg.className = 'msg err';
                msg.textContent = data.message || 'Failed to send request';
              }
            }
          </script>
        `,
      });
      return sendHtml(res, 200, html);
    }

    return sendJson(res, 200, {
      status: 'live',
      api: 'send_request',
      method: 'POST',
      required_fields: ['login_user_id (sender_id)', 'receiver_id'],
      table_columns: ['id', 'sender_id', 'receiver_id', 'date_time', 'request_status'],
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { status: 'error', message: 'Use POST method for send_request.' });
  }

  const body = await parseJsonBody(req);
  const senderId = body.sender_id ?? body.login_user_id;
  const receiverId = body.receiver_id;

  const result = sendRequest({
    senderId,
    receiverId,
    senderName: body.sender_name,
    senderEmail: body.sender_email,
    receiverName: body.receiver_name,
    receiverEmail: body.receiver_email,
  });

  if (!result.ok) {
    return sendJson(res, result.status, { status: 'error', message: result.error });
  }

  return sendJson(res, result.status, {
    status: 'success',
    message: result.message,
    data: result.request,
  });
};
