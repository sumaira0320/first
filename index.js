const registerApi = require('./register');
const loginApi = require('./login');
const allUsersApi = require('./all_users');
const sendRequestApi = require('./send_request');
const deleteRequestApi = require('./delete_request');
const { sendJson } = require('./_db');

module.exports = async (req, res) => {
  const host = req.headers.host || 'www.sumairaghazal.com';
  const urlObj = new URL(req.url || '/', `https://${host}`);
  const apiName = urlObj.searchParams.get('__api');

  if (apiName === 'register') return registerApi(req, res);
  if (apiName === 'login') return loginApi(req, res);
  if (apiName === 'all_users') return allUsersApi(req, res);
  if (apiName === 'send_request') return sendRequestApi(req, res);
  if (apiName === 'delete_request') return deleteRequestApi(req, res);

  return sendJson(res, 200, {
    status: 'live',
    message: '5 APIs are live on sumairaghazal.com',
    apis: [
      '/api/register',
      '/api/login',
      '/api/all_users',
      '/api/send_request',
      '/api/delete_request',
    ],
  });
};
