import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

if (process.env.WELMES_TEST_MODE === '1') {
  const localHosts = new Set(['localhost', '127.0.0.1', '::1']);

  function assertLoopback(hostname) {
    if (!localHosts.has(String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase())) {
      throw new Error('TEST_NETWORK_BLOCKED');
    }
  }

  function requestHost(args, protocol) {
    const first = args[0];
    if (first instanceof URL) return first.hostname;
    if (typeof first === 'string') {
      if (/^https?:\/\//i.test(first)) return new URL(first).hostname;
      const options = args[1];
      if (options && typeof options === 'object') return options.hostname || options.host || 'localhost';
      return null;
    }
    if (first && typeof first === 'object') {
      if (first.socketPath || first.path) return null;
      return first.hostname || first.host || 'localhost';
    }
    return protocol === 'https:' ? 'localhost' : 'localhost';
  }

  const originalFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (input, init) => {
    const rawUrl = input instanceof Request ? input.url : String(input);
    assertLoopback(new URL(rawUrl).hostname);
    return originalFetch(input, init);
  };

  for (const [client, protocol] of [[http, 'http:'], [https, 'https:']]) {
    const originalRequest = client.request.bind(client);
    client.request = (...args) => {
      const hostname = requestHost(args, protocol);
      if (hostname) assertLoopback(hostname);
      return originalRequest(...args);
    };
    const originalGet = client.get.bind(client);
    client.get = (...args) => {
      const hostname = requestHost(args, protocol);
      if (hostname) assertLoopback(hostname);
      return originalGet(...args);
    };
  }

  const originalConnect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function guardedConnect(...args) {
    const options = args[0];
    if (typeof options === 'number') assertLoopback(args[1] || 'localhost');
    else if (options && typeof options === 'object') {
      if (!options.path) assertLoopback(options.host || options.hostname || 'localhost');
    }
    return originalConnect.apply(this, args);
  };
}
