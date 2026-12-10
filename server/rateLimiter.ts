/** Lightweight sliding-window rate limiter per socket ID and event bucket. */
export class SocketRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  allow(socketId: string, bucket: string, maxRequests: number, windowMs: number, now = Date.now()): boolean {
    const key = `${socketId}:${bucket}`;
    const cutoff = now - windowMs;
    const list = this.buckets.get(key) ?? [];

    // Drop timestamps outside the sliding window
    let start = 0;
    while (start < list.length) {
      const ts = list[start];
      if (ts !== undefined && ts < cutoff) {
        start += 1;
      } else {
        break;
      }
    }
    const recent = start > 0 ? list.slice(start) : list;
    if (recent.length >= maxRequests) {
      this.buckets.set(key, recent);
      return false;
    }

    recent.push(now);
    this.buckets.set(key, recent);
    return true;
  }

  clearSocket(socketId: string) {
    const prefix = `${socketId}:`;
    for (const key of this.buckets.keys()) {
      if (key.startsWith(prefix)) {
        this.buckets.delete(key);
      }
    }
  }
}
