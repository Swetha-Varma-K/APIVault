import Collection from '../models/Collection.js';
import ApiRequest from '../models/ApiRequest.js';
import {
  ValidationError,
  assertValidObjectId,
  normalizeMethod,
} from '../utils/validators.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getCollections = async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = {};

    if (typeof search === 'string' && search.trim()) {
      filter.name = { $regex: escapeRegex(search.trim()), $options: 'i' };
    }

    const collections = await Collection.find(filter)
      .sort({ updatedAt: -1 })
      .lean();

    const collectionIds = collections.map((c) => c._id);
    const counts = await ApiRequest.aggregate([
      { $match: { collectionId: { $in: collectionIds } } },
      { $group: { _id: '$collectionId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(counts.map((item) => [String(item._id), item.count]));
    const enriched = collections.map((col) => ({
      ...col,
      requestCount: countMap.get(String(col._id)) || 0,
    }));

    res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (err) {
    next(err);
  }
};

export const getCollectionById = async (req, res, next) => {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'collection');

    const collection = await Collection.findByIdAndUpdate(
      id,
      { lastAccessedAt: new Date() },
      { new: true }
    ).lean();

    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection not found',
      });
    }

    const { search, method } = req.query;
    const requestFilter = { collectionId: id };

    if (typeof method === 'string' && method.trim() && method.toUpperCase() !== 'ALL') {
      requestFilter.method = normalizeMethod(method);
    }

    if (typeof search === 'string' && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      requestFilter.$or = [{ name: regex }, { url: regex }];
    }

    const requests = await ApiRequest.find(requestFilter)
      .sort({ updatedAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: {
        ...collection,
        requestCount: requests.length,
        requests,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const createCollection = async (req, res, next) => {
  try {
    const { name, description } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      throw new ValidationError('Collection name is required');
    }

    if (description !== undefined && typeof description !== 'string') {
      throw new ValidationError('Collection description must be a string');
    }

    const collection = await Collection.create({
      name: name.trim(),
      description: description ? description.trim() : '',
      lastAccessedAt: new Date(),
    });

    res.status(201).json({
      success: true,
      data: {
        ...collection.toObject(),
        requestCount: 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const updateCollection = async (req, res, next) => {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'collection');

    const { name, description } = req.body || {};
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        throw new ValidationError('Collection name cannot be empty');
      }
      updates.name = name.trim();
    }

    if (description !== undefined) {
      if (typeof description !== 'string') {
        throw new ValidationError('Collection description must be a string');
      }
      updates.description = description.trim();
    }

    if (Object.keys(updates).length === 0) {
      throw new ValidationError('Provide at least one field (name or description) to update');
    }

    updates.lastAccessedAt = new Date();

    const updated = await Collection.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Collection not found',
      });
    }

    const requestCount = await ApiRequest.countDocuments({ collectionId: id });

    res.status(200).json({
      success: true,
      data: {
        ...updated,
        requestCount,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const deleteCollection = async (req, res, next) => {
  try {
    const { id } = req.params;
    assertValidObjectId(id, 'collection');

    const existing = await Collection.findById(id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Collection not found',
      });
    }

    const deleteRequestsResult = await ApiRequest.deleteMany({ collectionId: id });
    await Collection.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: 'Collection and its associated requests deleted successfully',
      deletedRequestsCount: deleteRequestsResult.deletedCount || 0,
    });
  } catch (err) {
    next(err);
  }
};
