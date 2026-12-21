const { registerUser, parseJsonBody, sendJson, handleCors } = require('./_db');

// API 1: Register — POST https://www.sumairaghazal.com/api/register
module.exports = async (req, res) => {
  if (handleCors(req, res)) return;

  if (req.method === 'GET') {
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
