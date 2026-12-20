import Collection from '../models/Collection.js';
import ApiRequest from '../models/ApiRequest.js';
import RequestHistory from '../models/RequestHistory.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalCollections,
      totalSavedRequests,
      totalExecutedRequests,
      recentActivity,
      recentCollections,
    ] = await Promise.all([
      Collection.countDocuments(),
      ApiRequest.countDocuments(),
      RequestHistory.countDocuments(),
      RequestHistory.find().sort({ timestamp: -1 }).limit(8).lean(),
      Collection.find().sort({ lastAccessedAt: -1, updatedAt: -1 }).limit(5).lean(),
    ]);

    const recentIds = recentCollections.map((c) => c._id);
    const counts = await ApiRequest.aggregate([
      { $match: { collectionId: { $in: recentIds } } },
      { $group: { _id: '$collectionId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((item) => [String(item._id), item.count]));

    const enrichedRecentCollections = recentCollections.map((col) => ({
      ...col,
      requestCount: countMap.get(String(col._id)) || 0,
    }));

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalCollections,
          totalSavedRequests,
          totalExecutedRequests,
        },
        recentActivity,
        recentCollections: enrichedRecentCollections,
      },
    });
  } catch (err) {
    next(err);
  }
};
