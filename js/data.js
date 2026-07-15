/**
 * data.js — Simulated articles, user generation, trending boost
 *
 * BONUS: Trending boost — articles accessed by many users in the
 *        recent window get a score lift in everyone's feed.
 */

const TOPICS = ["tech", "sports", "finance", "health", "politics", "science", "entertainment"];

const TOPIC_COLORS = {
  tech:          { bg: "#1a2d4a", fg: "#60a5fa" },
  sports:        { bg: "#1a3d28", fg: "#4ade80" },
  finance:       { bg: "#3d2e0a", fg: "#fbbf24" },
  health:        { bg: "#3d1a1a", fg: "#f87171" },
  politics:      { bg: "#2d1f5a", fg: "#a78bfa" },
  science:       { bg: "#0d2d2d", fg: "#2dd4bf" },
  entertainment: { bg: "#3d1a2d", fg: "#f472b6" },
};

const ARTICLE_TEMPLATES = [
  "Breaking: {t} update shakes the world",
  "Why {t} matters more than ever",
  "Top trends in {t} this week",
  "How {t} is changing everything",
  "Experts weigh in on {t}",
  "The future of {t} revealed",
  "{t} crisis deepens: what you need to know",
  "New study on {t} surprises scientists",
  "Inside the world of {t}",
  "{t} roundup: what you missed",
  "The hidden side of {t}",
  "Is {t} overrated? A deep dive",
  "{t} 2025: predictions and analysis",
  "How AI is transforming {t}",
  "Global leaders debate {t} policy",
];

/** Seeded LCG — same seed always produces same sequence */
function createRNG(seed) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Generate n article objects */
function generateArticles(n, rand) {
  return Array.from({ length: n }, (_, i) => {
    const topic    = TOPICS[Math.floor(rand() * TOPICS.length)];
    const template = ARTICLE_TEMPLATES[Math.floor(rand() * ARTICLE_TEMPLATES.length)];
    return {
      id:      i,
      title:   template.replace("{t}", topic),
      topic,
      score:   Math.round(rand() * 90 + 10) / 10,  // 1.0–10.0
      recency: Math.floor(rand() * 30) + 1,          // 1–30 days old
      trendBoost: 0,   // filled in by computeTrendingBoost()
    };
  });
}

/** Generate n user objects with 2–4 topic preferences */
function generateUsers(n, rand) {
  return Array.from({ length: n }, (_, i) => {
    const count    = Math.floor(rand() * 3) + 2;
    const shuffled = [...TOPICS].sort(() => rand() - 0.5);
    return { id: i, name: `User_${i}`, prefs: shuffled.slice(0, count) };
  });
}

/**
 * Build hash-based article index (DAA concept).
 * topic → sorted array of articles  (O(n log n) once, O(1) per lookup).
 */
function buildIndex(articles) {
  const index = {};
  TOPICS.forEach(t => (index[t] = []));
  articles.forEach(a => index[a.topic].push(a));
  TOPICS.forEach(t => index[t].sort((a, b) => b.score - a.score));
  return index;
}

/**
 * BONUS: Trending Boost
 * Scans the last `windowSize` requests, counts how many distinct users
 * accessed each article's topic, and adds a proportional boost to score.
 * Returns a Map<articleId, boostAmount> and a sorted trending-topic list.
 *
 * @param {number[]} refStr       - full reference string (user IDs)
 * @param {Array}    users        - user objects
 * @param {Array}    articles     - article objects (mutated: trendBoost set)
 * @param {number}   windowSize   - how many recent requests to consider
 * @param {number}   boostFactor  - max extra score points for #1 trending topic
 */
function computeTrendingBoost(refStr, users, articles, windowSize = 20, boostFactor = 2.0) {
  // Count distinct users who accessed each topic in the recent window
  const recent  = refStr.slice(-windowSize);
  const topicHits = {};   // topic -> Set of unique user IDs
  TOPICS.forEach(t => (topicHits[t] = new Set()));

  recent.forEach(uid => {
    if (!users[uid]) return;
    users[uid].prefs.forEach(t => topicHits[t].add(uid));
  });

  // Rank topics by distinct-user count
  const maxHits = Math.max(...TOPICS.map(t => topicHits[t].size), 1);
  const topicBoost = {};
  TOPICS.forEach(t => {
    topicBoost[t] = (topicHits[t].size / maxHits) * boostFactor;
  });

  // Apply boost to each article
  articles.forEach(a => {
    a.trendBoost = parseFloat(topicBoost[a.topic].toFixed(2));
    a.boostedScore = parseFloat((a.score + a.trendBoost).toFixed(2));
  });

  // Build ranked trending list for the UI
  const trendingTopics = TOPICS
    .map(t => ({ topic: t, users: topicHits[t].size, boost: parseFloat(topicBoost[t].toFixed(2)) }))
    .sort((a, b) => b.users - a.users);

  return { topicBoost, trendingTopics };
}

/** Feed via LINEAR SCAN — O(n) per call */
function computeFeedLinear(articles, prefs, k = 10) {
  const prefSet = new Set(prefs);
  return articles
    .filter(a => prefSet.has(a.topic))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/** Feed via HASH INDEX — O(1) per topic lookup */
function computeFeedIndexed(index, prefs, k = 10) {
  let results = [];
  prefs.forEach(t => results.push(...(index[t] || []).slice(0, k)));
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, k);
}

/**
 * BONUS: Feed with trending boost applied.
 * Uses boostedScore instead of raw score for ranking.
 */
function computeFeedWithBoost(index, prefs, k = 10) {
  let results = [];
  prefs.forEach(t => results.push(...(index[t] || []).slice(0, k)));
  results.sort((a, b) => (b.boostedScore || b.score) - (a.boostedScore || a.score));
  return results.slice(0, k);
}

/** Skewed reference string — popular users appear 60% of the time */
function generateReferenceString(numRequests, numUsers, rand) {
  const popular = Array.from({ length: Math.min(5, numUsers) }, (_, i) => i);
  return Array.from({ length: numRequests }, () => {
    if (rand() < 0.6) return popular[Math.floor(rand() * popular.length)];
    return Math.floor(rand() * numUsers);
  });
}
