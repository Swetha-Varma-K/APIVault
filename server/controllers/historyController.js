import RequestHistory from '../models/RequestHistory.js';
import { ValidationError, normalizeMethod } from '../utils/validators.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getHistory = async (req, res, next) => {
  try {
    const { method, status, search, limit } = req.query;
    const filter = {};

    if (typeof method === 'string' && method.trim() && method.toUpperCase() !== 'ALL') {
      filter.method = normalizeMethod(method);
    }

    if (typeof status === 'string' && status.trim() && status.toUpperCase() !== 'ALL') {
      const s = status.trim().toLowerCase();
      if (s === '2xx') filter.statusCode = { $gte: 200, $lt: 300 };
      else if (s === '3xx') filter.statusCode = { $gte: 300, $lt: 400 };
      else if (s === '4xx') filter.statusCode = { $gte: 400, $lt: 500 };
      else if (s === '5xx') filter.statusCode = { $gte: 500, $lt: 600 };
      else if (s === 'error' || s === 'failed') filter.statusCode = null;
      else if (/^\d{3}$/.test(s)) filter.statusCode = Number(s);
      else throw new ValidationError('Unsupported history status filter');
    } else if (status !== undefined && typeof status !== 'string') {
      throw new ValidationError('History status filter must be a string');
    }

    if (typeof search === 'string' && search.trim()) {
      filter.url = { $regex: escapeRegex(search.trim()), $options: 'i' };
    }

    let parsedLimit = 50;
    if (limit !== undefined) {
      if (typeof limit !== 'string') {
        throw new ValidationError('History limit must be a string');
      }
      if (limit.trim() !== '') {
        if (!/^-?\d+$/.test(limit.trim())) {
          throw new ValidationError('History limit must be a complete integer');
        }
        const requestedLimit = Number(limit);
        if (!Number.isSafeInteger(requestedLimit)) {
          throw new ValidationError('History limit must be a safe integer');
        }
        parsedLimit = Math.min(Math.max(requestedLimit, 1), 200);
      }
    }

    const [history, total] = await Promise.all([
      RequestHistory.find(filter)
        .sort({ timestamp: -1 })
        .limit(parsedLimit)
        .lean(),
      RequestHistory.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: history,
      total,
    });
  } catch (err) {
    next(err);
  }
};

export const clearHistory = async (req, res, next) => {
  try {
    const result = await RequestHistory.deleteMany({});
    res.status(200).json({
      success: true,
      message: 'Request history cleared successfully',
      deletedCount: result.deletedCount || 0,
    });
  } catch (err) {
    next(err);
  }
};
