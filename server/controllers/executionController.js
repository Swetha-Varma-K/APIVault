import RequestHistory from '../models/RequestHistory.js';
import Collection from '../models/Collection.js';
import { executeExternalRequest } from '../services/apiExecutionService.js';
import {
  isValidObjectId,
  normalizeMethod,
  validateHttpUrl,
  validateKeyValuePairs,
  validateJsonBody,
  sanitizeUrlForHistory,
  sanitizeHeadersForHistory,
  sanitizeParamsForHistory,
  sanitizeJsonBodyForHistory,
} from '../utils/validators.js';

export const executeRequest = async (req, res, next) => {
  try {
    const { method, url, headers, queryParams, body, collectionId } = req.body || {};

    const normalizedMethod = normalizeMethod(method);
    validateHttpUrl(url);
    const validHeaders = validateKeyValuePairs(headers, 'headers');
    const validQueryParams = validateKeyValuePairs(queryParams, 'queryParams');
    const validatedBody = validateJsonBody(body, normalizedMethod);

    const sanitizedParams = sanitizeParamsForHistory(validQueryParams);
    const sanitizedHeaders = sanitizeHeadersForHistory(validHeaders);
    const historyBody =
      normalizedMethod !== 'GET' && normalizedMethod !== 'DELETE'
        ? sanitizeJsonBodyForHistory(validatedBody)
        : '';

    if (collectionId && isValidObjectId(collectionId)) {
      await Collection.findByIdAndUpdate(collectionId, {
        lastAccessedAt: new Date(),
      }).catch(() => {});
    }

    try {
      const result = await executeExternalRequest({
        method: normalizedMethod,
        url,
        headers: validHeaders,
        queryParams: validQueryParams,
        body: validatedBody,
      });

      await RequestHistory.create({
        method: normalizedMethod,
        url: sanitizeUrlForHistory(result.finalUrl),
        statusCode: result.statusCode,
        statusMessage: result.statusMessage,
        responseTime: result.responseTime,
        success: result.statusCode >= 200 && result.statusCode < 400,
        queryParams: sanitizedParams,
        headers: sanitizedHeaders,
        body: historyBody,
        timestamp: new Date(),
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (execErr) {
      if (!execErr.isExecutionFailure) {
        throw execErr;
      }

      await RequestHistory.create({
        method: normalizedMethod,
        url: sanitizeUrlForHistory(execErr.finalUrl || url),
        statusCode: null,
        statusMessage: execErr.errorCode || 'REQUEST_FAILED',
        responseTime: execErr.responseTime || 0,
        success: false,
        errorMessage: execErr.message,
        queryParams: sanitizedParams,
        headers: sanitizedHeaders,
        body: historyBody,
        timestamp: new Date(),
      });

      const httpStatus = execErr.errorCode === 'TIMEOUT' ? 504 : 502;
      return res.status(httpStatus).json({
        success: false,
        message: execErr.message,
        errorCode: execErr.errorCode,
        responseTime: execErr.responseTime || 0,
      });
    }
  } catch (err) {
    next(err);
  }
};
