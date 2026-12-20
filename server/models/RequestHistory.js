import mongoose from 'mongoose';
import { SUPPORTED_METHODS } from './ApiRequest.js';

const sanitizedPairSchema = new mongoose.Schema(
  {
    key: { type: String, trim: true, default: '' },
    value: { type: String, default: '' },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const requestHistorySchema = new mongoose.Schema(
  {
    method: {
      type: String,
      required: [true, 'HTTP method is required'],
      uppercase: true,
      enum: SUPPORTED_METHODS,
    },
    url: {
      type: String,
      required: [true, 'URL is required'],
      trim: true,
      maxlength: [2048, 'URL cannot exceed 2048 characters'],
    },
    statusCode: {
      type: Number,
      default: null,
    },
    statusMessage: {
      type: String,
      default: '',
    },
    responseTime: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    success: {
      type: Boolean,
      default: false,
    },
    errorMessage: {
      type: String,
      default: '',
    },
    queryParams: {
      type: [sanitizedPairSchema],
      default: [],
    },
    headers: {
      type: [sanitizedPairSchema],
      default: [],
    },
    body: {
      type: String,
      default: '',
      maxlength: [65536, 'Stored history body cannot exceed 64 KB'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    versionKey: false,
  }
);

requestHistorySchema.index({ timestamp: -1 });
requestHistorySchema.index({ method: 1, timestamp: -1 });
requestHistorySchema.index({ statusCode: 1, timestamp: -1 });

const RequestHistory = mongoose.model('RequestHistory', requestHistorySchema);

export default RequestHistory;
