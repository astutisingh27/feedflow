/**
 * ui.js — UI controller
 *
 * Handles all tab rendering, topic toggles, and result display.
 * BONUS features: FIFO/Optimal comparison table, trending boost feed toggle.
 */

let selectedTopics = ["tech", "science"];

document.addEventListener("DOMContentLoaded", () => {
  renderTopicTags();
  setupNavTabs();
});

/* ── Topic Tags ── */
function renderTopicTags() {
  const grid = document.getElementById("topicGrid");
  grid.innerHTML = "";
  TOPICS.forEach(topic => {
    const tag = document.createElement("span");
    tag.className = "topic-tag" + (selectedTopics.includes(topic) ? " active" : "");
    tag.textContent = topic;
    tag.addEventListener("click", () => toggleTopic(topic, tag));
    grid.appendChild(tag);
  });
}

function toggleTopic(topic, el) {
  if (selectedTopics.includes(topic)) {
    if (selectedTopics.length > 1) { selectedTopics = selectedTopics.filter(t => t !== topic); el.classList.remove("active"); }
  } else {
    if (selectedTopics.length < 4) { selectedTopics.push(topic); el.classList.add("active"); }
  }
}

/* ── Tab Navigation ── */
function setupNavTabs() {
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const tabId = btn.dataset.tab;
      document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-" + tabId).classList.add("active");
    });
  });
}

/* ── Main Entry Point ── */
function runSimulation() {
  const btn = document.getElementById("runBtn");
  btn.textContent = "Running…";
  btn.disabled = true;

  setTimeout(() => {
    const params = {
      cacheSize:   parseInt(document.getElementById("cacheSize").value)   || 5,
      numArticles: parseInt(document.getElementById("numArticles").value) || 200,
      numRequests: parseInt(document.getElementById("numRequests").value) || 60,
      numUsers:    parseInt(document.getElementById("numUsers").value)    || 15,
      userTopics:  [...selectedTopics],
    };

    const results = runSimulationEngine(params);

    renderOverview(results, params);
    renderDAA(results);
    renderLRU(results);
    renderFeed(results);

    btn.textContent = "Run Simulation";
    btn.disabled = false;
  }, 30);
}

/* ── Render: Overview ── */
function renderOverview(results, params) {
  const { lru, fifo, opt } = results;
  const total = params.numRequests;

  document.getElementById("intro-state").classList.add("hidden");
  document.getElementById("metrics-grid").classList.remove("hidden");
  document.getElementById("ref-section").classList.remove("hidden");
  document.getElementById("cache-visual").classList.remove("hidden");
  document.getElementById("policy-compare").classList.remove("hidden");

  // LRU as the primary metrics
  setText("m-hits",  lru.cache.hits);
  setText("m-miss",  lru.cache.misses);
  setText("m-ratio", (lru.cache.hitRatio * 100).toFixed(1) + "%");
  setText("m-speed", results.bench.speedup.toFixed(1) + "×");

  setBar("m-hits-bar", lru.cache.hits / total * 100);
  setBar("m-miss-bar", lru.cache.misses / total * 100);
  setBar("m-ratio-bar", lru.cache.hitRatio * 100);
  setBar("m-speed-bar", Math.min(results.bench.speedup / 10 * 100, 100));

  // Reference string pills (coloured by LRU result)
  document.getElementById("refString").innerHTML = lru.trace.map(r =>
    `<span class="ref-pill ${r.result === "HIT" ? "hit" : "miss"}" title="User_${r.userId} — ${r.result}">U${r.userId}</span>`
  ).join("");

  // Final LRU cache slots
  const frames = lru.trace[lru.trace.length - 1]?.frames || [];
  const allSlots = Array.from({ length: params.cacheSize }, (_, i) => frames[i]);
  document.getElementById("cacheSlots").innerHTML = allSlots.map(f =>
    f !== undefined
      ? `<div class="cache-slot">U${f}<br><span style="font-size:10px;color:var(--text3)">User_${f}</span></div>`
      : `<div class="cache-slot empty">—<br><span style="font-size:10px">empty</span></div>`
  ).join("");

  // BONUS: Policy comparison table
  renderPolicyCompare(results);
}

/* ── BONUS: Policy Comparison Table ── */
function renderPolicyCompare(results) {
  const { lru, fifo, opt } = results;
  const policies = [
    { name: "Optimal (Bélády)",  cache: opt.cache,  badge: "amber",  note: "Theoretical best — knows the future" },
    { name: "LRU",               cache: lru.cache,  badge: "blue",   note: "Evicts least recently used" },
    { name: "FIFO",              cache: fifo.cache, badge: "coral",  note: "Evicts oldest inserted entry" },
  ];

  document.getElementById("policyTable").innerHTML = policies.map(p => {
    const hr = (p.cache.hitRatio * 100).toFixed(1);
    const barW = Math.round(p.cache.hitRatio * 100);
    return `
      <tr>
        <td><span class="policy-badge ${p.badge}">${p.name}</span></td>
        <td style="font-family:var(--font-mono)">${p.cache.hits}</td>
        <td style="font-family:var(--font-mono)">${p.cache.misses}</td>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <div style="flex:1;height:4px;background:var(--bg4);border-radius:2px;overflow:hidden">
              <div style="height:100%;border-radius:2px;width:${barW}%;background:var(--${p.badge === 'blue' ? 'blue' : p.badge === 'amber' ? 'amber' : 'red'})"></div>
            </div>
            <span style="font-family:var(--font-mono);font-size:12px;min-width:38px">${hr}%</span>
          </div>
        </td>
        <td style="font-size:11px;color:var(--text3)">${p.note}</td>
      </tr>`;
  }).join("");
}

/* ── Render: DAA Benchmark ── */
function renderDAA(results) {
  const { bench, bucketStats, trendingTopics } = results;

  document.getElementById("daa-empty").classList.add("hidden");
  document.getElementById("daa-content").classList.remove("hidden");

  const maxT = Math.max(bench.linearMs, bench.indexMs, 0.01);
  const linH = Math.max(8, Math.round((bench.linearMs / maxT) * 90));
  const idxH = Math.max(8, Math.round((bench.indexMs  / maxT) * 90));

  document.getElementById("barChart").innerHTML = `
    <div class="bar-group">
      <div class="bar-val">${bench.linearMs.toFixed(2)} ms</div>
      <div class="bar red-bar" style="height:${linH}px"></div>
      <div class="bar-lbl">Linear scan</div>
    </div>
    <div class="bar-group">
      <div class="bar-val">${bench.indexMs.toFixed(2)} ms</div>
      <div class="bar blue-bar" style="height:${idxH}px"></div>
      <div class="bar-lbl">Hash index</div>
    </div>`;

  document.getElementById("speedupBanner").innerHTML =
    `<strong>${bench.speedup.toFixed(2)}× faster</strong> — hash index eliminated redundant article scans across 300 requests`;

  // BONUS: Trending topics leaderboard
  const maxUsers = trendingTopics[0]?.users || 1;
  document.getElementById("trendingList").innerHTML = trendingTopics.map((t, i) => {
    const barW = Math.round((t.users / maxUsers) * 100);
    const color = TOPIC_COLORS[t.topic]?.fg || "#888";
    return `
      <div class="trending-row">
        <span class="trending-rank">#${i + 1}</span>
        <span class="trending-topic" style="color:${color}">${t.topic}</span>
        <div class="trending-bar-wrap">
          <div class="trending-bar" style="width:${barW}%;background:${color}"></div>
        </div>
        <span class="trending-users">${t.users} users</span>
        <span class="trending-boost">+${t.boost.toFixed(1)} boost</span>
      </div>`;
  }).join("");

  // Bucket grid (now with boost column)
  document.getElementById("bucketGrid").innerHTML = bucketStats.map(b => `
    <div class="bucket">
      <div class="bucket-name">${b.topic}</div>
      <div class="bucket-count">${b.count}</div>
      <div class="bucket-sub">articles · top ${b.topScore}</div>
      <div class="bucket-boost">+${b.boost} trend boost</div>
    </div>`).join("");
}

/* ── Render: LRU / FIFO / Optimal Tabs ── */
let activePolicy = "lru";

function renderLRU(results) {
  document.getElementById("lru-empty").classList.add("hidden");
  document.getElementById("lru-content").classList.remove("hidden");

  // Policy switcher buttons
  document.querySelectorAll(".policy-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".policy-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activePolicy = btn.dataset.policy;
      renderTraceTable(results);
    });
  });

  renderTraceTable(results);
}

function renderTraceTable(results) {
  const traceMap = { lru: results.lru.trace, fifo: results.fifo.trace, opt: results.opt.trace };
  const trace = traceMap[activePolicy] || results.lru.trace;

  document.getElementById("lruTableBody").innerHTML = trace.map(row => {
    const framePills = row.frames.map(f => `<span class="frame-pill occupied">U${f}</span>`).join("");
    const evictedCell = row.evicted !== null
      ? `<span class="frame-pill evicted">U${row.evicted}</span>`
      : `<span style="color:var(--text3)">—</span>`;
    return `
      <tr>
        <td style="color:var(--text3)">${row.req}</td>
        <td>User_${row.userId}</td>
        <td><span class="badge ${row.result === "HIT" ? "hit" : "miss"}">${row.result}</span></td>
        <td>${evictedCell}</td>
        <td><div class="frame-pills">${framePills}</div></td>
      </tr>`;
  }).join("");
}

/* ── Render: Feed Tab ── */
let showBoosted = false;

function renderFeed(results) {
  document.getElementById("feed-empty").classList.add("hidden");
  document.getElementById("feed-content").classList.remove("hidden");

  // Trending sidebar
  const tTop = results.trendingTopics.slice(0, 3);
  document.getElementById("trendSidebar").innerHTML = tTop.map(t => {
    const color = TOPIC_COLORS[t.topic]?.fg || "#888";
    return `<div class="trend-chip" style="border-color:${color}20;color:${color}">
      🔥 ${t.topic} <span style="opacity:.6;font-size:10px">+${t.boost} boost</span>
    </div>`;
  }).join("");

  renderFeedList(results);

  document.getElementById("boostToggle").addEventListener("change", function() {
    showBoosted = this.checked;
    renderFeedList(results);
  });
}

function renderFeedList(results) {
  const feed = showBoosted ? results.myFeedBoosted : results.myFeedNormal;
  const list = document.getElementById("feedList");

  if (!feed.length) {
    list.innerHTML = `<div style="color:var(--text3);text-align:center;padding:3rem">No articles found for selected topics.</div>`;
    return;
  }

  list.innerHTML = feed.map((a, i) => {
    const color     = TOPIC_COLORS[a.topic] || { bg: "#222", fg: "#aaa" };
    const dispScore = showBoosted ? (a.boostedScore || a.score) : a.score;
    const scoreW    = Math.round(Math.min(dispScore, 10) * 10);
    const boostTag  = showBoosted && a.trendBoost > 0
      ? `<span class="boost-tag">+${a.trendBoost} trending</span>` : "";
    return `
      <div class="feed-item">
        <div class="feed-rank">${String(i + 1).padStart(2, "0")}</div>
        <div class="feed-body">
          <div class="feed-title-text">${a.title}</div>
          <div class="feed-meta">
            <span class="feed-topic" style="background:${color.bg};color:${color.fg}">${a.topic}</span>
            <span class="feed-recency">${a.recency}d ago</span>
            ${boostTag}
            <div class="score-track">
              <div class="score-fill" style="width:${scoreW}%;background:${showBoosted && a.trendBoost > 0 ? 'var(--amber)' : 'var(--accent)'}"></div>
            </div>
            <span class="score-val">${dispScore.toFixed(1)}</span>
          </div>
        </div>
      </div>`;
  }).join("");
}

/* ── Helpers ── */
function setText(id, val) { const e = document.getElementById(id); if (e) e.textContent = val; }
function setBar(id, pct) {
  const e = document.getElementById(id); if (!e) return;
  e.style.width = "0%";
  requestAnimationFrame(() => setTimeout(() => { e.style.width = Math.min(pct, 100) + "%"; }, 50));
}
