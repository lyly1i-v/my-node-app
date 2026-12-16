const { EventEmitter } = require('node:events');
class EventBus extends EventEmitter {
  subscriptions = new Map();
  cache = new Map();
  metrics = { emitted: 0, delivered: 0, errors: 0, events: {} };
  once(name, listener, priority = 0) { return this.on(name, listener, { once: true, priority }); }
  onAny(listener) { return this.on('*', listener); }
  off(name, listener) {
    for (const entry of this.subscriptions.get(name) ?? []) if (entry.listener === listener) entry.remove();
  }
  getMetrics() { return structuredClone(this.metrics); }
  on(pattern, listener, { priority = 0, once = false, replay = false } = {}) {
    const entry = { listener, priority, once };
    const entries = this.subscriptions.get(pattern) ?? new Set();
    this.subscriptions.set(pattern, entries);
    const remove = () => {
      entries.delete(entry);
      if (entries.size === 0) this.subscriptions.delete(pattern);
    };
    entry.remove = remove;
    entries.add(entry);
    if (replay && this.cache.has(pattern)) {
      if (once) remove();
      void this.deliver(entry, pattern, this.cache.get(pattern));
    }
    return remove;
  }
  async deliver(entry, name, data) {
    try {
      await entry.listener(data, name);
      this.metrics.delivered++;
    } catch (error) {
      this.metrics.errors++;
      console.error('Listener failed:', error.message);
    }
  }
  async emit(name, ...args) {
    const [data] = args;
    const event = Object.hasOwn(this.metrics.events, name) ? this.metrics.events[name] : { count: 0 };
    Object.defineProperty(this.metrics.events, name, { value: { count: event.count + 1, last: new Date().toISOString() }, enumerable: true, configurable: true });
    this.metrics.emitted++;
    this.cache.set(name, data);
    const entries = [...this.subscriptions]
      .filter(([pattern]) => pattern === name || pattern === '*' ||
        (pattern.endsWith('.*') && name.startsWith(pattern.slice(0, -1))))
      .flatMap(([, listeners]) => [...listeners])
      .sort((left, right) => right.priority - left.priority);
    for (const entry of entries) {
      if (entry.once) entry.remove();
    }
    for (const entry of entries) await this.deliver(entry, name, data);
  }
}
module.exports = EventBus;
