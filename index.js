#!/usr/bin/env node
"use strict";
const { execSync } = require("child_process");

// ── ANSI colors ──
const C = {
  reset: "\x1b[0m", bold: "\x1b[1m", dim: "\x1b[2m",
  red: "\x1b[31m", green: "\x1b[32m", yellow: "\x1b[33m",
  blue: "\x1b[34m", magenta: "\x1b[35m", cyan: "\x1b[36m", white: "\x1b[37m",
  bgBlue: "\x1b[44m", bgMagenta: "\x1b[45m",
};
const c = (color, text) => `${C[color]}${text}${C.reset}`;
const b = (text) => `${C.bold}${text}${C.reset}`;

// ── Helpers ──
function mp(cmd) {
  try {
    const out = execSync(`mp ${cmd}`, { encoding: "utf8", timeout: 30000, stdio: ["pipe", "pipe", "pipe"] });
    return JSON.parse(out);
  } catch (e) {
    const stderr = e.stderr ? e.stderr.toString().trim() : "";
    const stdout = e.stdout ? e.stdout.toString().trim() : "";
    if (stdout) try { return JSON.parse(stdout); } catch {}
    console.error(c("red", `  Command failed: mp ${cmd}`));
    if (stderr) console.error(c("dim", `  ${stderr.slice(0, 200)}`));
    return null;
  }
}

function shortAddr(addr) {
  if (!addr || addr.length < 12) return addr || "???";
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

function fmtPnl(val) {
  const n = parseFloat(val);
  if (isNaN(n)) return c("dim", "N/A");
  return n >= 0 ? c("green", `+$${n.toFixed(2)}`) : c("red", `-$${Math.abs(n).toFixed(2)}`);
}

function fmtPct(val) {
  const n = parseFloat(val);
  if (isNaN(n)) return "?%";
  return `${n.toFixed(2)}%`;
}

function timeAgo(ts) {
  if (!ts) return "unknown";
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function isSmartMoney(holder) {
  const pnl = parseFloat(holder.pnl || holder.realizedPnl || holder.profit || 0);
  const pct = parseFloat(holder.percentageHeld || holder.percentage || holder.share || 0);
  return pnl > 1000 || pct > 2;
}

function banner() {
  console.log();
  console.log(c("cyan", "  " + C.bold + "######                                        "));
  console.log(c("cyan", "  ##   ##  ##  ##   ####   ##     #####         "));
  console.log(c("cyan", "  ##   ##  ##  ##  ##  ##  ##     ##            "));
  console.log(c("cyan", "  ## # ##  ######  ######  ##     ####          "));
  console.log(c("cyan", "  ###  ##  ##  ##  ##  ##  ##     ##            "));
  console.log(c("cyan", "  ##   ##  ##  ##  ##  ##  #####  #####         "));
  console.log(c("magenta", "                        W A T C H") + c("dim", " v1.0"));
  console.log(c("dim", "  ─────────────────────────────────────────────"));
  console.log(c("dim", "  Track smart money. Spot whale moves early."));
  console.log();
}

function divider(title) {
  const line = "─".repeat(50);
  console.log(`\n  ${c("cyan", line)}`);
  if (title) console.log(`  ${C.bold}${C.bgBlue} ${title} ${C.reset}`);
}

// ── Token search ──
function searchToken(query) {
  console.log(c("dim", `  Searching for "${query}" on Solana...`));
  const data = mp(`token search --query "${query}" --chain solana --json`);
  if (!data) return null;
  const tokens = Array.isArray(data) ? data : data.tokens || data.results || [data];
  if (tokens.length === 0) { console.log(c("red", "  No tokens found.")); return null; }
  const token = tokens[0];
  console.log(c("green", `  Found: ${b(token.name || query)} (${token.symbol || "???"})`));
  if (token.address) console.log(c("dim", `  Address: ${token.address}`));
  return token;
}

// ── Token details ──
function getTokenDetails(address) {
  const data = mp(`token retrieve --address "${address}" --chain solana --json`);
  if (!data) return null;
  divider("TOKEN DETAILS");
  const t = data.token || data;
  console.log(`  ${b("Name:")}       ${t.name || "?"}`);
  console.log(`  ${b("Symbol:")}     ${t.symbol || "?"}`);
  console.log(`  ${b("Address:")}    ${t.address || address}`);
  if (t.price) console.log(`  ${b("Price:")}      $${parseFloat(t.price).toFixed(6)}`);
  if (t.marketCap) console.log(`  ${b("Market Cap:")} $${Number(t.marketCap).toLocaleString()}`);
  if (t.totalSupply) console.log(`  ${b("Supply:")}     ${Number(t.totalSupply).toLocaleString()}`);
  return t;
}

// ── Top holders ──
function getTopHolders(address) {
  console.log(c("dim", "\n  Fetching top holders..."));
  const data = mp(`token holder list --address "${address}" --chain solana --json`);
  if (!data) return [];
  const holders = Array.isArray(data) ? data : data.holders || data.results || [];
  return holders.slice(0, 15);
}

function displayHolders(holders) {
  if (!holders.length) { console.log(c("yellow", "  No holder data available.")); return; }
  divider("TOP HOLDERS (ranked by profitability)");
  console.log();
  const hdr = `  ${"#".padEnd(4)}${"Address".padEnd(14)}${"% Held".padEnd(10)}${"PnL".padEnd(16)}${"Last Active".padEnd(14)}${"Flag"}`;
  console.log(c("bold", hdr));
  console.log(c("dim", "  " + "─".repeat(62)));

  holders.forEach((h, i) => {
    const addr = shortAddr(h.address || h.walletAddress || h.owner || "");
    const pct = fmtPct(h.percentageHeld || h.percentage || h.share || 0);
    const pnl = fmtPnl(h.pnl || h.realizedPnl || h.profit || 0);
    const last = timeAgo(h.lastActivity || h.lastTransaction || h.updatedAt);
    const smart = isSmartMoney(h);
    const flag = smart ? c("magenta", C.bold + " SMART MONEY") : "";
    const rank = `${i + 1}.`.padEnd(4);
    console.log(`  ${c("white", rank)}${c("cyan", addr.padEnd(14))}${pct.padEnd(10)}${pnl.padEnd(16)}${c("dim", last.padEnd(14))}${flag}`);
  });
  console.log();
}

// ── Wallet activity ──
function getWalletActivity(walletAddr) {
  console.log(c("dim", `  Fetching activity for ${shortAddr(walletAddr)}...`));
  const data = mp(`wallet activity list --address "${walletAddr}" --chain solana --json`);
  if (!data) return [];
  const activities = Array.isArray(data) ? data : data.activities || data.results || data.transactions || [];
  return activities.slice(0, 10);
}

function displayActivity(activities, label) {
  if (!activities.length) { console.log(c("yellow", "  No recent activity found.")); return; }
  divider(label || "RECENT ACTIVITY");
  console.log();
  activities.forEach((a) => {
    const type = (a.type || a.action || "txn").toUpperCase();
    const typeColor = type.includes("SWAP") || type.includes("BUY") ? "green" : type.includes("SELL") ? "red" : "yellow";
    const token = a.tokenSymbol || a.symbol || a.token || "???";
    const amount = a.amount ? Number(a.amount).toLocaleString(undefined, { maximumFractionDigits: 4 }) : "?";
    const time = timeAgo(a.timestamp || a.date || a.createdAt);
    const val = a.value || a.usdValue ? `($${parseFloat(a.value || a.usdValue).toFixed(2)})` : "";
    console.log(`  ${c(typeColor, type.padEnd(10))} ${c("white", token.padEnd(8))} ${amount.padEnd(16)} ${c("dim", val.padEnd(14))} ${c("dim", time)}`);
  });
  console.log();
}

// ── Commands ──
function cmdTrack(query) {
  banner();
  const token = searchToken(query);
  if (!token || !token.address) { console.log(c("red", "  Could not find token. Try a contract address.")); return; }
  getTokenDetails(token.address);
  const holders = getTopHolders(token.address);
  displayHolders(holders);

  // Fetch activity for top 3 smart money holders
  const smartHolders = holders.filter(isSmartMoney).slice(0, 3);
  const topHolders = smartHolders.length ? smartHolders : holders.slice(0, 3);

  topHolders.forEach((h) => {
    const addr = h.address || h.walletAddress || h.owner;
    if (!addr) return;
    const acts = getWalletActivity(addr);
    displayActivity(acts, `ACTIVITY: ${shortAddr(addr)}${isSmartMoney(h) ? " [SMART MONEY]" : ""}`);
  });

  console.log(c("dim", "  Done. Use `node index.js whale <ADDRESS>` to deep-dive a wallet.\n"));
}

function cmdWhale(walletAddr) {
  banner();
  divider(`WHALE DEEP DIVE: ${shortAddr(walletAddr)}`);
  console.log();

  // Get wallet balances via activity or token holdings
  const activities = getWalletActivity(walletAddr);
  displayActivity(activities, `RECENT SWAPS & TRANSFERS: ${shortAddr(walletAddr)}`);

  // Summarize tokens seen
  const tokensSeen = new Set();
  activities.forEach((a) => {
    const sym = a.tokenSymbol || a.symbol || a.token;
    if (sym) tokensSeen.add(sym);
  });

  if (tokensSeen.size > 0) {
    divider("TOKENS TOUCHED");
    console.log();
    [...tokensSeen].forEach((t) => console.log(`  ${c("cyan", ">")} ${b(t)}`));
    console.log();
  }

  console.log(c("dim", "  Tip: Use `node index.js track <TOKEN>` to see who else holds these tokens.\n"));
}

function cmdWatch(query, interval = 60) {
  banner();
  console.log(c("yellow", `  WATCH MODE: Polling "${query}" every ${interval}s. Press Ctrl+C to stop.\n`));

  let lastSeen = {};

  function poll() {
    const token = searchToken(query);
    if (!token || !token.address) { console.log(c("red", "  Token not found. Retrying...")); return; }
    const holders = getTopHolders(token.address);
    const smartHolders = holders.filter(isSmartMoney).slice(0, 5);
    const targets = smartHolders.length ? smartHolders : holders.slice(0, 3);

    targets.forEach((h) => {
      const addr = h.address || h.walletAddress || h.owner;
      if (!addr) return;
      const acts = getWalletActivity(addr);
      if (!acts.length) return;

      const latest = acts[0];
      const key = `${addr}-${latest.timestamp || latest.date || latest.createdAt || JSON.stringify(latest)}`;
      if (lastSeen[addr] === key) return;

      // New activity detected
      lastSeen[addr] = key;
      const type = (latest.type || latest.action || "txn").toUpperCase();
      const sym = latest.tokenSymbol || latest.symbol || latest.token || "???";
      const amt = latest.amount ? Number(latest.amount).toLocaleString() : "?";
      const now = new Date().toLocaleTimeString();

      console.log();
      console.log(c("bgMagenta", C.bold + " ALERT ") + ` ${c("cyan", shortAddr(addr))} ${c("yellow", type)} ${b(sym)} (${amt}) ${c("dim", "at " + now)}`);
      if (isSmartMoney(h)) console.log(c("magenta", "         ^ SMART MONEY wallet"));
    });
  }

  poll();
  setInterval(poll, interval * 1000);
}

// ── CLI router ──
function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    banner();
    console.log(b("  Usage:"));
    console.log(`    ${c("cyan", "node index.js track <TOKEN>")}      Find token, top holders, PnL, activity`);
    console.log(`    ${c("cyan", "node index.js whale <ADDR>")}       Deep dive on a wallet`);
    console.log(`    ${c("cyan", "node index.js --watch <TOKEN>")}    Poll every 60s, alert on whale moves`);
    console.log();
    console.log(c("dim", "  Examples:"));
    console.log(c("dim", "    node index.js track SOL"));
    console.log(c("dim", "    node index.js track EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"));
    console.log(c("dim", "    node index.js whale 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"));
    console.log(c("dim", "    node index.js --watch BONK"));
    console.log();
    return;
  }

  const cmd = args[0].toLowerCase();

  if (cmd === "track" && args[1]) {
    cmdTrack(args.slice(1).join(" "));
  } else if (cmd === "whale" && args[1]) {
    cmdWhale(args[1]);
  } else if (cmd === "--watch" && args[1]) {
    const interval = args[2] ? parseInt(args[2], 10) : 60;
    cmdWatch(args.slice(1, args[2] ? 2 : undefined).join(" "), interval);
  } else {
    console.log(c("red", `  Unknown command: ${cmd}. Run without args for help.`));
  }
}

main();
