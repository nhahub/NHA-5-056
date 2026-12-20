'use strict';
// Server-Sent Events for one assistant answer. Events the widget reads:
//   meta { conversationId, messageId } · activity { tool } · delta { text } · card { card } · done { messageId } · error { code, message }
// A comment line every 10 s keeps proxies (Next rewrites, load balancers) from closing a quiet stream.

const PING_MS = 10000;

function openStream(res) {
  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();

  let closed = false;
  const write = (chunk) => {
    if (closed || res.writableEnded || res.destroyed) return;
    res.write(chunk);
  };
  const ping = setInterval(() => write(': ping\n\n'), PING_MS);
  ping.unref?.();
  res.on('close', () => {
    closed = true;
    clearInterval(ping);
  });
  write(': open\n\n');

  return {
    send(event, data) {
      write(`event: ${event}\ndata: ${JSON.stringify(data ?? {})}\n\n`);
    },
    end() {
      clearInterval(ping);
      if (!res.writableEnded) res.end();
      closed = true;
    },
    get closed() {
      return closed;
    },
  };
}

module.exports = { openStream };
