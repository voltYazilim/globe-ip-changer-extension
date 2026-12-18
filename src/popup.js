// HasProxy Globe IP Changer — Popup Controller (DOM-only, EN/TR Bilingual)

const $ = (id) => document.getElementById(id);

const extApi = (typeof browser !== "undefined" && browser.runtime && browser.runtime.sendMessage)
  ? browser
  : (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage ? chrome : null);

const SVG_NS = "http://www.w3.org/2000/svg";

function makeSvg(w, h, attrs, children) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  for (const [k, v] of Object.entries(attrs || {})) svg.setAttribute(k, String(v));
  for (const [tag, cAttrs] of children) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(cAttrs)) el.setAttribute(k, String(v));
    svg.appendChild(el);
  }
  return svg;
}

function createGlobeSvg() {
  return makeSvg(16, 16, { "stroke-width": "1.8" }, [
    ["circle", { cx: "12", cy: "12", r: "9" }],
    ["path", { d: "M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" }]
  ]);
}

function createCopySvg() {
  return makeSvg(13, 13, { "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }, [
    ["rect", { x: "9", y: "9", width: "12", height: "12", rx: "2.5" }],
    ["path", { d: "M5 15V5a2 2 0 0 1 2-2h10" }]
  ]);
}

function createCheckSvg() {
  return makeSvg(13, 13, { "stroke-width": "2.6", "stroke-linecap": "round", "stroke-linejoin": "round" }, [
    ["path", { d: "M5 12l5 5L20 7" }]
  ]);
}

function createEyeSvg(visible) {
  if (visible) {
    return makeSvg(15, 15, { "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }, [
      ["path", { d: "M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.4 0-10-7-10-7a21.8 21.8 0 0 1 5.06-5.94" }],
      ["path", { d: "M9.9 4.24A9.12 9.12 0 0 1 12 4c6.4 0 10 7 10 7a21.7 21.7 0 0 1-2.16 3.19" }],
      ["path", { d: "M14.12 14.12a3 3 0 1 1-4.24-4.24" }],
      ["line", { x1: "1", y1: "1", x2: "23", y2: "23" }]
    ]);
  }
  return makeSvg(15, 15, { "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }, [
    ["path", { d: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" }],
    ["circle", { cx: "12", cy: "12", r: "3" }]
  ]);
}

// --- i18n (Default EN; auto-detects Turkish when navigator.language starts with "tr") ---
const STRINGS = {
  en: {
    stateOff: "Off",
    stateOn: "Connected",
    stateSetup: "Setup",
    stateConnecting: "Connecting",
    stateRotating: "Rotating",
    stateDisconnecting: "Stopping",
    stateFetching: "Fetching",
    ipDisconnected: "Disconnected",
    ipReading: "Reading IP",
    ipSetup: "Setup Required",
    subDisconnected: "Press power to connect",
    subSetup: "Configure proxy in Settings",
    lblAsn: "ASN",
    lblTz: "Timezone",
    lblIsp: "ISP",
    lblSession: "Session",
    lblExit: "Exit country",
    randomShort: "Random",
    randomFull: "Random country",
    btnNewIp: "New IP",
    btnFetching: "Fetching",
    tipHistory: "Recent IPs",
    tipSettings: "Settings",
    tipCopy: "Copy IP",
    tipToggle: "Connect / Disconnect",
    tipClose: "Close",
    searchPlaceholder: "Country name or code: us, de, tr",
    noResults: "No matching countries",
    histTitle: "Recent IPs",
    histEmpty: "No IP history yet. New IPs will appear here as you switch.",
    lifeExpired: "expired",
    statusSetupPrompt: "Configure your proxy credentials to connect.",
    statusConnecting: "Connecting to proxy...",
    statusConnected: (loc) => `Connected: ${loc}`,
    statusConnectFail: "Could not verify proxy connection. Check credentials & retry.",
    statusDisconnected: "Disconnected. Using your direct IP.",
    statusRotating: "Fetching a fresh IP...",
    statusRotatingCountry: (name) => `Fetching a fresh IP from ${name}...`,
    statusRotated: (loc) => `New IP active: ${loc}`,
    statusRotateFail: "Could not verify new IP. Check proxy limits and retry.",
    statusCountryIdle: (name) => `Exit set to ${name}. Applies when connected.`,
    statusCopied: "IP copied to clipboard",
    statusSaved: "Settings saved",
    cfgTitle: "Proxy Settings",
    lblPreset: "Provider Preset",
    presetRes: "HasProxy Residential",
    presetPrem: "HasProxy Premium",
    presetCustom: "Custom Proxy",
    lblHost: "Proxy Host",
    lblScheme: "Scheme",
    lblPortMin: "Port Min",
    lblPortMax: "Port Max",
    portRangeHint: "Equal = fixed port; range rotates port on every IP change.",
    socksHint: "Chrome SOCKS5 supports IP-whitelist auth; use HTTP for username/password.",
    lblUser: "Proxy Username",
    lblUserCustom: "Username or Template",
    lblOptional: "optional",
    phUser: "Your proxy username",
    phUserCustom: "user or {user}-country-{country}-session-{session}",
    tplHint: "Supports: {user}, {country}, {COUNTRY}, {session}, {lifetime}",
    lblUserBase: "Base User ({user})",
    phUserBase: "Account username for {user}",
    lblPass: "Password",
    phPass: "Your proxy password",
    phPassCustom: "Optional for IP-whitelisted proxies",
    lblLifetime: "Session Lifetime",
    lblWebrtc: "WebRTC Leak Guard",
    lblWebrtcSub: "Disable non-proxied UDP while connected",
    lblBypass: "Bypass List",
    lblLang: "Language",
    langAuto: "Auto",
    btnSave: "Save",
    btnSaveConnect: "Save & Connect",
    ctaPrefix: "Need residential proxies?",
    ctaLink: "Get credentials at HasProxy",
    errNeedCreds: "Enter both proxy username and password.",
    errNeedHost: "Enter a valid proxy host and port.",
    portsLabel: "Ports",
    portLabel: "Port",
    lifeLabels: { 5: "5m", 10: "10m", 30: "30m", 60: "60m", 1440: "24h" },
    timeLocale: "en-US"
  },
  tr: {
    stateOff: "Kapalı",
    stateOn: "Bağlı",
    stateSetup: "Kurulum",
    stateConnecting: "Bağlanıyor",
    stateRotating: "Değişiyor",
    stateDisconnecting: "Kesiliyor",
    stateFetching: "Alınıyor",
    ipDisconnected: "Bağlı değil",
    ipReading: "IP okunuyor",
    ipSetup: "Kurulum Gerekli",
    subDisconnected: "Bağlanmak için güç düğmesine bas",
    subSetup: "Ayarlar'dan proxy yapılandır",
    lblAsn: "ASN",
    lblTz: "Saat dilimi",
    lblIsp: "Operatör",
    lblSession: "Oturum",
    lblExit: "Çıkış ülkesi",
    randomShort: "Rastgele",
    randomFull: "Rastgele ülke",
    btnNewIp: "Yeni IP",
    btnFetching: "Alınıyor",
    tipHistory: "Son IP'ler",
    tipSettings: "Ayarlar",
    tipCopy: "IP'yi kopyala",
    tipToggle: "Bağlan / Kes",
    tipClose: "Kapat",
    searchPlaceholder: "Ülke adı veya kodu: tr, de, us",
    noResults: "Sonuç bulunamadı",
    histTitle: "Son IP'ler",
    histEmpty: "Henüz IP değiştirilmedi. Yeni IP aldıkça burada listelenir.",
    lifeExpired: "doldu",
    statusSetupPrompt: "Bağlanmak için proxy bilgilerini girin.",
    statusConnecting: "Proxy'ye bağlanılıyor...",
    statusConnected: (loc) => `Bağlandı: ${loc}`,
    statusConnectFail: "Bağlantı doğrulanamadı. Bilgileri kontrol edip tekrar dene.",
    statusDisconnected: "Bağlantı kesildi. Gerçek IP'in kullanılıyor.",
    statusRotating: "Yeni IP alınıyor...",
    statusRotatingCountry: (name) => `${name} çıkışlı yeni IP alınıyor...`,
    statusRotated: (loc) => `Yeni IP alındı: ${loc}`,
    statusRotateFail: "Yeni IP doğrulanamadı. Bağlantı ve limitini kontrol et.",
    statusCountryIdle: (name) => `Çıkış ülkesi ${name}. Bağlanınca uygulanır.`,
    statusCopied: "IP panoya kopyalandı",
    statusSaved: "Ayarlar kaydedildi",
    cfgTitle: "Proxy Ayarları",
    lblPreset: "Sağlayıcı Profili",
    presetRes: "HasProxy Residential",
    presetPrem: "HasProxy Premium",
    presetCustom: "Özel Proxy",
    lblHost: "Proxy Sunucusu",
    lblScheme: "Protokol",
    lblPortMin: "Min Port",
    lblPortMax: "Maks Port",
    portRangeHint: "Eşit = sabit port; aralık her IP değişiminde port döndürür.",
    socksHint: "Chrome SOCKS5 yalnızca IP izin listesini destekler; şifreli giriş için HTTP seçin.",
    lblUser: "Proxy Kullanıcı Adı",
    lblUserCustom: "Kullanıcı Adı veya Şablon",
    lblOptional: "isteğe bağlı",
    phUser: "Proxy kullanıcı adınız",
    phUserCustom: "kullanıcı veya {user}-country-{country}-session-{session}",
    tplHint: "Değişkenler: {user}, {country}, {COUNTRY}, {session}, {lifetime}",
    lblUserBase: "Ana Kullanıcı ({user})",
    phUserBase: "{user} için hesap kullanıcı adı",
    lblPass: "Şifre",
    phPass: "Proxy şifreniz",
    phPassCustom: "IP izin listeli proxylerde boş bırakılabilir",
    lblLifetime: "Oturum Süresi",
    lblWebrtc: "WebRTC Sızıntı Koruması",
    lblWebrtcSub: "Bağlıyken proxy dışı UDP trafiğini engelle",
    lblBypass: "Atlama Listesi (Bypass)",
    lblLang: "Dil",
    langAuto: "Otomatik",
    btnSave: "Kaydet",
    btnSaveConnect: "Kaydet ve Bağlan",
    ctaPrefix: "Residential proxy mi lazım?",
    ctaLink: "HasProxy'den bilgi al",
    errNeedCreds: "Proxy kullanıcı adı ve şifresini girin.",
    errNeedHost: "Geçerli bir proxy sunucusu ve port girin.",
    portsLabel: "Port",
    portLabel: "Port",
    lifeLabels: { 5: "5dk", 10: "10dk", 30: "30dk", 60: "60dk", 1440: "24sa" },
    timeLocale: "tr-TR"
  }
};

function resolveLang(pref) {
  if (pref === "en" || pref === "tr") return pref;
  const nav = (navigator.language || "en").toLowerCase();
  return nav.startsWith("tr") ? "tr" : "en";
}

let activeLang = resolveLang("auto");
function tr() {
  return STRINGS[activeLang] || STRINGS.en;
}

// --- Countries (200+ ISO 3166-1 alpha-2) ---
const COUNTRY_CODES = (
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ " +
  "CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ " +
  "NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ " +
  "UA UG US UY UZ VA VC VE VG VI VN VU WS XK YE YT ZA ZM ZW"
).split(" ");

// Bilingual search aliases (English + Turkish)
const ALIASES = {
  gb: "uk britain england united kingdom great britain ingiltere britanya birlesik krallik",
  us: "usa america united states amerika abd birlesik devletler",
  ae: "uae dubai emirates abu dhabi bae birlesik arap emirlikleri",
  nl: "holland netherlands dutch hollanda",
  kr: "south korea korea guney kore kore",
  cz: "czechia czech republic cekya cek",
  de: "germany deutschland almanya",
  ru: "russia rusya",
  tr: "turkey turkiye",
  fr: "france fransa",
  es: "spain ispanya",
  it: "italy italya",
  jp: "japan japonya",
  cn: "china cin",
  br: "brazil brezilya",
  ca: "canada kanada",
  au: "australia avustralya",
  ch: "switzerland isvicre",
  se: "sweden isvec",
  no: "norway norvec",
  pl: "poland polonya",
  gr: "greece yunanistan",
  in: "india hindistan",
  sg: "singapore singapur",
  hk: "hong kong",
  tw: "taiwan tayvan",
  mx: "mexico meksika",
  za: "south africa guney afrika",
  ua: "ukraine ukrayna",
  ro: "romania romanya",
  bg: "bulgaria bulgaristan",
  at: "austria avusturya",
  be: "belgium belcika",
  dk: "denmark danimarka",
  fi: "finland finlandiya",
  ie: "ireland irlanda",
  pt: "portugal portekiz",
  il: "israel israil",
  sa: "saudi arabia suudi arabistan",
  eg: "egypt misir",
  id: "indonesia endonezya",
  th: "thailand tayland",
  vn: "vietnam",
  ph: "philippines filipinler",
  my: "malaysia malezya",
  nz: "new zealand yeni zelanda",
  ar: "argentina arjantin",
  cl: "chile sili",
  co: "colombia kolombiya"
};

let regionNames = null;
let COUNTRIES = [];

function rebuildCountryCatalog(lang) {
  try {
    regionNames = new Intl.DisplayNames([lang], { type: "region" });
  } catch (_) {
    regionNames = null;
  }
  COUNTRIES = COUNTRY_CODES
    .map((cc) => {
      const alias = ALIASES[cc.toLowerCase()] || "";
      return {
        cc: cc.toLowerCase(),
        name: nameOf(cc),
        alias,
        aliasWords: alias ? alias.split(" ") : []
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}

function nameOf(cc, fallback) {
  if (!cc) return fallback || "—";
  try {
    return (regionNames && regionNames.of(cc.toUpperCase())) || fallback || cc.toUpperCase();
  } catch (_) {
    return fallback || cc.toUpperCase();
  }
}

rebuildCountryCatalog(activeLang);

function flag(cc, w = 22) {
  const h = Math.round(w * 0.72);
  if (!cc) {
    const g = document.createElement("span");
    g.className = "globe-ic";
    g.appendChild(createGlobeSvg());
    return g;
  }
  const chip = () => {
    const s = document.createElement("span");
    s.className = "cc-chip";
    s.style.width = w + "px";
    s.style.height = h + "px";
    s.textContent = cc.toUpperCase();
    return s;
  };
  const img = new Image(w, h);
  img.className = "flag";
  img.alt = cc.toUpperCase();
  img.loading = "lazy";
  img.src = `https://flagcdn.com/w40/${cc.toLowerCase()}.png`;
  img.onerror = () => img.replaceWith(chip());
  return img;
}

function setFlag(el, cc, w) {
  el.replaceChildren(flag(cc, w));
}

// --- 3D Dotted Rotating Globe ---
const Globe = (() => {
  const cv = $("globe");
  const ctx = cv.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  let W, H, R, CX, CY;

  function size() {
    W = cv.clientWidth || 340;
    H = cv.clientHeight || 246;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W, H) * 0.43;
    CX = W / 2;
    CY = H / 2 + 2;
  }
  size();

  const rad = Math.PI / 180;
  const pts = [];
  for (let k = 0; k < LAND_DOTS.length; k += 2) {
    const la = LAND_DOTS[k] * rad;
    const lo = LAND_DOTS[k + 1] * rad;
    pts.push([Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]);
  }
  const vec = (lat, lon) => [
    Math.cos(lat * rad) * Math.sin(lon * rad),
    Math.sin(lat * rad),
    Math.cos(lat * rad) * Math.cos(lon * rad)
  ];

  let rotLon = -20;
  let rotLat = 18;
  let target = null;
  let on = false;
  let busy = false;
  let marker = null;
  let arc = null;
  let t = 0;

  function project(v) {
    const cl = Math.cos(-rotLon * rad);
    const sl = Math.sin(-rotLon * rad);
    const x = v[0] * cl + v[2] * sl;
    const z = -v[0] * sl + v[2] * cl;
    const y = v[1];
    const ca = Math.cos(rotLat * rad);
    const sa = Math.sin(rotLat * rad);
    const y2 = y * ca - z * sa;
    const z2 = y * sa + z * ca;
    return [CX + x * R, CY - y2 * R, z2];
  }

  function slerp(a, b, f) {
    const d = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
    if (d < 1e-4) return a;
    const s = Math.sin(d);
    const wa = Math.sin((1 - f) * d) / s;
    const wb = Math.sin(f * d) / s;
    return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb];
  }

  function frame(now) {
    t = now / 1000;
    if (target) {
      const d = ((target.lon - rotLon + 540) % 360) - 180;
      rotLon += d * 0.06;
      rotLat += (target.lat - rotLat) * 0.06;
      if (Math.abs(d) < 0.05 && Math.abs(target.lat - rotLat) < 0.05) target = null;
    } else {
      rotLon += busy ? 1.6 : on ? 0.05 : 0.12;
    }

    ctx.clearRect(0, 0, W, H);

    // atmosphere glow
    const g = ctx.createRadialGradient(CX, CY, R * 0.92, CX, CY, R * 1.28);
    g.addColorStop(0, on ? "rgba(79,243,255,.30)" : "rgba(124,140,255,.20)");
    g.addColorStop(1, "rgba(79,243,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(CX, CY, R * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // sphere body
    const body = ctx.createRadialGradient(CX - R * 0.35, CY - R * 0.45, R * 0.1, CX, CY, R);
    body.addColorStop(0, "#1b2366");
    body.addColorStop(1, "#060821");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = on ? "rgba(79,243,255,.45)" : "rgba(160,175,255,.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, Math.PI * 2);
    ctx.stroke();

    // landmass dots
    for (const v of pts) {
      const [x, y, z] = project(v);
      if (z <= 0) continue;
      const a = 0.18 + z * 0.75;
      ctx.fillStyle = on ? `rgba(130,235,255,${a})` : `rgba(150,160,230,${a * 0.8})`;
      ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
    }

    // pink-to-cyan flight arc
    if (arc) {
      const age = t - arc.t0;
      const A = vec(arc.from[0], arc.from[1]);
      const B = vec(arc.to[0], arc.to[1]);
      const head = Math.min(1, age / 1.1);
      const tail = Math.max(0, (age - 1.4) / 0.9);
      if (tail >= 1) {
        arc = null;
      } else {
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        const N = 48;
        let last = null;
        for (let k = 0; k <= N; k++) {
          const f = tail + (head - tail) * (k / N);
          const v = slerp(A, B, f);
          const lift = 1 + Math.sin(f * Math.PI) * 0.22;
          const p = project([v[0] * lift, v[1] * lift, v[2] * lift]);
          if (last && (p[2] > -0.15 || last[2] > -0.15)) {
            ctx.strokeStyle = `rgba(${Math.round(255 - 176 * f)},${Math.round(79 + 164 * f)},${Math.round(216 + 39 * f)},${0.35 + 0.65 * (k / N)})`;
            ctx.beginPath();
            ctx.moveTo(last[0], last[1]);
            ctx.lineTo(p[0], p[1]);
            ctx.stroke();
          }
          last = p;
        }
      }
    }

    // pulsing cyan beacon
    if (marker && on) {
      const [x, y, z] = project(vec(marker[0], marker[1]));
      if (z > 0) {
        const ph = (t % 1.8) / 1.8;
        ctx.strokeStyle = `rgba(79,243,255,${1 - ph})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 4 + ph * 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.shadowColor = "#4ff3ff";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(x, y, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    // specular highlight
    const sh = ctx.createRadialGradient(CX - R * 0.4, CY - R * 0.55, 0, CX - R * 0.4, CY - R * 0.55, R * 0.9);
    sh.addColorStop(0, "rgba(255,255,255,.10)");
    sh.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, Math.PI * 2);
    ctx.fill();

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    setOn(v) { on = v; },
    setBusy(v) { busy = v; if (v) target = null; },
    focus(cc) {
      const c = cc && CENTROIDS[cc.toLowerCase()];
      if (!c) return;
      if (marker && (marker[0] !== c[0] || marker[1] !== c[1])) {
        arc = { from: marker, to: c, t0: t };
      }
      marker = c;
      target = { lon: c[1], lat: Math.max(-35, Math.min(45, c[0])) };
    },
    clear() { marker = null; arc = null; }
  };
})();

// --- State ---
const PRESET_META = {
  hasproxy_res: { host: "p1.hasproxy.com", portMin: 10001, portMax: 10500 },
  hasproxy_premium: { host: "rs.hasproxy.com", portMin: 8082, portMax: 8082 }
};

let state = {};
let busy = false;
let lastIp = null;
let browserKind = typeof browser !== "undefined" ? "firefox" : "chrome";
let draftScheme = "http";
let draftLifetime = 10;
let draftLang = "auto";
let passVisible = false;

function send(cmd, extra) {
  if (!extApi) return Promise.resolve({ ok: false, errorCode: "no_runtime" });
  return extApi.runtime.sendMessage({ cmd, ...extra });
}

function getConfig() {
  return (state && state.config) || {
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
}

function isConfiguredLocal(cfg) {
  if (!cfg || !cfg.host) return false;
  if (cfg.preset === "hasproxy_res" || cfg.preset === "hasproxy_premium") {
    return Boolean(cfg.username && cfg.password);
  }
  return Number(cfg.portMin) >= 1 && Number(cfg.portMin) <= 65535;
}

function applyI18n(langPref) {
  const next = resolveLang(langPref);
  const changed = next !== activeLang;
  activeLang = next;
  if (changed) rebuildCountryCatalog(activeLang);
  document.documentElement.lang = activeLang;

  const s = tr();
  $("openHist").title = s.tipHistory;
  $("openHist").setAttribute("aria-label", s.tipHistory);
  $("openSettings").title = s.tipSettings;
  $("openSettings").setAttribute("aria-label", s.tipSettings);
  $("copy").title = s.tipCopy;
  $("copy").setAttribute("aria-label", s.tipCopy);
  $("toggle").title = s.tipToggle;
  $("toggle").setAttribute("aria-label", s.tipToggle);
  $("closeSheet").setAttribute("aria-label", s.tipClose);
  $("closeHist").setAttribute("aria-label", s.tipClose);
  $("closeSettings").setAttribute("aria-label", s.tipClose);

  $("lblAsn").textContent = s.lblAsn;
  $("lblTz").textContent = s.lblTz;
  $("lblIsp").textContent = s.lblIsp;
  $("lblSession").textContent = s.lblSession;
  $("lblExit").textContent = s.lblExit;
  if (!busy) $("rotateTxt").textContent = s.btnNewIp;

  $("q").placeholder = s.searchPlaceholder;
  $("histTitle").textContent = s.histTitle;

  $("cfgTitle").textContent = s.cfgTitle;
  $("lblPreset").textContent = s.lblPreset;
  const opts = $("cfgPreset").options;
  if (opts.length >= 3) {
    opts[0].textContent = s.presetRes;
    opts[1].textContent = s.presetPrem;
    opts[2].textContent = s.presetCustom;
  }
  $("lblHost").textContent = s.lblHost;
  $("lblScheme").textContent = s.lblScheme;
  $("lblPortMin").textContent = s.lblPortMin;
  $("lblPortMax").textContent = s.lblPortMax;
  $("portRangeHint").textContent = s.portRangeHint;
  $("socksHint").textContent = s.socksHint;
  $("tplHint").textContent = s.tplHint;
  $("lblUserBase").textContent = s.lblUserBase;
  $("cfgUserBase").placeholder = s.phUserBase;
  $("lblPass").textContent = s.lblPass;
  $("lblLifetime").textContent = s.lblLifetime;
  $("lblWebrtc").textContent = s.lblWebrtc;
  $("lblWebrtcSub").textContent = s.lblWebrtcSub;
  $("lblBypass").textContent = s.lblBypass;
  $("lblLang").textContent = s.lblLang;
  $("saveCfg").textContent = s.btnSave;
  $("saveConnectCfg").textContent = s.btnSaveConnect;
  $("ctaPrefix").textContent = s.ctaPrefix;
  $("ctaLink").textContent = s.ctaLink;

  for (const btn of $("lifeSeg").querySelectorAll("button")) {
    const m = Number(btn.dataset.life);
    if (s.lifeLabels[m]) btn.textContent = s.lifeLabels[m];
  }
  const autoLangBtn = $("langSeg").querySelector('button[data-lang="auto"]');
  if (autoLangBtn) autoLangBtn.textContent = s.langAuto;

  updatePresetFieldsUI();
}

function setStatus(text, cls = "") {
  $("status").textContent = text;
  $("status").className = "status" + (cls ? " " + cls : "");
}

function setBusy(on, label) {
  const s = tr();
  busy = on;
  document.body.classList.toggle("busy", on);
  Globe.setBusy(on);
  $("rotate").disabled = on;
  $("toggle").disabled = on;
  $("picker").disabled = on;
  $("rotateTxt").textContent = on ? s.btnFetching : s.btnNewIp;
  if (on) {
    $("stateTxt").textContent = label || s.stateConnecting;
    scrambleStart();
  } else {
    scrambleStop();
  }
}

// Cyberpunk IP scramble reveal
let scrambleTimer = null;
function scrambleStart() {
  const el = $("ip");
  el.classList.remove("off");
  el.classList.add("scramble");
  const len = (lastIp || "000.000.000.000").length;
  clearInterval(scrambleTimer);
  scrambleTimer = setInterval(() => {
    let out = "";
    for (let k = 0; k < len; k++) {
      out += (lastIp && lastIp[k] === ".") ? "." : Math.floor(Math.random() * 10);
    }
    el.textContent = out;
  }, 55);
}

function scrambleStop() {
  clearInterval(scrambleTimer);
  scrambleTimer = null;
  $("ip").classList.remove("scramble");
}

function revealIp(ip) {
  const el = $("ip");
  el.classList.remove("off");
  let k = 0;
  const step = () => {
    let out = ip.slice(0, k);
    for (let n = k; n < ip.length; n++) {
      out += ip[n] === "." ? "." : Math.floor(Math.random() * 10);
    }
    el.textContent = out;
    if (k++ < ip.length) setTimeout(step, 32);
  };
  step();
}

function render(st) {
  state = st;
  if (st.browser) browserKind = st.browser;
  const cfg = getConfig();
  applyI18n(cfg.lang);

  const s = tr();
  const configured = typeof st.configured === "boolean" ? st.configured : isConfiguredLocal(cfg);
  const on = !!st.connected;
  const i = st.ipInfo || {};

  document.body.classList.toggle("on", on);
  document.body.classList.toggle("setup", !configured && !on);
  Globe.setOn(on);

  if (!busy) {
    $("stateTxt").textContent = on ? s.stateOn : (configured ? s.stateOff : s.stateSetup);
  }

  const webrtcActive = typeof st.webrtcActive === "boolean"
    ? st.webrtcActive
    : (on && cfg.webrtcGuard !== false);
  $("webrtcBadge").hidden = !webrtcActive;

  const ipEl = $("ip");
  if (i.ip) {
    if (i.ip !== lastIp || ipEl.classList.contains("off")) revealIp(i.ip);
    Globe.focus(i.countryCode);
  } else if (!busy) {
    ipEl.classList.add("off");
    ipEl.textContent = on ? s.ipReading : (configured ? s.ipDisconnected : s.ipSetup);
    if (!on) Globe.clear();
  }
  lastIp = i.ip || null;
  $("copy").hidden = !i.ip;

  const countryEl = $("country");
  countryEl.classList.toggle("linkish", !on && !configured);
  if (i.ip) {
    setFlag($("locFlag"), i.countryCode, 20);
    countryEl.textContent = nameOf(i.countryCode, i.country);
    $("city").textContent = [i.city, i.region]
      .filter(Boolean)
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .join(", ");
  } else {
    $("locFlag").replaceChildren();
    countryEl.textContent = on ? "" : (configured ? s.subDisconnected : s.subSetup);
    $("city").textContent = "";
  }

  $("asn").textContent = i.asn || "—";
  $("tz").textContent = i.timezone ? i.timezone.replace(/_/g, " ") : "—";
  $("isp").textContent = i.isp || "—";
  $("session").textContent = on && st.session ? st.session : "—";

  const sel = st.country || "";
  setFlag($("pickFlag"), sel, 24);
  $("pickName").textContent = sel ? nameOf(sel) : s.randomShort;

  renderHistory(st.history || [], i.ip);
  updateLife();
}

function renderHistory(hist, current) {
  const s = tr();
  const list = $("histList");
  list.replaceChildren();
  if (!hist.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = s.histEmpty;
    list.appendChild(empty);
    return;
  }
  for (const h of hist) {
    const row = document.createElement("div");
    row.className = "hrow" + (h.ip === current ? " now" : "");
    row.appendChild(flag(h.countryCode, 22));
    const ip = document.createElement("span");
    ip.className = "hip";
    ip.textContent = h.ip;
    const c = document.createElement("span");
    c.className = "hc";
    c.textContent = h.countryCode ? nameOf(h.countryCode, h.country) : "";
    const t = document.createElement("span");
    t.className = "ht";
    t.textContent = new Date(h.time).toLocaleTimeString(s.timeLocale, { hour: "2-digit", minute: "2-digit" });
    row.append(ip, c, t);
    list.appendChild(row);
  }
}

function updateLife() {
  const s = tr();
  const on = state.connected && state.ipInfo && state.lastChange;
  if (!on) {
    $("lifeTxt").textContent = "—";
    $("lifeBar").style.width = "0";
    return;
  }
  const lifeMin = Number(getConfig().lifetimeMin) || 10;
  const total = lifeMin * 60000;
  const left = Math.max(0, total - (Date.now() - state.lastChange));
  if (!left) {
    $("lifeTxt").textContent = s.lifeExpired;
    $("lifeBar").style.width = "0";
    return;
  }
  const hrs = Math.floor(left / 3600000);
  const mins = Math.floor((left % 3600000) / 60000);
  const secs = Math.floor((left % 60000) / 1000);
  $("lifeTxt").textContent = hrs > 0
    ? `${hrs}h ${String(mins).padStart(2, "0")}m`
    : `${mins}:${String(secs).padStart(2, "0")}`;
  $("lifeBar").style.width = ((left / total) * 100) + "%";
}
setInterval(updateLife, 1000);

async function refresh() {
  const st = await send("status");
  if (st && st.ok) render(st);
}

function describe(info) {
  if (!info) return "";
  const cn = nameOf(info.countryCode, info.country);
  return [cn, info.city].filter((x) => x && x !== "—").join(", ");
}

function ensureConfiguredOrOpenSettings() {
  const cfg = getConfig();
  const configured = typeof state.configured === "boolean" ? state.configured : isConfiguredLocal(cfg);
  if (!configured) {
    openSettings(tr().statusSetupPrompt);
    return false;
  }
  return true;
}

// --- Primary Actions ---
async function doRotate() {
  if (busy) return;
  if (!ensureConfiguredOrOpenSettings()) return;
  const s = tr();
  setBusy(true, s.stateRotating);
  setStatus(state.country ? s.statusRotatingCountry(nameOf(state.country)) : s.statusRotating);
  const r = await send("rotate");
  setBusy(false);
  if (r && r.needsSetup) {
    openSettings(s.statusSetupPrompt);
  } else if (r && r.ok) {
    setStatus(s.statusRotated(describe(r.info)), "ok");
  } else {
    setStatus((r && r.error) || s.statusRotateFail, "err");
  }
  refresh();
}

$("rotate").addEventListener("click", doRotate);

$("toggle").addEventListener("click", async () => {
  if (busy) return;
  const s = tr();
  if (state.connected) {
    setBusy(true, s.stateDisconnecting);
    await send("disconnect");
    setBusy(false);
    setStatus(s.statusDisconnected);
    refresh();
    return;
  }
  if (!ensureConfiguredOrOpenSettings()) return;
  setBusy(true, s.stateConnecting);
  setStatus(s.statusConnecting);
  const r = await send("connect");
  setBusy(false);
  if (r && r.needsSetup) {
    openSettings(s.statusSetupPrompt);
  } else if (r && r.ok) {
    setStatus(s.statusConnected(describe(r.info)), "ok");
  } else {
    setStatus((r && r.error) || s.statusConnectFail, "err");
  }
  refresh();
});

$("country").addEventListener("click", () => {
  if ($("country").classList.contains("linkish")) {
    openSettings(tr().statusSetupPrompt);
  }
});

$("copy").addEventListener("click", async () => {
  const ip = state.ipInfo && state.ipInfo.ip;
  if (!ip) return;
  await navigator.clipboard.writeText(ip);
  const b = $("copy");
  b.classList.add("done");
  b.replaceChildren(createCheckSvg());
  setStatus(tr().statusCopied, "ok");
  setTimeout(() => {
    b.classList.remove("done");
    b.replaceChildren(createCopySvg());
  }, 1200);
});

// --- Sheets ---
function openPanel(id) { $(id).classList.add("open"); }
function closePanel(id) { $(id).classList.remove("open"); }

$("openHist").addEventListener("click", () => openPanel("histSheet"));
$("closeHist").addEventListener("click", () => closePanel("histSheet"));
$("openSettings").addEventListener("click", () => openSettings());
$("closeSettings").addEventListener("click", () => {
  closePanel("settingsSheet");
  refresh();
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if ($("settingsSheet").classList.contains("open")) { closePanel("settingsSheet"); refresh(); }
  else if ($("histSheet").classList.contains("open")) closePanel("histSheet");
  else if ($("sheet").classList.contains("open")) closePanel("sheet");
});

// --- Country Picker ---
let kbIndex = -1;

function fold(s) {
  return String(s || "")
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");
}

function renderList() {
  const s = tr();
  const q = fold($("q").value.trim());
  const cur = state.country || "";
  const list = $("list");
  list.replaceChildren();
  kbIndex = -1;

  const make = (cc, name) => {
    const b = document.createElement("button");
    b.className = "opt" + (cc === cur ? " sel" : "");
    b.dataset.cc = cc;
    b.appendChild(flag(cc, 22));
    const n = document.createElement("span");
    n.className = "n";
    n.textContent = name;
    b.appendChild(n);
    if (cc) {
      const c = document.createElement("span");
      c.className = "c";
      c.textContent = cc.toUpperCase();
      b.appendChild(c);
    }
    b.addEventListener("click", () => pickCountry(cc));
    return b;
  };

  if (!q) {
    list.appendChild(make("", s.randomFull));
    if (cur) list.appendChild(make(cur, nameOf(cur)));
    const sep = document.createElement("div");
    sep.className = "sep";
    list.appendChild(sep);
  }

  const short = q.length <= 2;
  const match = (c) => {
    if (!q) return true;
    if (short) return c.cc.startsWith(q) || fold(c.name).startsWith(q) || c.aliasWords.includes(q);
    return fold(c.name).includes(q) || c.alias.includes(q);
  };
  const rank = (c) =>
    c.cc === q ? 0
      : c.aliasWords.includes(q) ? 1
      : (c.cc.startsWith(q) && short) ? 2
      : fold(c.name).startsWith(q) ? 3
      : 4;

  const hits = COUNTRIES.filter(match);
  if (q) hits.sort((a, b) => rank(a) - rank(b));
  for (const c of hits) list.appendChild(make(c.cc, c.name));

  if (!hits.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = s.noResults;
    list.appendChild(empty);
  }
}

function openSheet() {
  $("q").value = "";
  renderList();
  openPanel("sheet");
  setTimeout(() => $("q").focus(), 60);
}

function closeSheet() {
  closePanel("sheet");
}

async function pickCountry(cc) {
  closeSheet();
  if (cc === (state.country || "")) return;
  const s = tr();
  const label = cc ? nameOf(cc) : s.randomFull;
  setFlag($("pickFlag"), cc, 24);
  $("pickName").textContent = cc ? label : s.randomShort;
  if (state.connected) {
    setBusy(true, s.stateFetching);
    setStatus(cc ? s.statusRotatingCountry(label) : s.statusRotating);
  }
  const r = await send("setCountry", { country: cc });
  setBusy(false);
  if (r && r.idle) setStatus(s.statusCountryIdle(label));
  else if (r && r.ok) setStatus(s.statusRotated(describe(r.info)), "ok");
  else setStatus((r && r.error) || s.statusRotateFail, "err");
  refresh();
}

$("picker").addEventListener("click", openSheet);
$("closeSheet").addEventListener("click", closeSheet);
$("q").addEventListener("input", renderList);
$("q").addEventListener("keydown", (e) => {
  const opts = [...$("list").querySelectorAll(".opt")];
  if (e.key === "Escape") { e.preventDefault(); closeSheet(); return; }
  if (!opts.length) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    kbIndex = (kbIndex + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
    opts.forEach((o, k) => o.classList.toggle("kb", k === kbIndex));
    opts[kbIndex].scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter") {
    e.preventDefault();
    pickCountry(opts[Math.max(0, kbIndex)].dataset.cc);
  }
});

// --- Settings Sheet Logic ---
function showCfgErr(msg) {
  const el = $("cfgErr");
  if (!msg) {
    el.hidden = true;
    el.textContent = "";
  } else {
    el.hidden = false;
    el.textContent = msg;
  }
}

function updateSocksHint() {
  const preset = $("cfgPreset").value;
  const scheme = preset === "custom" ? $("cfgScheme").value : draftScheme;
  const isChrome = browserKind === "chrome";
  $("socksHint").hidden = !(isChrome && scheme === "socks5");
}

function updateUserBaseVisibility() {
  const isCustom = $("cfgPreset").value === "custom";
  const hasUserToken = isCustom && /\{user\}/.test($("cfgUser").value || "");
  $("userBaseField").hidden = !hasUserToken;
}

function updatePresetFieldsUI() {
  const s = tr();
  const preset = $("cfgPreset").value;
  const isCustom = preset === "custom";

  $("presetMeta").hidden = isCustom;
  $("customFields").hidden = !isCustom;
  $("tplHint").hidden = !isCustom;

  $("lblUser").textContent = isCustom ? s.lblUserCustom : s.lblUser;
  $("lblUserOpt").textContent = isCustom ? s.lblOptional : "";
  $("cfgUser").placeholder = isCustom ? s.phUserCustom : s.phUser;
  $("lblPassOpt").textContent = isCustom ? s.lblOptional : "";
  $("cfgPass").placeholder = isCustom ? s.phPassCustom : s.phPass;

  if (!isCustom) {
    const meta = PRESET_META[preset] || PRESET_META.hasproxy_res;
    const ep = $("presetEndpoint");
    ep.replaceChildren();
    const strong = document.createElement("strong");
    strong.textContent = meta.host;
    const portTxt = meta.portMin === meta.portMax
      ? ` : ${meta.portMin}`
      : ` : ${meta.portMin}–${meta.portMax}`;
    ep.append(strong, document.createTextNode(portTxt));

    for (const btn of $("presetSchemeSeg").querySelectorAll("button")) {
      btn.classList.toggle("act", btn.dataset.scheme === draftScheme);
    }
  }

  updateUserBaseVisibility();
  updateSocksHint();
}

function openSettings(hintMsg) {
  const cfg = getConfig();
  $("cfgPreset").value = cfg.preset || "hasproxy_res";
  $("cfgHost").value = cfg.preset === "custom" ? (cfg.host || "") : "";
  $("cfgPortMin").value = cfg.portMin || 8080;
  $("cfgPortMax").value = cfg.portMax || cfg.portMin || 8080;
  $("cfgScheme").value = cfg.scheme || "http";
  draftScheme = (cfg.scheme === "socks5") ? "socks5" : "http";
  $("cfgUser").value = cfg.username || "";
  $("cfgUserBase").value = cfg.userBase || "";
  $("cfgPass").value = cfg.password || "";
  $("cfgBypass").value = cfg.bypassList != null ? cfg.bypassList : "localhost, 127.0.0.1";
  $("cfgWebrtc").checked = cfg.webrtcGuard !== false;

  draftLifetime = Number(cfg.lifetimeMin) || 10;
  for (const btn of $("lifeSeg").querySelectorAll("button")) {
    btn.classList.toggle("act", Number(btn.dataset.life) === draftLifetime);
  }

  draftLang = cfg.lang || "auto";
  for (const btn of $("langSeg").querySelectorAll("button")) {
    btn.classList.toggle("act", btn.dataset.lang === draftLang);
  }

  passVisible = false;
  $("cfgPass").type = "password";
  $("togglePass").replaceChildren(createEyeSvg(false));

  showCfgErr(hintMsg || "");
  updatePresetFieldsUI();
  openPanel("settingsSheet");
}

function collectConfigFromForm() {
  const preset = $("cfgPreset").value;
  const isCustom = preset === "custom";
  const scheme = isCustom ? $("cfgScheme").value : draftScheme;
  const host = isCustom ? $("cfgHost").value.trim() : (PRESET_META[preset] ? PRESET_META[preset].host : "p1.hasproxy.com");
  const portMin = isCustom ? parseInt($("cfgPortMin").value, 10) : PRESET_META[preset].portMin;
  const rawMax = isCustom ? $("cfgPortMax").value.trim() : String(PRESET_META[preset].portMax);
  const portMax = rawMax === "" ? portMin : parseInt(rawMax, 10);

  return {
    preset,
    host,
    portMin: Number.isFinite(portMin) ? portMin : 0,
    portMax: Number.isFinite(portMax) ? Math.max(portMin || 0, portMax) : (portMin || 0),
    scheme,
    username: $("cfgUser").value.trim(),
    userBase: $("cfgUserBase").value.trim(),
    password: $("cfgPass").value,
    lifetimeMin: draftLifetime,
    bypassList: $("cfgBypass").value.trim(),
    webrtcGuard: $("cfgWebrtc").checked,
    lang: draftLang
  };
}

function validateConfig(cfg, requireConnectable) {
  const s = tr();
  if (cfg.preset === "custom") {
    if (!cfg.host || cfg.portMin < 1 || cfg.portMin > 65535 || cfg.portMax < 1 || cfg.portMax > 65535) {
      return s.errNeedHost;
    }
    return "";
  }
  if (requireConnectable && (!cfg.username || !cfg.password)) {
    return s.errNeedCreds;
  }
  return "";
}

async function handleSaveSettings(andConnect) {
  const cfg = collectConfigFromForm();
  const err = validateConfig(cfg, andConnect);
  if (err) {
    showCfgErr(err);
    return;
  }
  showCfgErr("");
  closePanel("settingsSheet");

  const s = tr();
  if (andConnect) {
    setBusy(true, s.stateConnecting);
    setStatus(s.statusConnecting);
    const r = await send("saveConfig", { config: cfg, connect: true });
    setBusy(false);
    if (r && r.ok) setStatus(s.statusConnected(describe(r.info)), "ok");
    else setStatus((r && r.error) || s.statusConnectFail, "err");
  } else {
    const r = await send("saveConfig", { config: cfg, connect: false });
    if (r && r.ok) setStatus(s.statusSaved, "ok");
    else setStatus((r && r.error) || s.statusConnectFail, "err");
  }
  refresh();
}

$("cfgPreset").addEventListener("change", () => {
  showCfgErr("");
  updatePresetFieldsUI();
});

$("cfgScheme").addEventListener("change", updateSocksHint);
$("cfgUser").addEventListener("input", updateUserBaseVisibility);

$("presetSchemeSeg").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-scheme]");
  if (!btn) return;
  draftScheme = btn.dataset.scheme;
  for (const b of $("presetSchemeSeg").querySelectorAll("button")) {
    b.classList.toggle("act", b === btn);
  }
  updateSocksHint();
});

$("lifeSeg").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-life]");
  if (!btn) return;
  draftLifetime = Number(btn.dataset.life) || 10;
  for (const b of $("lifeSeg").querySelectorAll("button")) {
    b.classList.toggle("act", b === btn);
  }
});

$("langSeg").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-lang]");
  if (!btn) return;
  draftLang = btn.dataset.lang;
  for (const b of $("langSeg").querySelectorAll("button")) {
    b.classList.toggle("act", b === btn);
  }
  applyI18n(draftLang);
  if (state && state.ok) {
    const tmp = { ...state, config: { ...getConfig(), lang: draftLang } };
    render(tmp);
  }
});

$("togglePass").addEventListener("click", () => {
  passVisible = !passVisible;
  $("cfgPass").type = passVisible ? "text" : "password";
  $("togglePass").replaceChildren(createEyeSvg(passVisible));
});

$("saveCfg").addEventListener("click", () => handleSaveSettings(false));
$("saveConnectCfg").addEventListener("click", () => handleSaveSettings(true));

// Init
applyI18n("auto");
refresh();
