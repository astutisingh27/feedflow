# FeedFlow — Personalised News Feed Simulator

**PS 06 | Domain: Social Media / Content | Difficulty: Intermediate**
**DAA: Space-Time Tradeoffs & Input Enhancement | OS: LRU Page Replacement**

---

## Project Structure

```
feedflow-simulator/
├── index.html          ← Main entry point
├── css/
│   └── style.css       ← All styling
├── js/
│   ├── data.js         ← Article/user generation + hash index
│   ├── engine.js       ← LRU cache + DAA benchmark logic
│   └── ui.js           ← UI controller + rendering
└── README.md
```

---

## How to Run in VS Code

### Option 1: Live Server (recommended)

1. Open the `feedflow-simulator/` folder in VS Code
2. Install the **Live Server** extension by Ritwick Dey
   - Go to Extensions (`Ctrl+Shift+X`) → search "Live Server" → Install
3. Right-click `index.html` → **"Open with Live Server"**
4. Browser opens automatically at `http://127.0.0.1:5500`

### Option 2: Open directly in browser

1. Navigate to the `feedflow-simulator/` folder in your file explorer
2. Double-click `index.html`
3. It opens directly in your default browser

> No build step, no npm install, no dependencies needed. Pure HTML/CSS/JS.

---

## What the Simulator Demonstrates

### DAA Concept — Hash-Based Article Index (Space-Time Tradeoff)

| Approach | Complexity | Description |
|---|---|---|
| **Linear scan** | O(n) per request | Checks every article each time |
| **Hash index** | O(1) per topic lookup | Pre-groups by topic once at startup |

The benchmark runs 300 timed requests for each approach and shows the real speedup.

### OS Concept — LRU Page Replacement

- **Cache = N memory frames** (configurable)
- **User ID = page number**
- **Cache miss = page fault** → evict LRU user, compute and cache new feed
- Full frame trace table shows every request, result, eviction, and frame state

---

## Configurable Parameters

| Parameter | What it controls |
|---|---|
| Cache size | Number of LRU frames (memory slots) |
| Articles | Total article pool size |
| Requests | Length of the request/reference sequence |
| Users | Number of users in the system |
| Your topics | Your personal topic preferences for the feed tab |

---

## Tabs

| Tab | What you see |
|---|---|
| **Simulation** | Summary metrics, reference string, final cache state |
| **DAA Benchmark** | Bar chart comparing linear vs indexed timing, speedup, bucket stats |
| **LRU Frames** | Full step-by-step frame trace table |
| **Your Feed** | Top 10 articles ranked for your selected topics |
