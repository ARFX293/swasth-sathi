const { pool } = require('../config/db');

module.exports = async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, email, is_staff FROM users WHERE id=$1',
      [req.user.id]
    );
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Please log in again.' });
    if (!user.is_staff) {
      return res.status(403).json({ error: 'This account is not allowed to access staff tools.' });
    }

    req.staff = user;
    next();
  } catch (error) {
    next(error);
  }
};
