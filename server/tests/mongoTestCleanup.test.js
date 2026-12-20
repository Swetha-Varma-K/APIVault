import { describe, expect, it, vi } from 'vitest';
import { cleanupMongoTestServer } from './helpers/mongoTestCleanup.js';

describe('MongoDB test cleanup', () => {
  it('disconnects before stopping the in-memory server', async () => {
    const events = [];
    const disconnect = vi.fn(async () => events.push('disconnect'));
    const stop = vi.fn(async () => events.push('stop'));

    await cleanupMongoTestServer({ disconnect, stop });

    expect(events).toEqual(['disconnect', 'stop']);
  });

  it('attempts to stop the server and reports disconnect failure', async () => {
    const disconnectError = new Error('disconnect failed');
    const disconnect = vi.fn().mockRejectedValue(disconnectError);
    const stop = vi.fn().mockResolvedValue(undefined);

    await expect(cleanupMongoTestServer({ disconnect, stop })).rejects.toBe(disconnectError);

    expect(stop).toHaveBeenCalledOnce();
  });

  it('reports both cleanup failures without skipping either operation', async () => {
    const disconnectError = new Error('disconnect failed');
    const stopError = new Error('stop failed');
    const disconnect = vi.fn().mockRejectedValue(disconnectError);
    const stop = vi.fn().mockRejectedValue(stopError);

    await expect(cleanupMongoTestServer({ disconnect, stop })).rejects.toMatchObject({
      message: 'MongoDB test cleanup failed',
      errors: [disconnectError, stopError],
    });
    expect(disconnect).toHaveBeenCalledOnce();
    expect(stop).toHaveBeenCalledOnce();
  });
});
