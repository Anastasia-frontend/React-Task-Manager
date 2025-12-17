const { CustomAPIError } = require('../errors/custom-error.cjs');
const errorHandler = (err, req, res, next) => {
  if (err instanceof CustomAPIError) {
    return res.status(err.statusCode).json({ message: err.message })
  }
  return res.status(500).json({ message: err.message || 'Something went wrong...', stack: err.stack })
};

module.exports = errorHandler;

