import mongoose from 'mongoose';

const SUPPORTED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const keyValuePairSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      trim: true,
      default: '',
      maxlength: [256, 'Key cannot exceed 256 characters'],
    },
    value: {
      type: String,
      default: '',
      maxlength: [4096, 'Value cannot exceed 4096 characters'],
    },
    enabled: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const apiRequestSchema = new mongoose.Schema(
  {
    collectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Collection',
      required: [true, 'Collection ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Request name is required'],
      trim: true,
      minlength: [1, 'Request name cannot be empty'],
      maxlength: [120, 'Request name cannot exceed 120 characters'],
    },
    method: {
      type: String,
      required: [true, 'HTTP method is required'],
      uppercase: true,
      enum: {
        values: SUPPORTED_METHODS,
        message: 'Unsupported HTTP method. Allowed methods: GET, POST, PUT, PATCH, DELETE',
      },
    },
    url: {
      type: String,
      required: [true, 'Request URL is required'],
      trim: true,
      maxlength: [2048, 'Request URL cannot exceed 2048 characters'],
    },
    headers: {
      type: [keyValuePairSchema],
      default: [],
    },
    queryParams: {
      type: [keyValuePairSchema],
      default: [],
    },
    body: {
      type: String,
      default: '',
      maxlength: [1048576, 'Request body cannot exceed 1 MB'],
    },
  },
  {
    timestamps: true,
  }
);

apiRequestSchema.index({ collectionId: 1, updatedAt: -1 });
apiRequestSchema.index({ method: 1 });
apiRequestSchema.index({ name: 1 });

const ApiRequest = mongoose.model('ApiRequest', apiRequestSchema);

export { SUPPORTED_METHODS };
export default ApiRequest;
