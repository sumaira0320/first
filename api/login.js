const { loginUser, parseJsonBody, sendJson, handleCors } = require('./_db');

// API 2: Login — POST https://www.sumairaghazal.com/api/login
module.exports = async (req, res) => {
  if (handleCors(req, res)) return;

  if (req.method === 'GET') {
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
