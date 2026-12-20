/**
 * Incremental Server-Sent-Events parser (WHATWG rules): \n, \r\n and \r line endings, multi-line data, comments and
 * chunks split anywhere. onMessage receives { event, data } for every complete event.
 */
export function createSseParser(onMessage) {
  let buffer = '';
  let event = 'message';
  let data = [];

  const dispatch = () => {
    if (data.length) onMessage({ event, data: data.join('\n') });
    event = 'message';
    data = [];
  };

  const processLine = (line) => {
    if (line === '') return dispatch();
    if (line.startsWith(':')) return undefined;
    const i = line.indexOf(':');
    const field = i === -1 ? line : line.slice(0, i);
    let value = i === -1 ? '' : line.slice(i + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') event = value || 'message';
    else if (field === 'data') data.push(value);
    return undefined;
  };

  return {
    push(chunk) {
      buffer += chunk;
      let start = 0;
      for (let i = 0; i < buffer.length; i += 1) {
        const ch = buffer[i];
        if (ch !== '\n' && ch !== '\r') continue;
        if (ch === '\r' && i === buffer.length - 1) break; // maybe half of a \r\n: wait for more
        processLine(buffer.slice(start, i));
        if (ch === '\r' && buffer[i + 1] === '\n') i += 1;
        start = i + 1;
      }
      buffer = buffer.slice(start);
    },
    end() {
      if (buffer.endsWith('\r')) buffer = buffer.slice(0, -1);
      if (buffer) processLine(buffer);
      buffer = '';
      dispatch();
    },
  };
}

/** The JSON payload of an event, or null. */
export function payloadOf(message) {
  try {
    return JSON.parse(message.data);
  } catch {
    return null;
  }
}
