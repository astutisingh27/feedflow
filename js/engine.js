/**
 * engine.js — Core simulation logic
 *
 * Implements:
 *   1. LRU Cache  (OS — page replacement)
 *   2. FIFO Cache (OS — BONUS: page replacement comparison)
 *   3. Optimal Cache (OS — BONUS: page replacement comparison)
 *   4. DAA Benchmark  (hash index vs linear scan)
 *   5. Trending Boost integration (BONUS)
 */

/* ─────────────────────────────────────────────
   LRU CACHE
   Map preserves insertion order.
   Oldest entry (front) = LRU; newest (back) = MRU.
───────────────────────────────────────────── */
class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.cache    = new Map();
    this.hits     = 0;
    this.misses   = 0;
  }

  get(userId) {
    if (this.cache.has(userId)) {
      const feed = this.cache.get(userId);
      this.cache.delete(userId);
      this.cache.set(userId, feed);   // refresh to MRU
      this.hits++;
      return { feed, result: "HIT" };
    }
    this.misses++;
    return { feed: null, result: "MISS" };
  }

  put(userId, feed) {
    let evicted = null;
    if (!this.cache.has(userId) && this.cache.size >= this.capacity) {
      evicted = this.cache.keys().next().value;  // oldest = LRU
      this.cache.delete(evicted);
    }
    if (this.cache.has(userId)) this.cache.delete(userId);
    this.cache.set(userId, feed);
    return evicted;
  }

  frames()   { return [...this.cache.keys()]; }
  get hitRatio() { const t = this.hits + this.misses; return t ? this.hits / t : 0; }
}

/* ─────────────────────────────────────────────
   BONUS — FIFO CACHE
   A simple queue: first in, first out on eviction.
   No reordering on hit.
───────────────────────────────────────────── */
class FIFOCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.queue    = [];     // insertion order
    this.store    = new Map();
    this.hits     = 0;
    this.misses   = 0;
  }

  get(userId) {
    if (this.store.has(userId)) {
      this.hits++;
      return { feed: this.store.get(userId), result: "HIT" };
    }
    this.misses++;
    return { feed: null, result: "MISS" };
  }

  put(userId, feed) {
    let evicted = null;
    if (!this.store.has(userId)) {
      if (this.queue.length >= this.capacity) {
        evicted = this.queue.shift();        // evict oldest inserted
        this.store.delete(evicted);
      }
      this.queue.push(userId);
    }
    this.store.set(userId, feed);
    return evicted;
  }

  frames()   { return [...this.queue]; }
  get hitRatio() { const t = this.hits + this.misses; return t ? this.hits / t : 0; }
}

/* ─────────────────────────────────────────────
   BONUS — OPTIMAL CACHE (Bélády's algorithm)
   Evicts the page whose next use is furthest
   in the future. Requires the full future
   reference string — impossible in practice,
   used here as a theoretical upper-bound.
───────────────────────────────────────────── */
class OptimalCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.frames   = new Set();
    this.hits     = 0;
    this.misses   = 0;
  }

  /**
   * Run optimal replacement over the full reference string.
   * Returns a trace array matching the LRU/FIFO trace format.
   */
  simulate(refStr, index, users) {
    const trace = [];
    // Pre-build "next use" lookup: nextUse[i] = next index >= i where refStr[i] appears
    const nextUse = refStr.map((_, i) => {
      for (let j = i + 1; j < refStr.length; j++) {
        if (refStr[j] === refStr[i]) return j;
      }
      return Infinity;
    });

    this.frames = new Set();
    this.hits   = 0;
    this.misses = 0;

    refStr.forEach((userId, i) => {
      let result, evicted = null;

      if (this.frames.has(userId)) {
        this.hits++;
        result = "HIT";
      } else {
        this.misses++;
        result = "MISS";

        if (this.frames.size >= this.capacity) {
          // Find the frame whose next use is furthest away
          let farthest = -1, victim = null;
          for (const f of this.frames) {
            const next = nextUse.slice(i + 1).indexOf(f);
            const dist = next === -1 ? Infinity : next;
            if (dist > farthest) { farthest = dist; victim = f; }
          }
          this.frames.delete(victim);
          evicted = victim;
        }
        this.frames.add(userId);
      }

      trace.push({ req: i + 1, userId, result, evicted, frames: [...this.frames] });
    });

    return trace;
  }

  get hitRatio() { const t = this.hits + this.misses; return t ? this.hits / t : 0; }
}

/* ─────────────────────────────────────────────
   SIMULATION RUNNERS
───────────────────────────────────────────── */

/** Run LRU over the reference string, return cache + trace */
function runLRUSimulation(refStr, capacity, index, users) {
  const cache = new LRUCache(capacity);
  const trace = refStr.map((userId, i) => {
    const { result } = cache.get(userId);
    let evicted = null;
    if (result === "MISS") {
      evicted = cache.put(userId, computeFeedIndexed(index, users[userId].prefs));
    }
    return { req: i + 1, userId, result, evicted, frames: cache.frames() };
  });
  return { cache, trace };
}

/** Run FIFO over the reference string */
function runFIFOSimulation(refStr, capacity, index, users) {
  const cache = new FIFOCache(capacity);
  const trace = refStr.map((userId, i) => {
    const { result } = cache.get(userId);
    let evicted = null;
    if (result === "MISS") {
      evicted = cache.put(userId, computeFeedIndexed(index, users[userId].prefs));
    }
    return { req: i + 1, userId, result, evicted, frames: cache.frames() };
  });
  return { cache, trace };
}

/** Run Optimal over the reference string */
function runOptimalSimulation(refStr, capacity, index, users) {
  const oc    = new OptimalCache(capacity);
  const trace = oc.simulate(refStr, index, users);
  return { cache: oc, trace };
}

/* ─────────────────────────────────────────────
   DAA BENCHMARK
───────────────────────────────────────────── */
function benchmarkDAA(articles, users, index, runs, rand) {
  for (let i = 0; i < 5; i++) {          // warm-up
    const u = users[Math.floor(rand() * users.length)];
    computeFeedLinear(articles, u.prefs);
    computeFeedIndexed(index, u.prefs);
  }
  const t0 = performance.now();
  for (let i = 0; i < runs; i++) {
    computeFeedLinear(articles, users[Math.floor(rand() * users.length)].prefs);
  }
  const linearMs = performance.now() - t0;

  const t1 = performance.now();
  for (let i = 0; i < runs; i++) {
    computeFeedIndexed(index, users[Math.floor(rand() * users.length)].prefs);
  }
  const indexMs = performance.now() - t1;

  return { linearMs, indexMs, speedup: linearMs / Math.max(indexMs, 0.001) };
}

/* ─────────────────────────────────────────────
   MASTER RUNNER
───────────────────────────────────────────── */
function runSimulationEngine(params) {
  const { cacheSize, numArticles, numRequests, numUsers, userTopics } = params;
  const rand = createRNG(42);

  // 1. Data
  const articles = generateArticles(numArticles, rand);
  const users    = generateUsers(numUsers, rand);

  // 2. Reference string (generated before trending so boost uses full string)
  const refStr = generateReferenceString(numRequests, numUsers, rand);

  // 3. BONUS: Trending boost — analyse recent window, update article scores
  const { topicBoost, trendingTopics } = computeTrendingBoost(refStr, users, articles, 20, 2.0);

  // 4. Build index (after boost so boostedScore is set)
  const index = buildIndex(articles);

  // 5. Page replacement — all three algorithms on the SAME reference string
  const lruResult  = runLRUSimulation(refStr, cacheSize, index, users);
  const fifoResult = runFIFOSimulation(refStr, cacheSize, index, users);
  const optResult  = runOptimalSimulation(refStr, cacheSize, index, users);

  // 6. DAA benchmark
  const benchRand = createRNG(99);
  const bench = benchmarkDAA(articles, users, index, 300, benchRand);

  // 7. Personalised feeds — with and without boost (for comparison in Feed tab)
  const myFeedNormal = computeFeedIndexed(index, userTopics, 10);
  const myFeedBoosted = computeFeedWithBoost(index, userTopics, 10);

  // 8. Bucket stats
  const bucketStats = TOPICS.map(t => ({
    topic: t,
    count: index[t].length,
    topScore: index[t][0] ? index[t][0].score : 0,
    boost: parseFloat((topicBoost[t] || 0).toFixed(2)),
  }));

  return {
    lru:  lruResult,
    fifo: fifoResult,
    opt:  optResult,
    refStr,
    bench,
    myFeedNormal,
    myFeedBoosted,
    bucketStats,
    trendingTopics,
    numRequests,
    cacheSize,
  };
}
