// async functions ke errors ko pakadta hai
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const notFound = (req, res) => res.status(404).json({ error: 'Ye route nahi mila' });

// Andar ki galti user ko mat dikhao, sirf log karo
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Galat data format' });
  res.status(500).json({ error: 'Server mein kuch gadbad hui, thodi der baad try karo' });
};

module.exports = { asyncHandler, notFound, errorHandler };
