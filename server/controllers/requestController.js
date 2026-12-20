import ApiRequest from '../models/ApiRequest.js';
import Collection from '../models/Collection.js';
import {
  ValidationError,
  assertValidObjectId,
  normalizeMethod,
  validateHttpUrl,
  validateKeyValuePairs,
  validateJsonBody,
} from '../utils/validators.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getRequests = async (req, res, next) => {
  try {
    const { collectionId, method, search } = req.query;
    const filter = {};

    if (collectionId) {
      assertValidObjectId(collectionId, 'collection');
      filter.collectionId = collectionId;
    }

    if (typeof method === 'string' && method.trim() && method.toUpperCase() !== 'ALL') {
      filter.method = normalizeMethod(method);
    }

    if (typeof search === 'string' && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: regex }, { url: regex }];
    }

    const requests = await ApiRequest.find(filter)
      .populate('collectionId', 'name')
      .sort({ updatedAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: requests,
    });
  } catch (err) {
    next(err);
  }
};

export const getRequestById = async (req, res, next) => {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'request');

    const apiRequest = await ApiRequest.findById(id)
      .populate('collectionId', 'name')
      .lean();

    if (!apiRequest) {
      return res.status(404).json({
        success: false,
        message: 'Saved request not found',
      });
    }

    if (apiRequest.collectionId?._id) {
      await Collection.findByIdAndUpdate(apiRequest.collectionId._id, {
        lastAccessedAt: new Date(),
      });
    }

    res.status(200).json({
      success: true,
      data: apiRequest,
    });
  } catch (err) {
    next(err);
  }
};

export const createRequest = async (req, res, next) => {
  try {
    const { collectionId, name, method, url, headers, queryParams, body } = req.body || {};

    if (!collectionId) {
      throw new ValidationError('Collection ID is required');
    }
    assertValidObjectId(collectionId, 'collection');

    const collectionExists = await Collection.exists({ _id: collectionId });
    if (!collectionExists) {
      return res.status(404).json({
        success: false,
        message: 'Referenced collection not found',
      });
    }

    if (typeof name !== 'string' || !name.trim()) {
      throw new ValidationError('Request name is required');
    }

    const normalizedMethod = normalizeMethod(method);
    const parsedUrl = validateHttpUrl(url);
    const validHeaders = validateKeyValuePairs(headers, 'headers');
    const validQueryParams = validateKeyValuePairs(queryParams, 'queryParams');
    const validatedBody = validateJsonBody(body, normalizedMethod);

    const created = await ApiRequest.create({
      collectionId,
      name: name.trim(),
      method: normalizedMethod,
      url: parsedUrl.toString(),
      headers: validHeaders,
      queryParams: validQueryParams,
      body: validatedBody,
    });

    try {
      await Collection.findByIdAndUpdate(collectionId, {
        lastAccessedAt: new Date(),
      });
    } catch (err) {
      console.error('Failed to update collection access timestamp:', err.message);
    }

    res.status(201).json({
      success: true,
      data: created,
    });
  } catch (err) {
    next(err);
  }
};

export const updateRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'request');

    const existing = await ApiRequest.findById(id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Saved request not found',
      });
    }

    const { collectionId, name, method, url, headers, queryParams, body } = req.body || {};

    if (collectionId !== undefined) {
      assertValidObjectId(collectionId, 'collection');
      const collectionExists = await Collection.exists({ _id: collectionId });
      if (!collectionExists) {
        return res.status(404).json({
          success: false,
          message: 'Referenced collection not found',
        });
      }
      existing.collectionId = collectionId;
    }

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        throw new ValidationError('Request name cannot be empty');
      }
      existing.name = name.trim();
    }

    const effectiveMethod = method !== undefined ? normalizeMethod(method) : existing.method;
    existing.method = effectiveMethod;

    if (url !== undefined) {
      const parsedUrl = validateHttpUrl(url);
      existing.url = parsedUrl.toString();
    }

    if (headers !== undefined) {
      existing.headers = validateKeyValuePairs(headers, 'headers');
    }

    if (queryParams !== undefined) {
      existing.queryParams = validateKeyValuePairs(queryParams, 'queryParams');
    }

    const effectiveBody = body !== undefined ? body : existing.body;
    existing.body = validateJsonBody(effectiveBody, effectiveMethod);

    const updated = await existing.save();

    try {
      await Collection.findByIdAndUpdate(updated.collectionId, {
        lastAccessedAt: new Date(),
      });
    } catch (err) {
      console.error('Failed to update collection access timestamp:', err.message);
    }

    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
};

export const deleteRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'request');

    const deleted = await ApiRequest.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Saved request not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Saved request deleted successfully',
    });
  } catch (err) {
    next(err);
  }
};
