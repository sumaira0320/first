const { getAllUsers, sendJson, handleCors } = require('./_db');

// API 3: All Users (100+ users) — GET https://www.sumairaghazal.com/api/all_users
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

  return sendJson(res, 200, {
    status: 'success',
    total_users: users.length,
    data: users,
  });
};
