const { sendRequest, parseJsonBody, sendJson, handleCors } = require('./_db');

// API 4: Send Request — POST https://www.sumairaghazal.com/api/send_request
module.exports = async (req, res) => {
  if (handleCors(req, res)) return;

  if (req.method === 'GET') {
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

  const result = sendRequest({ senderId, receiverId });

  if (!result.ok) {
    return sendJson(res, result.status, { status: 'error', message: result.error });
  }

  return sendJson(res, result.status, {
    status: 'success',
    message: result.message,
    data: result.request,
  });
};
