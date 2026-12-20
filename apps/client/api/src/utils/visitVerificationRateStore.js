"use strict";

const crypto = require("node:crypto");
let connection;

const configured = () => Boolean(process.env.INTERNAL_REPLAY_REDIS_URL);

async function waitUntilReady(client) {
  if (client.status === "wait") await client.connect();
  else if (client.status !== "ready") {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error("Redis connection timed out."));
      }, 2500);
      const cleanup = () => {
        clearTimeout(timeout);
        client.removeListener("ready", onReady);
        client.removeListener("end", onEnd);
      };
      const onReady = () => {
        cleanup();
        resolve();
      };
      const onEnd = () => {
        cleanup();
        reject(new Error("Redis connection ended."));
      };
      client.once("ready", onReady);
      client.once("end", onEnd);
    });
  }
  if (client.status !== "ready") throw new Error("Redis is not ready.");
}

function redis() {
  if (!configured()) throw Object.assign(new Error("Visit verification rate limiting is not configured."), { statusCode: 503, code: "RATE_LIMIT_UNAVAILABLE" });
  if (!connection) {
    const Redis = require("ioredis");
    connection = new Redis(process.env.INTERNAL_REPLAY_REDIS_URL, {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      connectTimeout: 2000,
      commandTimeout: 2000,
      autoResendUnfulfilledCommands: false
    });
    connection.on("error", () => {});
  }
  return connection;
}

function identity(value) {
  return crypto.createHash("sha256").update(String(value || "unknown")).digest("hex");
}

async function consume({ operation, bookingId, actorId, ip, limit, windowSeconds }) {
  const client = redis();
  const keys = [
    `tabibi:visit-verification:rate:v1:${operation}:booking:${identity(bookingId)}:${identity(actorId)}`,
    `tabibi:visit-verification:rate:v1:${operation}:ip:${identity(ip)}`
  ];
  const script = "local a=redis.call('INCR',KEYS[1]); if a==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; local b=redis.call('INCR',KEYS[2]); if b==1 then redis.call('EXPIRE',KEYS[2],ARGV[1]) end; return {a,b}";
  let counts;
  try {
    await waitUntilReady(client);
    counts = await client.eval(script, keys.length, ...keys, String(windowSeconds));
  } catch {
    throw Object.assign(new Error("Visit verification rate limiting is temporarily unavailable."), { statusCode: 503, code: "RATE_LIMIT_UNAVAILABLE" });
  }
  if (!Array.isArray(counts) || counts.length !== 2 || counts.some(value => !Number.isSafeInteger(Number(value)))) {
    throw Object.assign(new Error("Visit verification rate limit response is invalid."), { statusCode: 503, code: "RATE_LIMIT_UNAVAILABLE" });
  }
  if (counts.some(value => Number(value) > limit)) {
    throw Object.assign(new Error("Too many verification requests. Please wait before trying again."), { statusCode: 429, code: "VISIT_VERIFICATION_RATE_LIMITED", retryAfter: windowSeconds });
  }
}

module.exports = { configured, consume };
