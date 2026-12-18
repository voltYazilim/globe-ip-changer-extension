// HasProxy Globe IP Changer — Firefox MV3 Background Script

const PRESETS = {
  hasproxy_res: {
    host: "p1.hasproxy.com",
    portMin: 10001,
    portMax: 10500,
    schemes: ["http", "socks5"]
  },
  hasproxy_premium: {
    host: "rs.hasproxy.com",
    portMin: 8082,
    portMax: 8082,
    schemes: ["http", "socks5"]
  }
};

const VALID_LIFETIMES = [5, 10, 30, 60, 1440];

const DEFAULT_CONFIG = {
  preset: "hasproxy_res",
  host: "p1.hasproxy.com",
  portMin: 10001,
  portMax: 10500,
  scheme: "http",
  username: "",
  userBase: "",
  password: "",
  lifetimeMin: 10,
  bypassList: "localhost, 127.0.0.1",
  webrtcGuard: true,
  lang: "auto"
};

const active = {
  connected: false,
  scheme: "http",
  host: "",
  port: DEFAULT_CONFIG.portMin,
  authUsername: "",
  authPassword: "",
  bypassRules: ["localhost", "127.0.0.1"]
};

let currentCountry = "";
let hydrated = false;
let hydratePromise = null;
const authTries = new Map();

function normalizeLifetime(val) {
  const n = parseInt(val, 10);
  return VALID_LIFETIMES.includes(n) ? n : 10;
}

function clampPort(val, fallback) {
  const n = parseInt(val, 10);
  if (!Number.isFinite(n) || n < 1 || n > 65535) return fallback;
  return n;
}

function normalizeConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const preset = ["hasproxy_res", "hasproxy_premium", "custom"].includes(src.preset)
    ? src.preset
    : "hasproxy_res";
  const lang = ["auto", "en", "tr"].includes(src.lang) ? src.lang : "auto";
  const lifetimeMin = normalizeLifetime(src.lifetimeMin);
  const webrtcGuard = src.webrtcGuard !== false;
  const bypassList = typeof src.bypassList === "string"
    ? src.bypassList.trim()
    : DEFAULT_CONFIG.bypassList;
  const username = typeof src.username === "string" ? src.username.trim() : "";
  const userBase = typeof src.userBase === "string" ? src.userBase.trim() : "";
  const password = typeof src.password === "string" ? src.password : "";

  if (preset === "hasproxy_res" || preset === "hasproxy_premium") {
    const p = PRESETS[preset];
    const scheme = p.schemes.includes(src.scheme) ? src.scheme : "http";
    return {
      preset,
      host: p.host,
      portMin: p.portMin,
      portMax: p.portMax,
      scheme,
      username,
      userBase,
      password,
      lifetimeMin,
      bypassList,
      webrtcGuard,
      lang
    };
  }

  const host = typeof src.host === "string" ? src.host.trim() : "";
  const portMin = clampPort(src.portMin, 8080);
  const rawMax = src.portMax === "" || src.portMax == null ? portMin : src.portMax;
  const portMax = Math.max(portMin, clampPort(rawMax, portMin));
  const scheme = ["http", "https", "socks5"].includes(src.scheme) ? src.scheme : "http";

  return {
    preset: "custom",
    host,
    portMin,
    portMax,
    scheme,
    username,
    userBase,
    password,
    lifetimeMin,
    bypassList,
    webrtcGuard,
    lang
  };
}

function isConfigured(cfg) {
  if (!cfg || !cfg.host) return false;
  if (cfg.portMin < 1 || cfg.portMin > 65535) return false;
  if (cfg.preset === "hasproxy_res" || cfg.preset === "hasproxy_premium") {
    return Boolean(cfg.username && cfg.password);
  }
  return true;
}

function canRotate(cfg) {
  if (cfg.preset === "hasproxy_res" || cfg.preset === "hasproxy_premium") return true;
  if (cfg.portMax > cfg.portMin) return true;
  return /\{session\}/.test(cfg.username || "");
}

function parseBypassList(str) {
  if (str == null) return ["localhost", "127.0.0.1"];
  return String(str)
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function matchesBypass(urlStr, rules) {
  if (!rules || !rules.length) return false;
  let parsed;
  try {
    parsed = new URL(urlStr);
  } catch (_) {
    return true;
  }
  if (!["http:", "https:", "ws:", "wss:", "ftp:"].includes(parsed.protocol)) {
    return true;
  }
  const host = (parsed.hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  const hostPort = parsed.port ? `${host}:${parsed.port}` : host;

  for (const rawRule of rules) {
    const rule = rawRule.toLowerCase();
    if (!rule) continue;
    if (rule === "<local>") {
      if (!host.includes(".") || host === "localhost") return true;
      continue;
    }
    if (rule.startsWith("*.")) {
      const suffix = rule.slice(1); // ".example.com"
      const bare = rule.slice(2);   // "example.com"
      if (host === bare || host.endsWith(suffix)) return true;
      continue;
    }
    if (rule.startsWith(".")) {
      const bare = rule.slice(1);
      if (host === bare || host.endsWith(rule)) return true;
      continue;
    }
    if (rule.includes("*")) {
      const esc = rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      const re = new RegExp(`^${esc}$`, "i");
      if (re.test(host) || re.test(hostPort)) return true;
      continue;
    }
    if (host === rule || hostPort === rule) return true;
  }
  return false;
}

function randSession(len = 8) {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let s = "";
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  for (const b of buf) s += chars[b % chars.length];
  return s;
}

function randPort(cfg, exclude) {
  const min = cfg.portMin;
  const max = Math.max(min, cfg.portMax);
  if (min === max) return min;
  let p;
  for (let i = 0; i < 8; i++) {
    p = min + Math.floor(Math.random() * (max - min + 1));
    if (p !== exclude) return p;
  }
  return min === exclude ? min + 1 : min;
}

function buildUsername(cfg, country, session) {
  const cc = (country || "").toLowerCase();
  const life = normalizeLifetime(cfg.lifetimeMin);
  const u = (cfg.username || "").trim();

  if (cfg.preset === "hasproxy_res") {
    if (!u) return "";
    return `${u}${cc ? "-country-" + cc : ""}-lifetime-${life}-session-${session}`;
  }
  if (cfg.preset === "hasproxy_premium") {
    if (!u) return "";
    return `${u}${cc ? "+country=" + cc : ""}+mode=normal+session=${session}+time=${life}`;
  }
  if (!u) return "";
  if (!/\{(user|country|COUNTRY|session|lifetime)\}/.test(u)) {
    return u;
  }
  return u
    .replace(/\{user\}/g, (cfg.userBase || "").trim())
    .replace(/\{country\}/g, cc)
    .replace(/\{COUNTRY\}/g, cc.toUpperCase())
    .replace(/\{session\}/g, session)
    .replace(/\{lifetime\}/g, String(life));
}

async function getState() {
  const raw = await browser.storage.local.get({
    connected: false,
    session: null,
    port: null,
    country: "",
    ipInfo: null,
    history: [],
    lastChange: null,
    config: DEFAULT_CONFIG
  });
  raw.config = normalizeConfig(raw.config);
  return raw;
}

async function setState(patch) {
  await browser.storage.local.set(patch);
}

function setActiveProxy(cfg, port, session, country) {
  active.connected = true;
  active.scheme = ["http", "https", "socks5"].includes(cfg.scheme) ? cfg.scheme : "http";
  active.host = cfg.host;
  active.port = port;
  active.authUsername = buildUsername(cfg, country, session);
  active.authPassword = cfg.password || "";
  active.bypassRules = parseBypassList(cfg.bypassList);
  hydrated = true;
}

function clearActiveProxy() {
  active.connected = false;
  active.host = "";
  active.authUsername = "";
  active.authPassword = "";
  hydrated = true;
}

async function hydrateState() {
  const st = await getState();
  currentCountry = st.country || "";
  if (st.connected && st.session && isConfigured(st.config)) {
    const port = (st.port && st.port >= st.config.portMin && st.port <= st.config.portMax)
      ? st.port
      : randPort(st.config);
    setActiveProxy(st.config, port, st.session, currentCountry);
  } else {
    clearActiveProxy();
  }
}

function ensureHydrated() {
  if (hydrated) return null;
  if (!hydratePromise) {
    hydratePromise = hydrateState().finally(() => {
      hydrated = true;
      hydratePromise = null;
    });
  }
  return hydratePromise;
}

function resolveProxy(requestInfo) {
  if (!active.connected || !active.host) {
    return { type: "direct" };
  }
  if (matchesBypass(requestInfo.url, active.bypassRules)) {
    return { type: "direct" };
  }
  if (active.scheme === "socks5") {
    const info = {
      type: "socks",
      host: active.host,
      port: active.port,
      proxyDNS: true
    };
    if (active.authUsername) {
      info.username = active.authUsername;
      info.password = active.authPassword;
    }
    return info;
  }
  return {
    type: active.scheme === "https" ? "https" : "http",
    host: active.host,
    port: active.port
  };
}

// --- Firefox Proxy Request Interceptor ---
browser.proxy.onRequest.addListener(
  (requestInfo) => {
    if (!hydrated) {
      return ensureHydrated().then(() => resolveProxy(requestInfo));
    }
    return resolveProxy(requestInfo);
  },
  { urls: ["<all_urls>"] }
);

// --- Proxy Auth (HTTP / HTTPS proxies) ---
browser.webRequest.onAuthRequired.addListener(
  async (details) => {
    if (!details.isProxy) return {};
    if (!hydrated) await ensureHydrated();
    const tries = authTries.get(details.requestId) || 0;
    authTries.set(details.requestId, tries + 1);
    if (!active.connected || !active.authUsername || tries >= 3) {
      return { cancel: true };
    }
    return {
      authCredentials: {
        username: active.authUsername,
        password: active.authPassword
      }
    };
  },
  { urls: ["<all_urls>"] },
  ["blocking"]
);

browser.webRequest.onCompleted.addListener(
  (d) => authTries.delete(d.requestId),
  { urls: ["<all_urls>"] }
);

browser.webRequest.onErrorOccurred.addListener(
  (d) => authTries.delete(d.requestId),
  { urls: ["<all_urls>"] }
);

// --- WebRTC Control ---
async function applyWebRtc(enable) {
  try {
    if (!browser.privacy || !browser.privacy.network || !browser.privacy.network.webRTCIPHandlingPolicy) {
      return false;
    }
    const value = enable ? "disable_non_proxied_udp" : "default";
    await browser.privacy.network.webRTCIPHandlingPolicy.set({ value });
    return enable;
  } catch (_) {
    return false;
  }
}

async function isWebRtcGuarded() {
  try {
    if (!browser.privacy || !browser.privacy.network || !browser.privacy.network.webRTCIPHandlingPolicy) {
      return false;
    }
    const res = await browser.privacy.network.webRTCIPHandlingPolicy.get({});
    return res && res.value === "disable_non_proxied_udp";
  } catch (_) {
    return false;
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// --- HTTPS-only 3-Source Majority-Vote IP Lookup ---
async function fetchJson(url, timeoutMs = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: "no-store", signal: ctl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function fromIpwho(j) {
  if (!j || j.success === false || !j.ip) return null;
  return {
    ip: j.ip,
    country: j.country || null,
    countryCode: j.country_code || null,
    city: j.city || null,
    region: j.region || null,
    isp: (j.connection && (j.connection.isp || j.connection.org)) || null,
    asn: (j.connection && j.connection.asn) ? "AS" + String(j.connection.asn).replace(/^AS/i, "") : null,
    timezone: (j.timezone && j.timezone.id) || null
  };
}

function fromIpinfo(j) {
  if (!j || !j.ip) return null;
  let asn = null;
  let isp = j.org || null;
  const m = isp && isp.match(/^(AS\d+)\s+(.*)$/);
  if (m) {
    asn = m[1];
    isp = m[2];
  }
  return {
    ip: j.ip,
    country: null,
    countryCode: j.country || null,
    city: j.city || null,
    region: j.region || null,
    isp,
    asn,
    timezone: j.timezone || null
  };
}

function fromGeojs(j) {
  if (!j || !j.ip) return null;
  const asnVal = j.asn ? "AS" + String(j.asn).replace(/^AS/i, "") : null;
  let isp = j.organization_name || j.organization || null;
  if (isp) {
    const m = isp.match(/^AS\d+\s+(.*)$/);
    if (m) isp = m[1];
  }
  return {
    ip: j.ip,
    country: j.country || null,
    countryCode: j.country_code || null,
    city: j.city || null,
    region: j.region || null,
    isp,
    asn: asnVal,
    timezone: j.timezone || null
  };
}

function fromHasproxy(j) {
  if (!j || !j.ip) return null;
  let asn = j.asn || null;
  if (asn && !/^AS/i.test(String(asn))) asn = "AS" + asn;
  return {
    ip: j.ip,
    country: j.country || j.countryName || null,
    countryCode: j.countryCode || j.country_code || null,
    city: j.city || null,
    region: j.region || j.regionName || null,
    isp: j.isp || j.org || j.organization || null,
    asn: asn ? String(asn) : null,
    timezone: j.timezone || null
  };
}

async function fetchIpInfo() {
  const results = (await Promise.all([
    fetchJson("https://ipwho.is/").then(fromIpwho),
    fetchJson("https://ipinfo.io/json").then(fromIpinfo),
    fetchJson("https://get.geojs.io/v1/ip/geo.json").then(fromGeojs)
  ])).filter(Boolean);

  if (!results.length) {
    const hp = fromHasproxy(await fetchJson("https://hasproxy.com/api/tools/my-ip"));
    if (hp) return hp;
    const ipify = await fetchJson("https://api.ipify.org?format=json");
    if (ipify && ipify.ip) {
      return {
        ip: ipify.ip,
        country: null,
        countryCode: null,
        city: null,
        region: null,
        isp: null,
        asn: null,
        timezone: null
      };
    }
    return null;
  }

  const count = (arr) => arr.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {});
  const top = (m) => Object.keys(m).sort((a, b) => m[b] - m[a])[0];
  const ip = top(count(results.map((r) => r.ip)));
  const same = results.filter((r) => r.ip === ip);
  const ccs = same.map((r) => r.countryCode && r.countryCode.toUpperCase()).filter(Boolean);
  const cc = ccs.length ? top(count(ccs)) : null;
  const agree = same.filter((r) => (r.countryCode || "").toUpperCase() === cc);
  const pick = (k) => {
    for (const r of agree.concat(same)) {
      if (r[k]) return r[k];
    }
    return null;
  };

  return {
    ip,
    countryCode: cc,
    country: pick("country"),
    city: pick("city"),
    region: pick("region"),
    isp: pick("isp"),
    asn: pick("asn"),
    timezone: pick("timezone"),
    sources: same.length,
    countryVotes: agree.length
  };
}

async function saveIpInfo(info) {
  const st = await getState();
  let history = st.history || [];
  if (info && info.ip && (!history[0] || history[0].ip !== info.ip)) {
    history = [
      { ip: info.ip, countryCode: info.countryCode, country: info.country, time: Date.now() },
      ...history
    ].slice(0, 10);
  }
  await setState({ ipInfo: info, history, lastChange: Date.now() });
}

// --- Connection Lifecycle ---
async function rotateIp() {
  const prev = await getState();
  const cfg = prev.config;
  if (!isConfigured(cfg)) {
    return { ok: false, needsSetup: true, errorCode: "setup_required" };
  }

  currentCountry = prev.country || "";
  const oldIp = prev.ipInfo && prev.ipInfo.ip;

  clearActiveProxy();
  await sleep(300);

  const rotatable = canRotate(cfg);
  const maxAttempts = rotatable ? 3 : 1;
  let info = null;
  let port = active.port;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const session = randSession();
    port = randPort(cfg, port);
    setActiveProxy(cfg, port, session, currentCountry);
    await applyWebRtc(cfg.webrtcGuard);
    await setState({ connected: true, session, port });

    info = await fetchIpInfo();
    const wrongCountry = info && currentCountry && info.countryCode &&
      info.countryCode.toLowerCase() !== currentCountry && attempt < maxAttempts - 1;
    const sameIp = rotatable && info && oldIp && info.ip === oldIp;
    if (info && !sameIp && !wrongCountry) break;
    if (attempt < maxAttempts - 1) {
      info = null;
      await sleep(500);
    } else if (sameIp && cfg.preset !== "custom") {
      info = null;
    }
  }

  if (!info) {
    await setState({ ipInfo: null, lastChange: Date.now() });
    return { ok: false, errorCode: "verify_failed" };
  }

  await saveIpInfo(info);
  return { ok: true, info, oldIp };
}

async function connect(forceFresh = false) {
  const st = await getState();
  const cfg = st.config;
  if (!isConfigured(cfg)) {
    return { ok: false, needsSetup: true, errorCode: "setup_required" };
  }

  currentCountry = st.country || "";
  const session = (!forceFresh && st.session) ? st.session : randSession();
  const portInRange = st.port && st.port >= cfg.portMin && st.port <= cfg.portMax;
  const port = (!forceFresh && portInRange) ? st.port : randPort(cfg, active.port);

  setActiveProxy(cfg, port, session, currentCountry);
  await applyWebRtc(cfg.webrtcGuard);
  await setState({ connected: true, session, port });

  const info = await fetchIpInfo();
  if (info) await saveIpInfo(info);
  return { ok: !!info, info, errorCode: info ? null : "connect_failed" };
}

async function disconnect() {
  clearActiveProxy();
  await applyWebRtc(false);
  await setState({ connected: false, ipInfo: null, session: null, port: null });
  return { ok: true };
}

async function saveConfig(rawCfg, shouldConnect) {
  const st = await getState();
  const cfg = normalizeConfig(rawCfg);
  await setState({ config: cfg });

  if (shouldConnect) {
    if (!isConfigured(cfg)) {
      return { ok: false, needsSetup: true, errorCode: "setup_required" };
    }
    if (st.connected) {
      return rotateIp();
    }
    return connect(true);
  }

  if (st.connected) {
    if (!isConfigured(cfg)) {
      await disconnect();
      return { ok: true, disconnected: true, config: cfg };
    }
    const session = st.session || randSession();
    const portInRange = st.port && st.port >= cfg.portMin && st.port <= cfg.portMax;
    const port = portInRange ? st.port : randPort(cfg);
    setActiveProxy(cfg, port, session, st.country || "");
    await applyWebRtc(cfg.webrtcGuard);
    await setState({ session, port });
  }

  return { ok: true, config: cfg };
}

// --- Message Router ---
browser.runtime.onMessage.addListener(async (msg) => {
  try {
    if (msg.cmd === "rotate") {
      return await rotateIp();
    }
    if (msg.cmd === "connect") {
      return await connect(false);
    }
    if (msg.cmd === "disconnect") {
      return await disconnect();
    }
    if (msg.cmd === "saveConfig") {
      return await saveConfig(msg.config, !!msg.connect);
    }
    if (msg.cmd === "setCountry") {
      currentCountry = (msg.country || "").toLowerCase();
      await setState({ country: currentCountry });
      const st = await getState();
      return st.connected ? await rotateIp() : { ok: true, idle: true };
    }
    if (msg.cmd === "status") {
      const st = await getState();
      const webrtcActive = st.connected && st.config.webrtcGuard && (await isWebRtcGuarded());
      return {
        ok: true,
        ...st,
        configured: isConfigured(st.config),
        webrtcActive,
        browser: "firefox"
      };
    }
    if (msg.cmd === "checkip") {
      const info = await fetchIpInfo();
      if (info) await saveIpInfo(info);
      return { ok: !!info, info };
    }
    return { ok: false, errorCode: "unknown_cmd" };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
});

// Restore previous state on startup / wake
ensureHydrated();
browser.runtime.onStartup.addListener(async () => {
  await hydrateState();
  const st = await getState();
  if (st.connected && isConfigured(st.config)) {
    await applyWebRtc(st.config.webrtcGuard);
  }
});
