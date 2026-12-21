const { deleteRequest, parseJsonBody, sendJson, handleCors } = require('./_db');

// API 5: Delete Request — POST/DELETE https://www.sumairaghazal.com/api/delete_request
module.exports = async (req, res) => {
  if (handleCors(req, res)) return;

  if (req.method === 'GET') {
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

  const host = req.headers.host || 'www.sumairaghazal.com';
  const urlObj = new URL(req.url || '/', `https://${host}`);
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
