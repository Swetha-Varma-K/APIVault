import { afterEach, describe, expect, it, vi } from 'vitest';
import dns from 'node:dns';
import http from 'node:http';
import { executeExternalRequest } from '../services/apiExecutionService.js';

describe('API execution socket-level SSRF protection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects a private socket lookup after public preflight resolution', async () => {
    let receivedRequests = 0;
    const fixtureServer = http.createServer((_req, res) => {
      receivedRequests += 1;
      res.end('unexpected request');
    });
    await new Promise((resolve) => fixtureServer.listen(0, '127.0.0.1', resolve));
    const { port } = fixtureServer.address();
    const lookupResults = [];
    const lookupSpy = vi.spyOn(dns, 'lookup').mockImplementation((hostname, options, callback) => {
      const callbackFn = typeof options === 'function' ? options : callback;
      const lookupOptions = typeof options === 'function' ? {} : options;
      const address = lookupResults.length === 0 ? '93.184.216.34' : '127.0.0.1';
      lookupResults.push({ hostname, address });
      if (lookupOptions.all) {
        callbackFn(null, [{ address, family: 4 }]);
      } else {
        callbackFn(null, address, 4);
      }
    });

    try {
      await expect(
        executeExternalRequest({
          method: 'GET',
          url: `http://ssrf-check.example.test:${port}/`,
        })
      ).rejects.toMatchObject({ isExecutionFailure: true });

      expect(lookupSpy).toHaveBeenCalledTimes(2);
      expect(lookupResults.map(({ address }) => address)).toEqual([
        '93.184.216.34',
        '127.0.0.1',
      ]);
      expect(receivedRequests).toBe(0);
    } finally {
      lookupSpy.mockRestore();
      await new Promise((resolve, reject) => {
        fixtureServer.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });
});
