'use strict';
// Isolated release-test preload: permit only listeners created by this process.
const net = require('node:net');
const dns = require('node:dns');
const dgram = require('node:dgram');
const cp = require('node:child_process');
const Module = require('node:module');
const {syncBuiltinESMExports} = Module;
const owned = new Map();
let blocked = 0;
const loopback = host => ['127.0.0.1', '::1', 'localhost', '[::1]'].includes(String(host || 'localhost').toLowerCase());
function deny() {
  blocked++;
  throw Object.assign(new Error('Verification blocked an unexpected external connection.'), {code: 'VERIFICATION_NETWORK_BLOCKED'});
}
const emit = net.Server.prototype.emit;
net.Server.prototype.emit = function (event, ...args) {
  if (event === 'listening') {
    const address = this.address();
    if (address && typeof address === 'object' && loopback(address.address)) owned.set(this, address.port);
  } else if (event === 'close') owned.delete(this);
  return emit.call(this, event, ...args);
};
function permitted(host, port) {
  return loopback(host) && [...owned.values()].includes(Number(port));
}
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const normalized = Array.isArray(args[0]) ? args[0] : args;
  let options;
  if (normalized[0] && typeof normalized[0] === 'object') options = normalized[0];
  else options = {port: normalized[0], host: typeof normalized[1] === 'string' ? normalized[1] : 'localhost'};
  if (options.path || !permitted(options.host || options.hostname, options.port)) return deny();
  if (typeof options.lookup === 'function') {
    const original = options.lookup;
    options.lookup = function (host, opts, cb) {
      const callback = typeof opts === 'function' ? opts : cb;
      const checked = (error, address, family) => {
        const all = Array.isArray(address) ? address.map(item => item.address) : [address];
        if (!error && all.some(item => !loopback(item))) {
          let failure; try { deny(); } catch (e) { failure = e; }
          return callback(failure);
        }
        return callback(error, address, family);
      };
      return typeof opts === 'function' ? original.call(this, host, checked) : original.call(this, host, opts, checked);
    };
  }
  return connect.apply(this, args);
};
const lookup = dns.lookup;
dns.lookup = function (host, ...args) {
  if (!loopback(host)) return deny();
  return lookup.call(this, host, ...args);
};
const lookupPromise = dns.promises.lookup;
dns.promises.lookup = async function (host, ...args) {
  if (!loopback(host)) return deny();
  return lookupPromise.call(this, host, ...args);
};
for (const method of ['resolve', 'resolve4', 'resolve6', 'resolveAny', 'resolveCaa', 'resolveCname', 'resolveMx', 'resolveNaptr', 'resolveNs', 'resolvePtr', 'resolveSoa', 'resolveSrv', 'resolveTxt', 'reverse']) {
  if (dns[method]) dns[method] = deny;
  if (dns.promises[method]) dns.promises[method] = async () => deny();
  if (dns.Resolver.prototype[method]) dns.Resolver.prototype[method] = deny;
  if (dns.promises.Resolver.prototype[method]) dns.promises.Resolver.prototype[method] = async () => deny();
}
dns.lookupService = deny;
dns.promises.lookupService = async () => deny();
dgram.Socket.prototype.send = deny;
if (global.fetch) {
  const fetch = global.fetch;
  global.fetch = async function (input, options) {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    const port = url.port || (url.protocol === 'https:' ? 443 : 80);
    if (!['http:', 'https:'].includes(url.protocol) || !permitted(url.hostname, port)) return deny();
    return fetch(input, options);
  };
}
const spawnSync = cp.spawnSync;
cp.spawnSync = function (command, args, options) {
  if (command !== process.execPath) return deny();
  return spawnSync.call(this, command, ['--require', __filename, ...(args || [])], options);
};
// Unit-test children may set fixture values, but must not reload private app .env settings.
const load = Module._load;
const dotenvFacades = new WeakMap();
Module._load = function (request, parent, isMain) {
  if (/(?:^|[\\/])dotenv[\\/]config(?:\.js)?$/.test(request)) return {};
  const value = load.call(this, request, parent, isMain);
  if (!/(?:^|[\\/])dotenv(?:[\\/]|$)/.test(request) || !value || typeof value !== 'object') return value;
  if (!dotenvFacades.has(value)) dotenvFacades.set(value, {...value, config: () => ({parsed: {}}), configDotenv: () => ({parsed: {}})});
  return dotenvFacades.get(value);
};
if (typeof process.loadEnvFile === 'function') process.loadEnvFile = () => {};
syncBuiltinESMExports();
process.on('exit', () => {
  if (blocked) {
    process.stderr.write('VERIFY GUARD: ' + blocked + ' unexpected connection attempts were blocked.\n');
    process.exitCode = 1;
  }
});
