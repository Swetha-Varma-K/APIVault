import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const connectionHandlers = {};
  const connection = {
    host: 'mongodb.example.test',
    on: vi.fn((event, handler) => {
      connectionHandlers[event] = handler;
    }),
  };
  const mongoose = {
    connection,
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  const app = {
    listen: vi.fn(),
  };

  return { app, connectionHandlers, mongoose };
});

vi.mock('mongoose', () => ({ default: mocks.mongoose }));
vi.mock('../app.js', () => ({ default: mocks.app }));

import connectDB from '../config/db.js';
import { registerShutdownHandlers, startServer } from '../server.js';

describe('APIVault server lifecycle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.MONGO_URI;
  });

  it('logs MongoDB connected, disconnected, and error states', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env.MONGO_URI = 'mongodb://localhost/test';
    const connectionResult = { connection: { host: 'mongodb.example.test' } };
    mocks.mongoose.connect.mockResolvedValue(connectionResult);

    expect(await connectDB()).toBe(connectionResult);
    mocks.connectionHandlers.connected();
    mocks.connectionHandlers.disconnected();
    mocks.connectionHandlers.error(new Error('connection lost'));

    expect(logSpy).toHaveBeenCalledWith('MongoDB connected: mongodb.example.test');
    expect(logSpy).toHaveBeenCalledWith('MongoDB disconnected');
    expect(errorSpy).toHaveBeenCalledWith('MongoDB connection error:', 'connection lost');
  });

  it('connects before listening and preserves startup failure handling', async () => {
    const events = [];
    const processRef = {
      on: vi.fn(),
      exit: vi.fn(),
    };
    const httpServer = { close: vi.fn() };
    process.env.MONGO_URI = 'mongodb://localhost/test';
    mocks.mongoose.connect.mockImplementation(async () => {
      events.push('connect');
      return { connection: { host: 'mongodb.example.test' } };
    });
    mocks.app.listen.mockImplementation((_port, callback) => {
      events.push('listen');
      callback();
      return httpServer;
    });
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await startServer({ processRef });

    expect(events).toEqual(['connect', 'listen']);
    expect(processRef.on).toHaveBeenCalledWith('SIGINT', expect.any(Function));
    expect(processRef.on).toHaveBeenCalledWith('SIGTERM', expect.any(Function));

    mocks.mongoose.connect.mockRejectedValueOnce(new Error('database unavailable'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await startServer({ processRef });

    expect(errorSpy).toHaveBeenCalledWith('Failed to start APIVault server:', 'database unavailable');
    expect(processRef.exit).toHaveBeenCalledWith(1);
    expect(mocks.app.listen).toHaveBeenCalledTimes(1);
  });

  it('does not listen when MongoDB configuration is missing', async () => {
    const processRef = {
      on: vi.fn(),
      exit: vi.fn(),
    };
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await startServer({ processRef });

    expect(mocks.mongoose.connect).not.toHaveBeenCalled();
    expect(mocks.app.listen).not.toHaveBeenCalled();
    expect(processRef.exit).toHaveBeenCalledWith(1);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to start APIVault server:',
      'MONGO_URI environment variable is not configured.'
    );
  });

  it('closes HTTP before MongoDB and ignores duplicate termination signals', async () => {
    const events = [];
    const handlers = {};
    const processRef = {
      on: vi.fn((signal, handler) => {
        handlers[signal] = handler;
      }),
      exitCode: undefined,
    };
    let finishClose;
    const httpServer = {
      close: vi.fn((callback) => {
        events.push('close');
        finishClose = callback;
      }),
    };
    const disconnect = vi.fn(async () => {
      events.push('disconnect');
    });

    registerShutdownHandlers(httpServer, { processRef, disconnect });
    vi.spyOn(console, 'log').mockImplementation(() => {});
    handlers.SIGINT();
    handlers.SIGTERM();

    expect(httpServer.close).toHaveBeenCalledTimes(1);
    expect(disconnect).not.toHaveBeenCalled();
    finishClose();
    await vi.waitFor(() => expect(disconnect).toHaveBeenCalledTimes(1));
    expect(events).toEqual(['close', 'disconnect']);
    expect(processRef.exitCode).toBe(0);
  });

  it('disconnects once and sets failure exit code when HTTP close fails', async () => {
    const handlers = {};
    const processRef = {
      on: vi.fn((signal, handler) => {
        handlers[signal] = handler;
      }),
      exitCode: undefined,
    };
    const closeError = new Error('HTTP close failed');
    let finishClose;
    const httpServer = {
      close: vi.fn((callback) => {
        finishClose = callback;
      }),
    };
    const disconnect = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});

    registerShutdownHandlers(httpServer, { processRef, disconnect });
    handlers.SIGINT();
    handlers.SIGTERM();
    finishClose(closeError);
    await vi.waitFor(() => expect(disconnect).toHaveBeenCalledOnce());

    expect(httpServer.close).toHaveBeenCalledOnce();
    expect(processRef.exitCode).toBe(1);
  });

  it('sets failure exit code when MongoDB disconnect fails and ignores duplicate signals', async () => {
    const handlers = {};
    const processRef = {
      on: vi.fn((signal, handler) => {
        handlers[signal] = handler;
      }),
      exitCode: undefined,
    };
    const httpServer = {
      close: vi.fn((callback) => callback()),
    };
    const disconnect = vi.fn().mockRejectedValue(new Error('MongoDB disconnect failed'));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    registerShutdownHandlers(httpServer, { processRef, disconnect });
    handlers.SIGINT();
    handlers.SIGTERM();
    await vi.waitFor(() => expect(disconnect).toHaveBeenCalledOnce());

    expect(httpServer.close).toHaveBeenCalledOnce();
    expect(processRef.exitCode).toBe(1);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to disconnect MongoDB:',
      'MongoDB disconnect failed'
    );
  });
});
