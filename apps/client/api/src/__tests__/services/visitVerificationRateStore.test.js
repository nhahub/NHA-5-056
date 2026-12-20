const EventEmitter = require("node:events");

describe("visit verification Redis rate store", () => {
  const originalUrl = process.env.INTERNAL_REPLAY_REDIS_URL;

  afterEach(() => {
    jest.dontMock("ioredis");
    jest.resetModules();
    if (originalUrl === undefined) delete process.env.INTERNAL_REPLAY_REDIS_URL;
    else process.env.INTERNAL_REPLAY_REDIS_URL = originalUrl;
  });

  test("waits for Redis readiness before issuing the first rate-limit command", async () => {
    const instances = [];
    class FakeRedis extends EventEmitter {
      constructor(url, options) {
        super();
        this.url = url;
        this.options = options;
        this.status = "wait";
        this.connect = jest.fn(async () => { this.status = "ready"; });
        this.eval = jest.fn().mockResolvedValue([1, 1]);
        instances.push(this);
      }
    }

    process.env.INTERNAL_REPLAY_REDIS_URL = "redis://127.0.0.1:6384";
    jest.resetModules();
    jest.doMock("ioredis", () => FakeRedis);
    const rateStore = require("../../utils/visitVerificationRateStore");

    await rateStore.consume({
      operation: "issue-start",
      bookingId: "booking-fixture",
      actorId: "patient-fixture",
      ip: "127.0.0.9",
      limit: 5,
      windowSeconds: 60
    });

    expect(instances).toHaveLength(1);
    expect(instances[0].options.lazyConnect).toBe(true);
    expect(instances[0].connect).toHaveBeenCalledTimes(1);
    expect(instances[0].eval).toHaveBeenCalledTimes(1);
  });
});
