import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import dns from 'node:dns';
import axios from 'axios';
import app from '../app.js';
import Collection from '../models/Collection.js';
import ApiRequest from '../models/ApiRequest.js';
import RequestHistory from '../models/RequestHistory.js';
import { sanitizeJsonBodyForHistory } from '../utils/validators.js';
import { cleanupMongoTestServer } from './helpers/mongoTestCleanup.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
}, 120_000);

afterAll(async () => {
  await cleanupMongoTestServer({
    disconnect: () => mongoose.disconnect(),
    stop: () => (mongoServer ? mongoServer.stop() : Promise.resolve()),
  });
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await Promise.all([
    Collection.deleteMany({}),
    ApiRequest.deleteMany({}),
    RequestHistory.deleteMany({}),
  ]);
});

const mockPublicDns = () => {
  const originalLookup = dns.lookup.bind(dns);
  vi.spyOn(dns, 'lookup').mockImplementation((hostname, opts, cb) => {
    const callback = typeof opts === 'function' ? opts : cb;
    const options = typeof opts === 'function' ? {} : opts;
    if (hostname === 'api.example.com' || hostname === 'public.example.net') {
      if (options && options.all) {
        const address = hostname === 'api.example.com' ? '93.184.216.34' : '93.184.216.35';
        return callback(null, [{ address, family: 4 }]);
      }
      return callback(null, hostname === 'api.example.com' ? '93.184.216.34' : '93.184.216.35', 4);
    }
    return originalLookup(hostname, opts, cb);
  });
};

describe('APIVault Collections API', () => {
  it('returns 403 with the standard error envelope for a disallowed CORS origin', async () => {
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'https://disallowed.example');

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      success: false,
      message: 'Origin not allowed by CORS',
    });
  });

  it('creates, retrieves, searches, updates, and cascade-deletes collections', async () => {
    const createRes = await request(app)
      .post('/api/collections')
      .send({ name: 'Auth Service', description: 'Authentication endpoints' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.name).toBe('Auth Service');
    const colId = createRes.body.data._id;

    // Create a saved request inside this collection to verify cascade deletion
    const reqCreateRes = await request(app)
      .post('/api/requests')
      .send({
        collectionId: colId,
        name: 'Get Profile',
        method: 'GET',
        url: 'https://api.example.com/profile',
      });
    expect(reqCreateRes.status).toBe(201);

    const listRes = await request(app).get('/api/collections?search=Auth');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].requestCount).toBe(1);

    const updateRes = await request(app)
      .put(`/api/collections/${colId}`)
      .send({ name: 'Auth Service v2', description: 'Updated description' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('Auth Service v2');

    const getOneRes = await request(app).get(`/api/collections/${colId}`);
    expect(getOneRes.status).toBe(200);
    expect(getOneRes.body.data.requests).toHaveLength(1);

    const deleteRes = await request(app).delete(`/api/collections/${colId}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.deletedRequestsCount).toBe(1);

    const remainingRequests = await ApiRequest.find({ collectionId: colId });
    expect(remainingRequests).toHaveLength(0);
  });

  it('reports partial collection deletion when deleting the collection fails after requests are removed', async () => {
    const collection = await Collection.create({ name: 'Partial delete' });
    await ApiRequest.create({
      collectionId: collection.id,
      name: 'Saved request',
      method: 'GET',
      url: 'https://api.example.com/items',
    });
    vi.spyOn(Collection, 'findByIdAndDelete').mockRejectedValue(
      new Error('collection deletion unavailable')
    );
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).delete(`/api/collections/${collection.id}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'An unexpected server error occurred',
    });
    expect(await ApiRequest.countDocuments({ collectionId: collection.id })).toBe(0);
    expect(await Collection.exists({ _id: collection.id })).not.toBeNull();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining(`DELETE /api/collections/${collection.id}: collection deletion unavailable`)
    );
  });

  it('rejects empty collection name and handles missing/invalid collection IDs', async () => {
    const emptyRes = await request(app)
      .post('/api/collections')
      .send({ name: '   ', description: 'Invalid' });
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.success).toBe(false);

    const nonexistentId = new mongoose.Types.ObjectId().toString();
    const missingRes = await request(app).get(`/api/collections/${nonexistentId}`);
    expect(missingRes.status).toBe(404);

    const invalidIdRes = await request(app).get('/api/collections/not-a-valid-id');
    expect(invalidIdRes.status).toBe(400);
  });
});

describe('APIVault Saved Requests API', () => {
  it('saves GET and POST requests, loads, updates, filters, and deletes them', async () => {
    const colRes = await request(app)
      .post('/api/collections')
      .send({ name: 'Users API' });
    const collectionId = colRes.body.data._id;

    const getSaveRes = await request(app)
      .post('/api/requests')
      .send({
        collectionId,
        name: 'List Users',
        method: 'GET',
        url: 'https://api.example.com/users',
        queryParams: [
          { key: 'page', value: '1', enabled: true },
          { key: 'debug', value: 'true', enabled: false },
        ],
        headers: [{ key: 'Accept', value: 'application/json', enabled: true }],
      });
    expect(getSaveRes.status).toBe(201);
    const getReqId = getSaveRes.body.data._id;

    const postSaveRes = await request(app)
      .post('/api/requests')
      .send({
        collectionId,
        name: 'Create User',
        method: 'POST',
        url: 'https://api.example.com/users',
        body: '{"name":"Alice"}',
      });
    expect(postSaveRes.status).toBe(201);

    const filterRes = await request(app).get('/api/requests?method=POST&search=Create');
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data).toHaveLength(1);
    expect(filterRes.body.data[0].name).toBe('Create User');

    const loadRes = await request(app).get(`/api/requests/${getReqId}`);
    expect(loadRes.status).toBe(200);
    expect(loadRes.body.data.queryParams).toHaveLength(2);
    expect(loadRes.body.data.queryParams[1].enabled).toBe(false);

    const updateRes = await request(app)
      .put(`/api/requests/${getReqId}`)
      .send({ name: 'List Active Users', method: 'GET' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.name).toBe('List Active Users');

    const deleteRes = await request(app).delete(`/api/requests/${getReqId}`);
    expect(deleteRes.status).toBe(200);

    const afterDelete = await request(app).get(`/api/requests/${getReqId}`);
    expect(afterDelete.status).toBe(404);
  });

  it('rejects invalid JSON body, unsupported method, and nonexistent collectionId', async () => {
    const colRes = await request(app).post('/api/collections').send({ name: 'Validation' });
    const collectionId = colRes.body.data._id;

    const badJsonRes = await request(app)
      .post('/api/requests')
      .send({
        collectionId,
        name: 'Bad JSON',
        method: 'POST',
        url: 'https://api.example.com/items',
        body: '{invalid json',
      });
    expect(badJsonRes.status).toBe(400);

    const badMethodRes = await request(app)
      .post('/api/requests')
      .send({
        collectionId,
        name: 'Bad Method',
        method: 'TRACE',
        url: 'https://api.example.com/items',
      });
    expect(badMethodRes.status).toBe(400);

    const missingColId = new mongoose.Types.ObjectId().toString();
    const missingColRes = await request(app)
      .post('/api/requests')
      .send({
        collectionId: missingColId,
        name: 'Orphan',
        method: 'GET',
        url: 'https://api.example.com/items',
      });
    expect(missingColRes.status).toBe(404);
  });

  it('keeps a created request successful when its collection timestamp update fails', async () => {
    const collection = await Collection.create({ name: 'Timestamp failure' });
    vi.spyOn(Collection, 'findByIdAndUpdate').mockRejectedValue(new Error('database unavailable'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app)
      .post('/api/requests')
      .send({
        collectionId: collection.id,
        name: 'Create despite timestamp failure',
        method: 'GET',
        url: 'https://api.example.com/items',
      });

    expect(response.status).toBe(201);
    expect(await ApiRequest.countDocuments({ collectionId: collection.id })).toBe(1);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to update collection access timestamp:',
      'database unavailable'
    );
  });

  it('keeps an updated request successful when its collection timestamp update fails', async () => {
    const collection = await Collection.create({ name: 'Timestamp failure' });
    const savedRequest = await ApiRequest.create({
      collectionId: collection.id,
      name: 'Before update',
      method: 'GET',
      url: 'https://api.example.com/items',
    });
    vi.spyOn(Collection, 'findByIdAndUpdate').mockRejectedValue(new Error('database unavailable'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app)
      .put(`/api/requests/${savedRequest.id}`)
      .send({ name: 'Updated successfully' });

    expect(response.status).toBe(200);
    expect(response.body.data.name).toBe('Updated successfully');
    expect((await ApiRequest.findById(savedRequest.id)).name).toBe('Updated successfully');
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to update collection access timestamp:',
      'database unavailable'
    );
  });

  it('rejects incorrectly typed key/value entries instead of coercing them', async () => {
    const colRes = await request(app).post('/api/collections').send({ name: 'Strict Types' });
    const collectionId = colRes.body.data._id;
    const invalidRows = [
      { key: 12, value: 'value' },
      { key: 'key', value: { nested: true } },
      { key: 'key', value: 'value', enabled: 'false' },
    ];

    for (const [index, row] of invalidRows.entries()) {
      const response = await request(app).post('/api/requests').send({
        collectionId,
        name: `Invalid Row ${index}`,
        method: 'GET',
        url: 'https://api.example.com/items',
        headers: [row],
      });
      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    }

    const validRowResponse = await request(app).post('/api/requests').send({
      collectionId,
      name: 'Valid Row',
      method: 'GET',
      url: 'https://api.example.com/items',
      queryParams: [{ key: 'debug', value: 'true', enabled: false }],
    });
    expect(validRowResponse.status).toBe(201);
    expect(validRowResponse.body.data.queryParams[0].enabled).toBe(false);
  });

  it('validates saved bodies for all methods and validates retained bodies after method updates', async () => {
    const colRes = await request(app).post('/api/collections').send({ name: 'Body Validation' });
    const collectionId = colRes.body.data._id;

    for (const method of ['GET', 'DELETE']) {
      const invalidBodyResponse = await request(app).post('/api/requests').send({
        collectionId,
        name: `Invalid ${method}`,
        method,
        url: 'https://api.example.com/items',
        body: '{invalid',
      });
      expect(invalidBodyResponse.status).toBe(400);
    }

    const validGetResponse = await request(app).post('/api/requests').send({
      collectionId,
      name: 'Valid GET Body',
      method: 'GET',
      url: 'https://api.example.com/items',
      body: '{"kept":"for compatibility"}',
    });
    expect(validGetResponse.status).toBe(201);
    expect(validGetResponse.body.data.body).toBe('{"kept":"for compatibility"}');

    const legacyRequest = await ApiRequest.create({
      collectionId,
      name: 'Legacy malformed GET',
      method: 'GET',
      url: 'https://api.example.com/legacy',
      body: '{legacy-invalid',
    });
    const updateResponse = await request(app)
      .put(`/api/requests/${legacyRequest._id}`)
      .send({ method: 'POST' });

    expect(updateResponse.status).toBe(400);
    const unchanged = await ApiRequest.findById(legacyRequest._id).lean();
    expect(unchanged.method).toBe('GET');
    expect(unchanged.body).toBe('{legacy-invalid');
  });
});

describe('APIVault Execution, SSRF Protection, and History', () => {
  it('characterizes history persistence failure after one successful upstream request', async () => {
    mockPublicDns();
    const axiosSpy = vi.spyOn(axios, 'request').mockResolvedValueOnce({
      status: 201,
      statusText: 'Created',
      headers: { 'content-type': 'application/json' },
      data: Buffer.from('{"created":true}'),
    });
    vi.spyOn(RequestHistory, 'create').mockRejectedValueOnce(
      new Error('history database unavailable')
    );
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).post('/api/execute').send({
      method: 'POST',
      url: 'https://api.example.com/items',
      body: '{"name":"created upstream"}',
    });

    expect(axiosSpy).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'An unexpected server error occurred',
    });
    expect(response.text).not.toContain('history database unavailable');
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining(`POST /api/execute: history database unavailable`)
    );
    expect(await RequestHistory.countDocuments()).toBe(0);
  });

  it('returns a generic 500 when clearing history fails without exposing database details', async () => {
    vi.spyOn(RequestHistory, 'deleteMany').mockRejectedValueOnce(
      new Error('history deletion secret')
    );
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).delete('/api/history');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'An unexpected server error occurred',
    });
    expect(response.text).not.toContain('history deletion secret');
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('DELETE /api/history: history deletion secret')
    );
  });

  it('blocks localhost, private IPs, metadata endpoints, and non-HTTP protocols', async () => {
    const blockedUrls = [
      'http://localhost:5000/api/health',
      'http://127.0.0.1:8080/admin',
      'http://169.254.169.254/latest/meta-data',
      'http://10.0.0.1/internal',
      'http://192.168.1.1/',
      'http://[::1]:3000/',
      'ftp://example.com/file.txt',
      'not-a-valid-url',
    ];

    for (const url of blockedUrls) {
      const res = await request(app).post('/api/execute').send({
        method: 'GET',
        url,
      });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    }
  });

  it('blocks unsupported methods and invalid JSON body on /api/execute', async () => {
    const badMethod = await request(app).post('/api/execute').send({
      method: 'CONNECT',
      url: 'https://api.example.com/test',
    });
    expect(badMethod.status).toBe(400);

    const badJson = await request(app).post('/api/execute').send({
      method: 'POST',
      url: 'https://api.example.com/test',
      body: '{"unclosed": true',
    });
    expect(badJson.status).toBe(400);
  });

  it('redacts nested mixed-case body secrets before persisting history and omits oversized bodies', async () => {
    mockPublicDns();
    const axiosSpy = vi.spyOn(axios, 'request');
    const requestBody = {
      Password: 'top-secret',
      profile: {
        authToken: 'nested-token',
        name: 'Bob',
        items: [{ API_KEY: 'nested-key', visible: true }],
      },
    };
    const originalBody = JSON.stringify(requestBody);

    axiosSpy.mockResolvedValueOnce({
      status: 201,
      statusText: 'Created',
      headers: { 'content-type': 'application/json' },
      data: Buffer.from('{"created":true}'),
    });

    const response = await request(app).post('/api/execute').send({
      method: 'POST',
      url: 'https://api.example.com/users',
      body: originalBody,
    });

    expect(response.status).toBe(200);
    expect(axiosSpy.mock.calls[0][0].data).toBe(originalBody);

    let history = await RequestHistory.findOne().lean();
    expect(JSON.parse(history.body)).toEqual({
      Password: '[REDACTED]',
      profile: {
        authToken: '[REDACTED]',
        name: 'Bob',
        items: [{ API_KEY: '[REDACTED]', visible: true }],
      },
    });

    const oversizedBody = JSON.stringify({ message: 'x'.repeat(65536) });
    axiosSpy.mockResolvedValueOnce({
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
      data: Buffer.from('{"ok":true}'),
    });

    const oversizedResponse = await request(app).post('/api/execute').send({
      method: 'POST',
      url: 'https://api.example.com/large',
      body: oversizedBody,
    });

    expect(oversizedResponse.status).toBe(200);
    history = await RequestHistory.findOne({ url: 'https://api.example.com/large' }).lean();
    expect(history.body).toBe('[OMITTED: body exceeds 64 KB]');
    expect(history.body).not.toContain('x'.repeat(100));
  });

  it('omits malformed JSON when sanitizing history bodies', () => {
    expect(sanitizeJsonBodyForHistory('{"password":')).toBe('[OMITTED: invalid JSON]');
  });

  it('redacts request bodies when an execution failure is recorded', async () => {
    mockPublicDns();
    const axiosSpy = vi.spyOn(axios, 'request');
    const executionError = new Error('connection refused');
    executionError.code = 'ECONNREFUSED';
    axiosSpy.mockRejectedValueOnce(executionError);

    const response = await request(app).post('/api/execute').send({
      method: 'POST',
      url: 'https://api.example.com/failure',
      body: '{"profile":{"Password":"hidden","name":"Bob"}}',
    });

    expect(response.status).toBe(502);
    const history = await RequestHistory.findOne().lean();
    expect(JSON.parse(history.body)).toEqual({
      profile: { Password: '[REDACTED]', name: 'Bob' },
    });
  });

  it('preserves headers and request bodies across same-origin 307 redirects', async () => {
    mockPublicDns();
    const axiosSpy = vi.spyOn(axios, 'request');
    const body = '{"name":"Bob"}';

    axiosSpy
      .mockResolvedValueOnce({
        status: 307,
        statusText: 'Temporary Redirect',
        headers: { location: '/next' },
        data: Buffer.alloc(0),
      })
      .mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        data: Buffer.from('{"ok":true}'),
      });

    const response = await request(app).post('/api/execute').send({
      method: 'POST',
      url: 'https://api.example.com/start',
      headers: [
        { key: 'Authorization', value: 'Bearer sensitive-token' },
        { key: 'Cookie', value: 'session=sensitive-session' },
        { key: 'X-Custom', value: 'custom-value' },
        { key: 'Accept', value: 'application/json' },
      ],
      body,
    });

    expect(response.status).toBe(200);
    expect(axiosSpy).toHaveBeenCalledTimes(2);
    expect(axiosSpy.mock.calls[1][0].headers).toEqual(axiosSpy.mock.calls[0][0].headers);
    expect(axiosSpy.mock.calls[1][0].data).toBe(body);
  });

  it('uses only safe headers and no body for cross-origin 307 redirects', async () => {
    mockPublicDns();
    const axiosSpy = vi.spyOn(axios, 'request');

    axiosSpy
      .mockResolvedValueOnce({
        status: 307,
        statusText: 'Temporary Redirect',
        headers: { location: 'https://public.example.net/next' },
        data: Buffer.alloc(0),
      })
      .mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        data: Buffer.from('{"ok":true}'),
      });

    const response = await request(app).post('/api/execute').send({
      method: 'POST',
      url: 'https://api.example.com/start',
      headers: [
        { key: 'Authorization', value: 'Bearer sensitive-token' },
        { key: 'Cookie', value: 'session=sensitive-session' },
        { key: 'X-Api-Key', value: 'sensitive-key' },
        { key: 'X-Custom', value: 'custom-value' },
        { key: 'Accept', value: 'application/json' },
        { key: 'Accept-Language', value: 'en-US' },
        { key: 'User-Agent', value: 'APIVault-test' },
      ],
      body: '{"password":"sensitive-body"}',
    });

    expect(response.status).toBe(200);
    expect(axiosSpy).toHaveBeenCalledTimes(2);
    const redirectedRequest = axiosSpy.mock.calls[1][0];
    expect(redirectedRequest.data).toBeUndefined();
    expect(redirectedRequest.headers).toEqual({
      Accept: 'application/json',
      'Accept-Language': 'en-US',
      'User-Agent': 'APIVault-test',
    });
  });

  it.each([
    [301, 'GET', undefined],
    [302, 'GET', undefined],
    [303, 'GET', undefined],
    [308, 'POST', '{"name":"Bob"}'],
  ])('applies method/body redirect semantics for same-origin HTTP %i', async (status, expectedMethod, expectedBody) => {
    mockPublicDns();
    const axiosSpy = vi.spyOn(axios, 'request');
    axiosSpy
      .mockResolvedValueOnce({
        status,
        statusText: 'Redirect',
        headers: { location: '/next' },
        data: Buffer.alloc(0),
      })
      .mockResolvedValueOnce({
        status: 200,
        statusText: 'OK',
        headers: {},
        data: Buffer.from('ok'),
      });

    const response = await request(app).post('/api/execute').send({
      method: 'POST',
      url: 'https://api.example.com/start',
      body: '{"name":"Bob"}',
    });

    expect(response.status).toBe(200);
    expect(axiosSpy).toHaveBeenCalledTimes(2);
    expect(axiosSpy.mock.calls[1][0].method).toBe(expectedMethod);
    expect(axiosSpy.mock.calls[1][0].data).toBe(expectedBody);
  });

  it('rejects redirect chains longer than the configured maximum', async () => {
    mockPublicDns();
    const axiosSpy = vi.spyOn(axios, 'request');
    for (let index = 0; index < 6; index += 1) {
      axiosSpy.mockResolvedValueOnce({
        status: 307,
        statusText: 'Temporary Redirect',
        headers: { location: `/redirect-${index + 1}` },
        data: Buffer.alloc(0),
      });
    }

    const response = await request(app).post('/api/execute').send({
      method: 'GET',
      url: 'https://api.example.com/start',
    });

    expect(response.status).toBe(502);
    expect(response.body.errorCode).toBe('REQUEST_FAILED');
    expect(axiosSpy).toHaveBeenCalledTimes(6);
  });

  it('maps a mocked Axios response-too-large error without testing transport enforcement', async () => {
    mockPublicDns();
    const oversizedError = new Error('maxContentLength size of 5242880 exceeded');
    oversizedError.code = 'ERR_FR_MAX_CONTENT_LENGTH_EXCEEDED';
    const axiosSpy = vi.spyOn(axios, 'request').mockRejectedValueOnce(oversizedError);

    const response = await request(app).post('/api/execute').send({
      method: 'GET',
      url: 'https://api.example.com/large-response',
    });

    expect(axiosSpy).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(502);
    expect(response.body.errorCode).toBe('RESPONSE_TOO_LARGE');
    const history = await RequestHistory.findOne().lean();
    expect(history.success).toBe(false);
    expect(history.statusMessage).toBe('RESPONSE_TOO_LARGE');
  });

  it('executes GET, POST, PUT, DELETE, 404, 500, and non-JSON responses and sanitizes history', async () => {
    mockPublicDns();

    const axiosSpy = vi.spyOn(axios, 'request');

    // 1. Successful GET with query params & sensitive header
    axiosSpy.mockResolvedValueOnce({
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
      data: Buffer.from(JSON.stringify({ ok: true, users: ['Alice'] })),
    });

    const getExec = await request(app)
      .post('/api/execute')
      .send({
        method: 'GET',
        url: 'https://api.example.com/users',
        queryParams: [
          { key: 'role', value: 'admin', enabled: true },
          { key: 'ignored', value: '1', enabled: false },
        ],
        headers: [
          { key: 'Authorization', value: 'Bearer secret-token-123', enabled: true },
          { key: 'Accept', value: 'application/json', enabled: true },
        ],
      });

    expect(getExec.status).toBe(200);
    expect(getExec.body.data.statusCode).toBe(200);
    expect(getExec.body.data.isJson).toBe(true);
    expect(getExec.body.data.body).toEqual({ ok: true, users: ['Alice'] });
    expect(getExec.body.data.finalUrl).toBe('https://api.example.com/users?role=admin');

    // Verify sensitive Authorization header is NOT stored in RequestHistory
    const historyDocs = await RequestHistory.find().lean();
    expect(historyDocs).toHaveLength(1);
    expect(historyDocs[0].headers.some((h) => h.key.toLowerCase() === 'authorization')).toBe(false);
    expect(historyDocs[0].headers.some((h) => h.key === 'Accept')).toBe(true);

    // 2. POST with JSON body
    axiosSpy.mockResolvedValueOnce({
      status: 201,
      statusText: 'Created',
      headers: { 'content-type': 'application/json' },
      data: Buffer.from(JSON.stringify({ id: 42 })),
    });
    const postExec = await request(app).post('/api/execute').send({
      method: 'POST',
      url: 'https://api.example.com/users',
      body: '{"name":"Bob"}',
    });
    expect(postExec.status).toBe(200);
    expect(postExec.body.data.statusCode).toBe(201);

    // 3. PUT request
    axiosSpy.mockResolvedValueOnce({
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
      data: Buffer.from(JSON.stringify({ updated: true })),
    });
    const putExec = await request(app).put('/api/requests/nonexistent').send({});
    expect(putExec.status).toBe(400); // invalid ID check

    const putExecApi = await request(app).post('/api/execute').send({
      method: 'PUT',
      url: 'https://api.example.com/users/42',
      body: '{"name":"Bobby"}',
    });
    expect(putExecApi.status).toBe(200);
    expect(putExecApi.body.data.statusCode).toBe(200);

    // 4. DELETE request (no body sent by default)
    axiosSpy.mockResolvedValueOnce({
      status: 204,
      statusText: 'No Content',
      headers: {},
      data: Buffer.alloc(0),
    });
    const delExecApi = await request(app).post('/api/execute').send({
      method: 'DELETE',
      url: 'https://api.example.com/users/42',
      body: '{"ignored":"body"}',
    });
    expect(delExecApi.status).toBe(200);
    expect(delExecApi.body.data.statusCode).toBe(204);
    expect(axiosSpy.mock.calls[3][0].data).toBeUndefined();

    // 5. 404 & 500 responses preserve actual status and body
    axiosSpy.mockResolvedValueOnce({
      status: 404,
      statusText: 'Not Found',
      headers: { 'content-type': 'application/json' },
      data: Buffer.from(JSON.stringify({ error: 'User missing' })),
    });
    const res404 = await request(app).post('/api/execute').send({
      method: 'GET',
      url: 'https://api.example.com/missing',
    });
    expect(res404.status).toBe(200);
    expect(res404.body.data.statusCode).toBe(404);
    expect(res404.body.data.body).toEqual({ error: 'User missing' });

    axiosSpy.mockResolvedValueOnce({
      status: 500,
      statusText: 'Internal Server Error',
      headers: { 'content-type': 'text/plain' },
      data: Buffer.from('Upstream service crashed'),
    });
    const res500 = await request(app).post('/api/execute').send({
      method: 'GET',
      url: 'https://api.example.com/boom',
    });
    expect(res500.status).toBe(200);
    expect(res500.body.data.statusCode).toBe(500);
    expect(res500.body.data.isJson).toBe(false);
    expect(res500.body.data.body).toBe('Upstream service crashed');

    // Verify history filtering and clearing
    const histFilter = await request(app).get('/api/history?status=5xx');
    expect(histFilter.status).toBe(200);
    expect(histFilter.body.data).toHaveLength(1);
    expect(histFilter.body.data[0].statusCode).toBe(500);

    const dashRes = await request(app).get('/api/dashboard');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.stats.totalExecutedRequests).toBe(6);

    const clearRes = await request(app).delete('/api/history');
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.deletedCount).toBe(6);
  });

  it('blocks SSRF redirects to localhost and handles timeouts gracefully', async () => {
    mockPublicDns();
    const axiosSpy = vi.spyOn(axios, 'request');

    // Redirect to localhost must be rejected with 400
    axiosSpy.mockResolvedValueOnce({
      status: 302,
      statusText: 'Found',
      headers: { location: 'http://127.0.0.1:5000/api/health' },
      data: Buffer.alloc(0),
    });

    const redirectRes = await request(app).post('/api/execute').send({
      method: 'GET',
      url: 'https://api.example.com/redirect',
    });
    expect(redirectRes.status).toBe(400);
    expect(redirectRes.body.success).toBe(false);
    expect(axiosSpy).toHaveBeenCalledTimes(1);

    // Timeout returns 504 and records failed history entry
    const timeoutErr = new Error('timeout of 10000ms exceeded');
    timeoutErr.code = 'ECONNABORTED';
    axiosSpy.mockRejectedValueOnce(timeoutErr);

    const timeoutRes = await request(app).post('/api/execute').send({
      method: 'GET',
      url: 'https://api.example.com/slow',
    });
    expect(timeoutRes.status).toBe(504);
    expect(timeoutRes.body.errorCode).toBe('TIMEOUT');

    const hist = await request(app).get('/api/history?status=error');
    expect(hist.status).toBe(200);
    expect(hist.body.data).toHaveLength(1);
    expect(hist.body.data[0].success).toBe(false);
  });

  it('rejects invalid history filters and preserves default and capped limits', async () => {
    const records = Array.from({ length: 205 }, (_, index) => ({
      method: 'GET',
      url: `https://api.example.com/history/${index}`,
      statusCode: 200,
      responseTime: 1,
      timestamp: new Date(Date.now() + index),
    }));
    await RequestHistory.insertMany(records);

    for (const invalidQuery of [
      '/api/history?status=unknown',
      '/api/history?limit=10abc',
      '/api/history?status=2xx&status=4xx',
      '/api/history?limit=10&limit=20',
    ]) {
      const invalidResponse = await request(app).get(invalidQuery);
      expect(invalidResponse.status).toBe(400);
      expect(invalidResponse.body.success).toBe(false);
    }

    const defaultResponse = await request(app).get('/api/history');
    const emptyLimitResponse = await request(app).get('/api/history?limit=');
    expect(defaultResponse.status).toBe(200);
    expect(defaultResponse.body.data).toHaveLength(50);
    expect(emptyLimitResponse.status).toBe(200);
    expect(emptyLimitResponse.body.data).toHaveLength(50);

    const cappedResponse = await request(app).get('/api/history?limit=500');
    expect(cappedResponse.status).toBe(200);
    expect(cappedResponse.body.data).toHaveLength(200);
  });
});
