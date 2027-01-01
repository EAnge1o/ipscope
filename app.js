'use strict';

/* ============================================================
 * IPScope — 纯前端 IP 检测与隐私自检
 * 无后端、无广告、无追踪；所有请求直接发往公共 API。
 * ============================================================ */

const SOURCE_TIMEOUT = 8000;
const DNS_TIMEOUT = 7000;
const WEBRTC_TIMEOUT = 4200;
const THEME_KEY = 'ipscope-theme';

/* ------------------------------------------------------------
 * 1. 基础工具
 * ------------------------------------------------------------ */

const $ = (sel, root = document) => root.querySelector(sel);

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

const ICON_PATHS = {
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  alert: '<path d="M12 4 3.5 19h17L12 4Z"/><path d="M12 9.5v4"/><circle cx="12" cy="16.2" r=".7" fill="currentColor" stroke="none"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".7" fill="currentColor" stroke="none"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 1 1 4 2.2c-.9.6-1.5 1.1-1.5 2.1"/><circle cx="12" cy="16.8" r=".7" fill="currentColor" stroke="none"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>',
  moon: '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2Z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  report: '<path d="M8 4h8l4 4v12H8z"/><path d="M16 4v4h4"/><path d="M11 12h6M11 16h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.3 3.1 7.6 7.5 9.5 4.4-1.9 7.5-5.2 7.5-9.5V6L12 3Z"/><path d="m9 12 2.2 2.2L15.2 10"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3Z"/>',
};

function icon(name) {
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}

const unique = (arr) => Array.from(new Set(arr));

function median(nums) {
  const a = nums.filter((n) => Number.isFinite(n)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function numOrNull(v) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

function fmtCoord(lat, lon) {
  if (lat == null || lon == null) return '—';
  return `${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)}`;
}

function fmtMs(ms) {
  if (ms == null || !Number.isFinite(ms)) return '—';
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;
}

function fmtTime(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(date);
  } catch {
    return date.toLocaleTimeString();
  }
}

/* ------------------------------------------------------------
 * 2. IP / 归属地工具
 * ------------------------------------------------------------ */

function isIPv4(s) {
  if (typeof s !== 'string' || !/^(\d{1,3}\.){3}\d{1,3}$/.test(s.trim())) return false;
  return s.trim().split('.').every((n) => Number(n) >= 0 && Number(n) <= 255 && String(Number(n)) === n.replace(/^0+(?=\d)/, ''));
}

function isIPv6(s) {
  if (typeof s !== 'string') return false;
  const v = s.trim();
  if (!v.includes(':') || !/^[0-9a-f:.]+$/i.test(v)) return false;
  const parts = v.split('::');
  if (parts.length > 2) return false;
  const count = (x) => (x ? x.split(':').filter((p) => p !== '').length : 0);
  return parts.length === 2 ? count(parts[0]) + count(parts[1]) <= 7 : count(v) === 8 || v === '::';
}

function ipFamily(s) {
  if (isIPv4(s)) return 'v4';
  if (isIPv6(s)) return 'v6';
  return null;
}

function normIp(ip) {
  let s = String(ip || '').trim().toLowerCase();
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1);
  if (isIPv6(s)) {
    try {
      return new URL(`http://[${s}]/`).hostname.replace(/^\[|\]$/g, '').toLowerCase();
    } catch { /* keep original */ }
  }
  return s;
}

function isPublicIp(ip) {
  if (isIPv4(ip)) {
    const [a, b, c] = ip.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    if (a === 198 && b === 51 && c === 100) return false;
    if (a === 203 && b === 0 && c === 113) return false;
    if (a >= 224) return false;
    return true;
  }
  if (isIPv6(ip)) {
    const x = normIp(ip);
    if (x === '::' || x === '::1') return false;
    if (/^fe[89ab]/.test(x)) return false;
    if (/^f[cd]/.test(x)) return false;
    if (/^ff/.test(x)) return false;
    const mapped = x.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mapped) {
      const hi = parseInt(mapped[1], 16);
      const lo = parseInt(mapped[2], 16);
      return isPublicIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return true;
  }
  return false;
}

const COUNTRY_ZH = {
  CN: '中国', HK: '中国香港', MO: '中国澳门', TW: '中国台湾', US: '美国', JP: '日本', KR: '韩国', KP: '朝鲜',
  SG: '新加坡', MY: '马来西亚', TH: '泰国', VN: '越南', PH: '菲律宾', ID: '印度尼西亚', IN: '印度',
  PK: '巴基斯坦', BD: '孟加拉国', AU: '澳大利亚', NZ: '新西兰', GB: '英国', IE: '爱尔兰', DE: '德国',
  FR: '法国', IT: '意大利', ES: '西班牙', PT: '葡萄牙', NL: '荷兰', BE: '比利时', CH: '瑞士', AT: '奥地利',
  SE: '瑞典', NO: '挪威', DK: '丹麦', FI: '芬兰', PL: '波兰', CZ: '捷克', GR: '希腊', RU: '俄罗斯',
  UA: '乌克兰', TR: '土耳其', IL: '以色列', SA: '沙特阿拉伯', AE: '阿联酋', QA: '卡塔尔', EG: '埃及',
  ZA: '南非', NG: '尼日利亚', KE: '肯尼亚', BR: '巴西', AR: '阿根廷', CL: '智利', CO: '哥伦比亚',
  MX: '墨西哥', PE: '秘鲁', CA: '加拿大', CU: '古巴', KZ: '哈萨克斯坦', MN: '蒙古', MM: '缅甸',
  KH: '柬埔寨', LA: '老挝', NP: '尼泊尔', LK: '斯里兰卡', IR: '伊朗', IQ: '伊拉克', RO: '罗马尼亚',
  HU: '匈牙利', BG: '保加利亚', HR: '克罗地亚', RS: '塞尔维亚', SK: '斯洛伐克', SI: '斯洛文尼亚',
  LT: '立陶宛', LV: '拉脱维亚', EE: '爱沙尼亚', IS: '冰岛', LU: '卢森堡', MT: '马耳他',
};

const EN_COUNTRY_NAMES = {
  CN: 'China', HK: 'Hong Kong', MO: 'Macao', TW: 'Taiwan', US: 'United States', JP: 'Japan',
  KR: 'South Korea', SG: 'Singapore', MY: 'Malaysia', TH: 'Thailand', VN: 'Vietnam', PH: 'Philippines',
  ID: 'Indonesia', IN: 'India', PK: 'Pakistan', BD: 'Bangladesh', AU: 'Australia', NZ: 'New Zealand',
  GB: 'United Kingdom', IE: 'Ireland', DE: 'Germany', FR: 'France', IT: 'Italy', ES: 'Spain',
  PT: 'Portugal', NL: 'Netherlands', BE: 'Belgium', CH: 'Switzerland', AT: 'Austria', SE: 'Sweden',
  NO: 'Norway', DK: 'Denmark', FI: 'Finland', PL: 'Poland', CZ: 'Czechia', GR: 'Greece', RU: 'Russia',
  UA: 'Ukraine', TR: 'Turkey', IL: 'Israel', SA: 'Saudi Arabia', AE: 'United Arab Emirates',
  QA: 'Qatar', EG: 'Egypt', ZA: 'South Africa', NG: 'Nigeria', KE: 'Kenya', BR: 'Brazil',
  AR: 'Argentina', CL: 'Chile', CO: 'Colombia', MX: 'Mexico', PE: 'Peru', CA: 'Canada', CU: 'Cuba',
  KZ: 'Kazakhstan', MN: 'Mongolia', MM: 'Myanmar', KH: 'Cambodia', LA: 'Laos', NP: 'Nepal',
  LK: 'Sri Lanka', IR: 'Iran', IQ: 'Iraq', RO: 'Romania', HU: 'Hungary', BG: 'Bulgaria',
  HR: 'Croatia', RS: 'Serbia', SK: 'Slovakia', SI: 'Slovenia', LT: 'Lithuania', LV: 'Latvia',
  EE: 'Estonia', IS: 'Iceland', LU: 'Luxembourg', MT: 'Malta',
};
const EN_TO_CODE = {};
for (const [code, name] of Object.entries(EN_COUNTRY_NAMES)) EN_TO_CODE[name.toLowerCase()] = code;
EN_TO_CODE['united states of america'] = 'US';
EN_TO_CODE['uk'] = 'GB';
EN_TO_CODE['great britain'] = 'GB';
EN_TO_CODE['russian federation'] = 'RU';
EN_TO_CODE['viet nam'] = 'VN';
EN_TO_CODE['republic of korea'] = 'KR';
EN_TO_CODE['macau'] = 'MO';

let displayNames = undefined;
function getDisplayNames() {
  if (displayNames === undefined) {
    try { displayNames = new Intl.DisplayNames(['zh-CN'], { type: 'region' }); } catch { displayNames = null; }
  }
  return displayNames;
}

function codeFromName(name) {
  if (!name) return null;
  const k = String(name).trim().toLowerCase();
  return EN_TO_CODE[k] || null;
}

function countryNameZh(code, fallbackEn) {
  if (code) {
    const cc = String(code).toUpperCase();
    if (COUNTRY_ZH[cc]) return COUNTRY_ZH[cc];
    try {
      const dn = getDisplayNames();
      const n = dn && dn.of(cc);
      if (n && n !== cc) return n;
    } catch { /* ignore */ }
  }
  return fallbackEn || code || '—';
}

const PLACE_ZH = {
  shanghai: '上海', beijing: '北京', tianjin: '天津', chongqing: '重庆', guangdong: '广东',
  zhejiang: '浙江', jiangsu: '江苏', sichuan: '四川', hubei: '湖北', hunan: '湖南', fujian: '福建',
  shandong: '山东', henan: '河南', hebei: '河北', shaanxi: '陕西', liaoning: '辽宁', jilin: '吉林',
  heilongjiang: '黑龙江', anhui: '安徽', jiangxi: '江西', shanxi: '山西', yunnan: '云南',
  guizhou: '贵州', guangxi: '广西', hainan: '海南', gansu: '甘肃', qinghai: '青海', ningxia: '宁夏',
  xinjiang: '新疆', tibet: '西藏', xizang: '西藏', 'inner mongolia': '内蒙古', 'nei mongol': '内蒙古',
  'hong kong': '香港', macau: '澳门', macao: '澳门', taiwan: '台湾', huamu: '花木', pudong: '浦东',
  'central singapore': '中区', 'north west': '西北区', 'south east': '东南区', 'south west': '西南区',
  chaoyang: '朝阳', haidian: '海淀', shenzhen: '深圳', guangzhou: '广州', hangzhou: '杭州',
  nanjing: '南京', suzhou: '苏州', chengdu: '成都', wuhan: '武汉', "xi'an": '西安', xian: '西安',
  tokyo: '东京', osaka: '大阪', seoul: '首尔', singapore: '新加坡', london: '伦敦', paris: '巴黎',
  'new york': '纽约', 'los angeles': '洛杉矶', 'san francisco': '旧金山', 'san jose': '圣何塞',
  seattle: '西雅图', 'mountain view': '山景城', frankfurt: '法兰克福', amsterdam: '阿姆斯特丹',
  sydney: '悉尼', toronto: '多伦多', vancouver: '温哥华', moscow: '莫斯科', dubai: '迪拜',
  bangkok: '曼谷', 'kuala lumpur': '吉隆坡', jakarta: '雅加达', mumbai: '孟买', bangalore: '班加罗尔',
};

function placeZh(s) {
  if (!s) return '';
  const k = String(s).trim().toLowerCase();
  return PLACE_ZH[k] || String(s).trim();
}

function formatPlace(d) {
  if (!d) return '—';
  const country = countryNameZh(d.countryCode, d.country);
  const region = d.region ? placeZh(d.region) : '';
  const city = d.city ? placeZh(d.city) : '';
  const parts = [];
  for (const p of [country, region, city]) {
    if (p && p !== '—' && !parts.includes(p)) parts.push(p);
  }
  return parts.length ? parts.join(' · ') : '—';
}

function networkTypeLabel(t) {
  return { isp: 'ISP 运营商网络', hosting: '托管 / 数据中心', business: '商业网络', education: '教育网络' }[t] || '未知网络类型';
}

function parseAsnString(raw) {
  if (!raw) return { asn: null, asnName: null };
  const s = String(raw).trim();
  const m = s.match(/^(?:AS)?\s*(\d+)\s*(.*)$/i);
  if (!m) return { asn: null, asnName: s };
  return { asn: `AS${m[1]}`, asnName: m[2].trim() || null };
}

function asnNumber(asn) {
  const m = String(asn || '').match(/(\d+)/);
  return m ? m[1] : '';
}

/* ------------------------------------------------------------
 * 3. 时区工具
 * ------------------------------------------------------------ */

function tzOffsetMinutes(tz) {
  if (!tz) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date());
    const v = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    const m = v.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
    if (m) return (m[1] === '-' ? -1 : 1) * (parseInt(m[2], 10) * 60 + parseInt(m[3] || '0', 10));
    if (/GMT|UTC/.test(v)) return 0;
  } catch { /* fall through */ }
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    const p = Object.fromEntries(dtf.formatToParts(new Date()).map((x) => [x.type, x.value]));
    const asUTC = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute), Number(p.second));
    return Math.round((asUTC - Date.now()) / 60000);
  } catch {
    return null;
  }
}

function tzOffsetLabel(tz) {
  const mins = tzOffsetMinutes(tz);
  if (mins == null) return '';
  const sign = mins >= 0 ? '+' : '-';
  const abs = Math.abs(mins);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

function tzRelation(ipTz, sysTz) {
  if (!ipTz || !sysTz) return null;
  if (ipTz === sysTz) return 'same';
  const a = tzOffsetMinutes(ipTz);
  const b = tzOffsetMinutes(sysTz);
  if (a != null && b != null && a === b) return 'offset';
  return 'diff';
}

/* ------------------------------------------------------------
 * 4. 网络请求
 * ------------------------------------------------------------ */

function parseError(message) {
  const err = new Error(message || '响应内容无法解析');
  err.kind = 'parse';
  return err;
}

async function fetchWithTimeout(url, { timeout = SOURCE_TIMEOUT, headers = {}, responseType = 'json' } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  const started = performance.now();
  try {
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'follow',
      referrerPolicy: 'no-referrer',
      signal: ctrl.signal,
      headers: { Accept: 'application/json, text/plain, */*', ...headers },
    });
    const text = await res.text();
    const latency = performance.now() - started;
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      err.kind = res.status === 429 ? 'rate' : res.status === 403 ? 'forbidden' : 'http';
      err.status = res.status;
      err.latency = latency;
      throw err;
    }
    let data = text;
    if (responseType === 'json') {
      try {
        data = JSON.parse(text);
      } catch {
        const err = parseError('响应不是有效 JSON');
        err.latency = latency;
        throw err;
      }
    }
    return { data, latency };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      const e = new Error('请求超时');
      e.kind = 'timeout';
      e.latency = performance.now() - started;
      throw e;
    }
    if (err && !err.kind) {
      err.kind = 'network';
      err.latency = performance.now() - started;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function errorLabel(err) {
  switch (err && err.kind) {
    case 'timeout': return '超时';
    case 'rate': return '限流 429';
    case 'forbidden': return '拒绝访问 403';
    case 'http': return `HTTP ${err.status || '错误'}`;
    case 'parse': return '解析失败';
    default: return '网络 / CORS 受限';
  }
}

/* ------------------------------------------------------------
 * 5. 数据源定义与归一化
 * ------------------------------------------------------------ */

function normalizeIpWho(d) {
  const cc = String(d.country_code || '').toUpperCase() || codeFromName(d.country);
  return {
    ip: String(d.ip || '').trim(),
    country: d.country || null,
    countryCode: cc || null,
    region: d.region || null,
    city: d.city || null,
    lat: numOrNull(d.latitude),
    lon: numOrNull(d.longitude),
    timezone: d.timezone?.id || null,
    timezoneAbbr: d.timezone?.abbr || null,
    isp: d.connection?.isp || d.connection?.org || null,
    org: d.connection?.org || null,
    asn: d.connection?.asn ? `AS${d.connection.asn}` : null,
    asnName: d.connection?.org || d.connection?.isp || null,
    connectionType: d.connection?.type || null,
    extra: { domain: d.connection?.domain || null, postal: d.postal || null, continent: d.continent || null },
  };
}

function normalizeIpApiIs(d) {
  const a = parseAsnString(d.asn);
  return {
    ip: String(d.ip || '').trim(),
    country: d.country || null,
    countryCode: codeFromName(d.country),
    region: d.region || null,
    city: d.city || null,
    lat: numOrNull(d.lat),
    lon: numOrNull(d.lon),
    timezone: d.timezone || null,
    timezoneAbbr: null,
    isp: d.company || a.asnName || null,
    org: d.company || null,
    asn: a.asn,
    asnName: a.asnName,
    connectionType: null,
    extra: { hostname: d.hostname || null, postal: d.postal || null },
  };
}

function parseTrace(text) {
  const map = {};
  for (const line of String(text || '').trim().split(/\r?\n/)) {
    const i = line.indexOf('=');
    if (i > 0) map[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return map;
}

function normalizeTrace(map) {
  return {
    ip: map.ip || null,
    country: null,
    countryCode: map.loc ? String(map.loc).toUpperCase() : null,
    region: null, city: null, lat: null, lon: null, timezone: null, timezoneAbbr: null,
    isp: null, org: null, asn: null, asnName: null, connectionType: null,
    extra: {
      colo: map.colo || null, warp: map.warp || null, gateway: map.gateway || null,
      tls: map.tls || null, http: map.http || null, sni: map.sni || null, loc: map.loc || null,
    },
  };
}

function normalizeIpOnly(ip, extra = {}) {
  return {
    ip: String(ip || '').trim(),
    country: null, countryCode: null, region: null, city: null, lat: null, lon: null,
    timezone: null, timezoneAbbr: null, isp: null, org: null, asn: null, asnName: null,
    connectionType: null, extra,
  };
}

const SOURCE_DEFS = [
  {
    id: 'ipwho', name: 'ipwho.is', host: 'ipwho.is · 综合归属', badge: 'W', color: '#c70000', ink: '#ffffff',
    run: async () => {
      const { data: d, latency } = await fetchWithTimeout('https://ipwho.is/', { timeout: SOURCE_TIMEOUT });
      if (!d || d.success === false || !d.ip) throw parseError((d && d.message) || '未返回 IP');
      return { latency, data: normalizeIpWho(d) };
    },
  },
  {
    id: 'ipapi-is', name: 'ipapi.is', host: 'api.ipapi.is · 综合归属', badge: 'is', color: '#052962', ink: '#ffffff',
    run: async () => {
      const { data: d, latency } = await fetchWithTimeout('https://api.ipapi.is/', { timeout: SOURCE_TIMEOUT });
      if (!d || !d.ip) throw parseError('未返回 IP');
      return { latency, data: normalizeIpApiIs(d) };
    },
  },
  {
    id: 'cf-trace', name: 'Cloudflare Trace', host: 'cloudflare.com/cdn-cgi/trace', badge: 'CF', color: '#bd5318', ink: '#ffffff',
    run: async () => {
      const { data: text, latency } = await fetchWithTimeout('https://www.cloudflare.com/cdn-cgi/trace', { timeout: SOURCE_TIMEOUT, responseType: 'text' });
      const map = parseTrace(text);
      if (!map.ip) throw parseError('Trace 响应缺少 ip 字段');
      return { latency, data: normalizeTrace(map) };
    },
  },
  {
    id: 'country-is', name: 'country.is', host: 'api.country.is · 国家', badge: 'C', color: '#6b5840', ink: '#ffffff',
    run: async () => {
      const { data: d, latency } = await fetchWithTimeout('https://api.country.is/', { timeout: SOURCE_TIMEOUT });
      if (!d || !d.ip) throw parseError('未返回 IP');
      const data = normalizeIpOnly(d.ip);
      data.countryCode = d.country ? String(d.country).toUpperCase() : null;
      return { latency, data };
    },
  },
  {
    id: 'ipify', name: 'ipify', host: 'api64.ipify.org · 出口 IP', badge: 'ip', color: '#0084c6', ink: '#ffffff',
    run: async () => {
      const { data: d, latency } = await fetchWithTimeout('https://api64.ipify.org?format=json', { timeout: SOURCE_TIMEOUT });
      if (!d || !d.ip) throw parseError('未返回 IP');
      return { latency, data: normalizeIpOnly(d.ip) };
    },
  },
  {
    id: 'icanhazip-v4', name: 'icanhazip', variant: 'IPv4', host: 'ipv4.icanhazip.com', badge: 'v4', color: '#005689', ink: '#ffffff',
    run: async () => {
      const { data: text, latency } = await fetchWithTimeout('https://ipv4.icanhazip.com', { timeout: SOURCE_TIMEOUT, responseType: 'text' });
      const ip = String(text || '').trim();
      if (!isIPv4(ip)) throw parseError('未返回有效的 IPv4 地址');
      return { latency, data: normalizeIpOnly(ip) };
    },
  },
  {
    id: 'icanhazip-v6', name: 'icanhazip', variant: 'IPv6', host: 'ipv6.icanhazip.com', badge: 'v6', color: '#bb3b80', ink: '#ffffff',
    run: async () => {
      const { data: text, latency } = await fetchWithTimeout('https://ipv6.icanhazip.com', { timeout: SOURCE_TIMEOUT, responseType: 'text' });
      const ip = String(text || '').trim();
      if (!isIPv6(ip)) throw parseError('未返回有效的 IPv6 地址');
      return { latency, data: normalizeIpOnly(ip) };
    },
  },
];

async function runIpLocation(ip) {
  const { data: d, latency } = await fetchWithTimeout(`https://api.iplocation.net/?ip=${encodeURIComponent(ip)}`, { timeout: SOURCE_TIMEOUT });
  if (!d || String(d.response_code) !== '200' || !d.ip) throw parseError((d && d.response_message) || '查询失败');
  return {
    latency,
    data: {
      ip: String(d.ip).trim(),
      country: d.country_name || null,
      countryCode: d.country_code2 ? String(d.country_code2).toUpperCase() : null,
      region: null, city: null, lat: null, lon: null, timezone: null, timezoneAbbr: null,
      isp: d.isp || null, org: d.isp || null, asn: null, asnName: d.isp || null, connectionType: null,
      extra: {},
    },
  };
}

/* ------------------------------------------------------------
 * 6. 全局状态与多源分析
 * ------------------------------------------------------------ */

const state = {
  runId: 0,
  phase: 'loading',
  startedAt: null,
  finishedAt: null,
  sources: [],
  enrich: { v4: null, v6: null },
  consensus: null,
  profiles: null,
  dns: { status: 'loading', resolvers: [] },
  webrtc: { status: 'loading', candidates: [], publicIps: [] },
  pc: null,
  fingerprint: null,
  risk: null,
};

let rafId = 0;
function scheduleRender() {
  if (rafId) return;
  rafId = requestAnimationFrame(() => {
    rafId = 0;
    render();
  });
}

async function runSource(src, myRun) {
  const t0 = performance.now();
  try {
    const res = await src.run();
    if (state.runId !== myRun) return;
    src.status = 'ok';
    src.data = res.data;
    src.latency = res.latency != null ? res.latency : performance.now() - t0;
    src.error = null;
  } catch (err) {
    if (state.runId !== myRun) return;
    const kind = (err && err.kind) || 'network';
    let label = errorLabel(err);
    if (kind === 'network' || kind === 'timeout') {
      if (src.id === 'icanhazip-v6') label = '无 IPv6 出口';
      else if (src.id === 'icanhazip-v4') label = '无 IPv4 出口';
    }
    src.status = 'error';
    src.error = { kind, label, message: (err && err.message) || String(err) };
    src.latency = err && err.latency != null ? err.latency : null;
  }
  scheduleRender();
}

function hasGeoData(d) {
  return !!(d && (d.country || d.countryCode || d.region || d.city || d.isp || d.asn || d.timezone));
}

/* “综合源”指除国家/地区外还能提供至少一项归属字段（省市区 / ISP / ASN / 时区）的数据源 */
function hasRichGeo(d) {
  return !!(d && (d.region || d.city || d.isp || d.asn || d.timezone));
}

const FULL_PRIORITY = ['ipwho', 'ipapi-is', 'iplocation'];

function rankSource(s) {
  const i = FULL_PRIORITY.indexOf(s.id);
  return i === -1 ? 99 : i;
}

function computeAgreement(c, matching) {
  const geoAll = matching.filter((s) => hasGeoData(s.data));
  const rich = matching.filter((s) => hasRichGeo(s.data));
  const codes = unique(geoAll.map((s) => s.data.countryCode).filter(Boolean));
  const asns = unique(rich.map((s) => asnNumber(s.data.asn)).filter(Boolean));
  const tzs = unique(rich.map((s) => s.data.timezone).filter(Boolean));
  const regions = unique(rich.map((s) => String(s.data.region || s.data.city || '').trim().toLowerCase()).filter(Boolean));
  const okOr = (values) => (values.length <= 1
    ? { ok: true, known: values.length === 1, values }
    : { ok: false, known: true, values });
  return {
    ip: { ok: !c.conflict, count: c.count, total: c.total, others: c.others },
    country: okOr(codes),
    asn: okOr(asns),
    timezone: okOr(tzs),
    region: okOr(regions),
    geoCount: rich.length,
    countryCount: geoAll.filter((s) => s.data.countryCode || s.data.country).length,
  };
}

function buildProfile(fam, c, all) {
  const target = normIp(c.ip);
  const matching = all.filter((s) => s.data && s.data.ip && normIp(s.data.ip) === target);
  const fulls = matching.filter((s) => hasRichGeo(s.data)).sort((a, b) => rankSource(a) - rankSource(b));
  const countryOnly = matching
    .filter((s) => hasGeoData(s.data) && !hasRichGeo(s.data))
    .sort((a, b) => rankSource(a) - rankSource(b));
  const extra = state.enrich[fam];
  const ordered = [...fulls];
  if (extra) ordered.push({ id: 'enrich', name: extra.sourceName, data: extra.data, status: 'ok', isEnrich: true });
  ordered.push(...countryOnly);

  const merged = { ip: c.ip };
  const keys = ['country', 'countryCode', 'region', 'city', 'lat', 'lon', 'timezone', 'timezoneAbbr', 'isp', 'org', 'asn', 'asnName', 'connectionType'];
  for (const s of ordered) {
    for (const key of keys) {
      if ((merged[key] == null || merged[key] === '') && s.data[key] != null && s.data[key] !== '') merged[key] = s.data[key];
    }
    if (!merged.postal && s.data.extra && s.data.extra.postal) merged.postal = s.data.extra.postal;
    if (!merged.countryCode && merged.country) merged.countryCode = codeFromName(merged.country);
  }
  if (merged.countryCode) merged.countryCode = String(merged.countryCode).toUpperCase();
  if (!merged.country && merged.countryCode) merged.country = countryNameZh(merged.countryCode);

  return {
    family: fam,
    ip: c.ip,
    consensus: c,
    data: merged,
    sources: matching,
    fullSources: fulls,
    extraSources: countryOnly,
    enrichUsed: extra || null,
    agreement: computeAgreement(c, matching),
    hasGeo: ordered.length > 0,
  };
}

function analyze() {
  const all = state.sources.filter((s) => s.status === 'ok' && s.data && s.data.ip);
  const groups = { v4: new Map(), v6: new Map() };
  for (const s of all) {
    const fam = ipFamily(s.data.ip);
    if (!fam) continue;
    const ip = normIp(s.data.ip);
    if (!groups[fam].has(ip)) groups[fam].set(ip, []);
    groups[fam].get(ip).push(s);
  }
  const consensus = { v4: null, v6: null, all, primaryFamily: null, secondaryFamily: null };
  for (const fam of ['v4', 'v6']) {
    const entries = Array.from(groups[fam].entries()).sort((a, b) => b[1].length - a[1].length);
    if (!entries.length) continue;
    const total = entries.reduce((n, [, list]) => n + list.length, 0);
    const [ip, list] = entries[0];
    consensus[fam] = {
      ip,
      list,
      count: list.length,
      total,
      conflict: entries.length > 1,
      others: entries.slice(1).map(([oip, olist]) => ({ ip: oip, count: olist.length, sources: olist.map((s) => s.name) })),
    };
  }
  consensus.primaryFamily = consensus.v4 ? 'v4' : (consensus.v6 ? 'v6' : null);
  consensus.secondaryFamily = consensus.v4 && consensus.v6 ? 'v6' : null;

  const profiles = { v4: null, v6: null, primary: null, secondary: null };
  for (const fam of ['v4', 'v6']) {
    if (consensus[fam]) profiles[fam] = buildProfile(fam, consensus[fam], all);
  }
  profiles.primary = profiles[consensus.primaryFamily] || null;
  profiles.secondary = profiles[consensus.secondaryFamily] || null;

  state.consensus = consensus;
  state.profiles = profiles;
}

function appendCrossChecks(myRun) {
  analyze();
  const promises = [];
  for (const fam of ['v4', 'v6']) {
    const c = state.consensus[fam];
    if (!c) continue;
    const ip = c.ip;
    const row = {
      id: `iplocation-${fam}`,
      name: 'iplocation.net',
      variant: fam === 'v4' ? 'IPv4 校验' : 'IPv6 校验',
      host: 'api.iplocation.net · 校验',
      badge: 'IL',
      color: '#7d0068',
      ink: '#ffffff',
      status: 'pending',
      data: null,
      error: null,
      latency: null,
      run: () => runIpLocation(ip),
    };
    state.sources.push(row);
    promises.push(runSource(row, myRun));
  }
  scheduleRender();
  return promises;
}

async function enrichFamilies(myRun) {
  analyze();
  const jobs = [];
  for (const fam of ['v4', 'v6']) {
    const c = state.consensus[fam];
    if (!c) continue;
    const target = normIp(c.ip);
    const existing = state.sources.filter((s) => s.status === 'ok' && s.data && s.data.ip && normIp(s.data.ip) === target);
    const hasWho = existing.some((s) => s.id === 'ipwho');
    const hasType = existing.some((s) => s.data.connectionType);
    if (hasWho && hasType) continue;
    jobs.push((async () => {
      try {
        const { data: d } = await fetchWithTimeout(`https://ipwho.is/${encodeURIComponent(c.ip)}`, { timeout: SOURCE_TIMEOUT });
        if (!d || d.success === false || !d.ip) return;
        if (normIp(d.ip) !== target) return;
        if (state.runId !== myRun) return;
        state.enrich[fam] = { sourceName: 'ipwho.is', data: normalizeIpWho(d) };
      } catch {
        /* 补充查询失败不展示为错误；核心数据源仍可独立工作 */
      }
    })());
  }
  if (jobs.length) await Promise.allSettled(jobs);
}

/* ------------------------------------------------------------
 * 7. DNS 检测（DoH + 解析器出口 + ECS）
 * ------------------------------------------------------------ */

const DNS_RESOLVERS = [
  { id: 'alidns', name: 'AliDNS', fullName: '阿里公共 DNS', host: 'dns.alidns.com', endpoint: 'https://dns.alidns.com/resolve' },
  { id: 'cloudflare', name: 'Cloudflare', fullName: 'Cloudflare 1.1.1.1', host: 'cloudflare-dns.com', endpoint: 'https://cloudflare-dns.com/dns-query' },
  { id: 'google', name: 'Google', fullName: 'Google Public DNS', host: 'dns.google', endpoint: 'https://dns.google/resolve' },
];

async function dnsQuery(resolver, name, type) {
  const url = `${resolver.endpoint}?name=${encodeURIComponent(name)}&type=${type}`;
  const { data: d, latency } = await fetchWithTimeout(url, { timeout: DNS_TIMEOUT, headers: { Accept: 'application/dns-json' } });
  if (!d || typeof d !== 'object' || d.Status == null) throw parseError('DoH 响应格式异常');
  const answers = Array.isArray(d.Answer) ? d.Answer : [];
  return { latency, status: d.Status, answers };
}

async function runResolver(r) {
  const [aRes, tRes] = await Promise.allSettled([
    dnsQuery(r, 'whoami.akamai.net', 'A'),
    dnsQuery(r, 'o-o.myaddr.l.google.com', 'TXT'),
  ]);
  const fulfilled = [aRes, tRes].filter((x) => x.status === 'fulfilled');
  const rejected = [aRes, tRes].filter((x) => x.status === 'rejected');
  if (!fulfilled.length) throw rejected[0].reason || new Error('DoH 请求失败');

  const a = aRes.status === 'fulfilled' ? aRes.value : null;
  const t = tRes.status === 'fulfilled' ? tRes.value : null;
  const aIps = a ? a.answers.filter((x) => Number(x.type) === 1).map((x) => String(x.data || '').trim()).filter(isIPv4) : [];
  const txts = t ? t.answers.filter((x) => Number(x.type) === 16).map((x) => String(x.data || '').replace(/"/g, '').trim()) : [];
  let ecs = null;
  const txtIps = [];
  for (const s of txts) {
    const m = s.match(/edns0-client-subnet\s+([0-9a-fA-F:.]+(?:\/\d+)?)/i);
    if (m) ecs = m[1];
    if (isIPv4(s) || isIPv6(s)) txtIps.push(s);
  }
  const resolverIps = unique([...aIps, ...txtIps]);
  const ok = (a && Number(a.status) === 0) || (t && Number(t.status) === 0) || resolverIps.length > 0;
  if (!ok) {
    const st = a ? a.status : (t ? t.status : '?');
    throw parseError(`DNS 返回状态 ${st}`);
  }
  return {
    status: 'ok',
    latency: Math.max(...fulfilled.map((x) => x.value.latency)),
    resolverIps,
    ecs,
    error: null,
  };
}

function startDns(myRun) {
  const dnsState = state.dns;
  const tasks = dnsState.resolvers.map(async (row) => {
    try {
      const res = await runResolver(row);
      if (state.runId !== myRun) return;
      Object.assign(row, res);
    } catch (err) {
      if (state.runId !== myRun) return;
      row.status = 'error';
      row.error = { kind: (err && err.kind) || 'network', label: errorLabel(err), message: (err && err.message) || String(err) };
      row.latency = err && err.latency != null ? err.latency : null;
    }
    scheduleRender();
  });
  Promise.allSettled(tasks).then(() => {
    if (state.runId !== myRun) return;
    dnsState.status = 'done';
    scheduleRender();
  });
}

function dnsSummary() {
  const rows = state.dns.resolvers || [];
  const reachable = rows.filter((r) => r.status === 'ok');
  const ecs = reachable.filter((r) => r.ecs).map((r) => ({ name: r.name, ecs: r.ecs, related: ecsRelated(r.ecs) }));
  return { reachable, ecs, total: rows.length, done: state.dns.status === 'done' };
}

function ecsRelated(ecs) {
  const addr = String(ecs || '').split('/')[0];
  const exits = [state.consensus?.v4?.ip, state.consensus?.v6?.ip].filter(Boolean);
  if (isIPv4(addr)) {
    const prefix = addr.split('.').slice(0, 3).join('.');
    return exits.some((ip) => isIPv4(ip) && ip.split('.').slice(0, 3).join('.') === prefix);
  }
  if (isIPv6(addr) && addr.includes(':')) {
    const p6 = normIp(addr).split(':').slice(0, 4).join(':');
    return exits.some((ip) => isIPv6(ip) && normIp(ip).split(':').slice(0, 4).join(':') === p6);
  }
  return false;
}

/* ------------------------------------------------------------
 * 8. WebRTC 检测
 * ------------------------------------------------------------ */

function parseCandidate(c) {
  const raw = (c && c.candidate) || '';
  const parts = raw.trim().split(/\s+/);
  if (parts.length < 8) return null;
  const protocol = parts[2].toLowerCase();
  let address = parts[4];
  const port = parts[5];
  const type = parts[7];
  if (!['host', 'srflx', 'prflx', 'relay'].includes(type)) return null;
  const isMdns = /\.local$/i.test(address);
  const mapped = address.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (mapped) address = mapped[1];
  else if (isIPv6(address)) address = normIp(address);
  const isIp = isIPv4(address) || isIPv6(address);
  const isPublic = isIp && !isMdns && isPublicIp(address);
  return { address, port, protocol, type, isMdns, isIp, isPublic };
}

function startWebRTC(myRun) {
  const wr = state.webrtc;
  if (typeof RTCPeerConnection === 'undefined') {
    wr.status = 'unsupported';
    scheduleRender();
    return;
  }
  let pc;
  try {
    pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.cloudflare.com:3478' },
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
      iceCandidatePoolSize: 0,
    });
  } catch {
    wr.status = 'unsupported';
    scheduleRender();
    return;
  }
  state.pc = pc;
  const seen = new Map();
  let finished = false;
  let timer = null;

  const finalize = () => {
    if (finished) return;
    finished = true;
    if (timer) clearTimeout(timer);
    try { pc.close(); } catch { /* ignore */ }
    if (state.runId !== myRun) return;
    const candidates = Array.from(seen.values());
    const publicIps = unique(candidates.filter((c) => c.isPublic).map((c) => c.address));
    wr.status = 'done';
    wr.candidates = candidates;
    wr.publicIps = publicIps;
    scheduleRender();
  };

  pc.onicecandidate = (event) => {
    if (!event.candidate) { finalize(); return; }
    const parsed = parseCandidate(event.candidate);
    if (!parsed) return;
    const key = `${parsed.type}|${parsed.protocol}|${parsed.address}|${parsed.port}`;
    if (seen.has(key)) return;
    seen.set(key, parsed);
    if (state.runId === myRun) {
      wr.candidates = Array.from(seen.values());
      scheduleRender();
    }
  };
  pc.onicegatheringstatechange = () => {
    if (pc.iceGatheringState === 'complete') finalize();
  };
  try { pc.createDataChannel('ipscope'); } catch { /* ignore */ }
  pc.createOffer()
    .then((offer) => pc.setLocalDescription(offer))
    .catch(() => finalize());
  timer = setTimeout(finalize, WEBRTC_TIMEOUT);
}

function webrtcAnalysis() {
  const wr = state.webrtc;
  const exits = [state.consensus?.v4?.ip, state.consensus?.v6?.ip].filter(Boolean).map(normIp);
  const publicIps = wr.publicIps || [];
  const hasExits = exits.length > 0;
  const mismatched = hasExits ? publicIps.filter((ip) => !exits.includes(normIp(ip))) : [];
  return { exits, publicIps, hasExits, mismatched, leak: hasExits && mismatched.length > 0 };
}

/* ------------------------------------------------------------
 * 9. 浏览器指纹（全部本地计算）
 * ------------------------------------------------------------ */

function hashString(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

function canvasHash() {
  try {
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.textBaseline = 'top';
    ctx.font = '16px Arial, sans-serif';
    ctx.fillStyle = '#f60';
    ctx.fillRect(0, 0, 120, 28);
    ctx.fillStyle = '#069';
    ctx.fillText('IPScope 指纹自检 · 2027', 2, 2);
    ctx.fillStyle = 'rgba(102, 204, 0, 0.72)';
    ctx.fillText('IPScope 指纹自检 · 2027', 4, 18);
    ctx.beginPath();
    ctx.arc(220, 32, 20, 0, Math.PI * 2);
    ctx.strokeStyle = '#1a5cff';
    ctx.lineWidth = 2;
    ctx.stroke();
    return hashString(c.toDataURL(), 7);
  } catch {
    return null;
  }
}

function webglInfo() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return { vendor: '不可用', renderer: 'WebGL 不可用' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return { vendor: vendor || '未知', renderer: renderer || '未知' };
  } catch {
    return { vendor: '不可用', renderer: '不可用' };
  }
}

function collectFingerprint() {
  const nav = navigator;
  let tzId = null;
  try { tzId = Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { tzId = null; }
  const languages = Array.isArray(nav.languages) && nav.languages.length
    ? Array.from(nav.languages)
    : (nav.language ? [nav.language] : []);
  const gl = webglInfo();
  const canvas = canvasHash();
  const dntOn = nav.doNotTrack === '1' || window.doNotTrack === '1' || nav.msDoNotTrack === '1';
  const gpcOn = nav.globalPrivacyControl === true;
  const uaData = nav.userAgentData ? {
    brands: (nav.userAgentData.brands || []).map((b) => `${b.brand} ${b.version}`).join(' · '),
    mobile: !!nav.userAgentData.mobile,
    platform: nav.userAgentData.platform || null,
  } : null;
  let coarse = false;
  try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch { coarse = false; }

  const fp = {
    ua: nav.userAgent || '未知',
    platform: (uaData && uaData.platform) || nav.platform || '未提供',
    languages,
    language: languages[0] || nav.language || null,
    timezone: { id: tzId, offsetLabel: tzOffsetLabel(tzId), offsetMinutes: tzOffsetMinutes(tzId) },
    screen: {
      w: window.screen && window.screen.width ? window.screen.width : null,
      h: window.screen && window.screen.height ? window.screen.height : null,
      dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
      colorDepth: window.screen ? window.screen.colorDepth : null,
    },
    viewport: { w: window.innerWidth, h: window.innerHeight },
    hardwareConcurrency: nav.hardwareConcurrency != null ? nav.hardwareConcurrency : null,
    deviceMemory: nav.deviceMemory ? `${nav.deviceMemory} GB` : '未提供',
    maxTouchPoints: nav.maxTouchPoints != null ? nav.maxTouchPoints : 0,
    coarsePointer: coarse,
    cookieEnabled: !!nav.cookieEnabled,
    dnt: dntOn ? '已开启' : '未开启',
    gpc: gpcOn ? '已开启' : '未开启',
    uaData,
    webgl: gl,
    canvasHash: canvas,
  };
  const parts = [
    fp.ua, fp.platform, fp.languages.join(','), tzId || '',
    `${fp.screen.w}x${fp.screen.h}x${fp.screen.dpr}`, fp.hardwareConcurrency == null ? '' : fp.hardwareConcurrency,
    fp.deviceMemory, fp.maxTouchPoints, gl.vendor, gl.renderer, canvas || '',
  ];
  fp.fpId = hashString(parts.join('|'), 11);
  return fp;
}

function formatFpId(id) {
  return String(id || '').replace(/(.{4})(?=.)/g, '$1-');
}

/* ------------------------------------------------------------
 * 10. 风险启发式
 * ------------------------------------------------------------ */

const COUNTRY_LANGS = {
  CN: ['zh'], HK: ['zh', 'en'], MO: ['zh', 'pt'], TW: ['zh'], SG: ['en', 'zh', 'ms', 'ta'], MY: ['ms', 'en', 'zh', 'ta'],
  JP: ['ja'], KR: ['ko'], KP: ['ko'], US: ['en', 'es'], GB: ['en'], CA: ['en', 'fr'], AU: ['en'], NZ: ['en'],
  IE: ['en', 'ga'], IN: ['hi', 'en'], PK: ['ur', 'en'], BD: ['bn'], LK: ['si', 'ta', 'en'], NP: ['ne'],
  TH: ['th'], VN: ['vi'], ID: ['id'], PH: ['fil', 'en'], KH: ['km'], LA: ['lo'], MM: ['my'],
  DE: ['de'], AT: ['de'], CH: ['de', 'fr', 'it'], FR: ['fr'], BE: ['nl', 'fr', 'de'], NL: ['nl'], LU: ['lb', 'fr', 'de'],
  IT: ['it'], ES: ['es'], PT: ['pt'], BR: ['pt'], MX: ['es'], AR: ['es'], CL: ['es'], CO: ['es'], PE: ['es'],
  RU: ['ru'], UA: ['uk'], PL: ['pl'], CZ: ['cs'], SK: ['sk'], HU: ['hu'], RO: ['ro'], BG: ['bg'], GR: ['el'],
  TR: ['tr'], IL: ['he'], SA: ['ar'], AE: ['ar'], QA: ['ar'], EG: ['ar'], ZA: ['en', 'af', 'zu'], NG: ['en'],
  KE: ['sw', 'en'], SE: ['sv'], NO: ['no', 'nb'], DK: ['da'], FI: ['fi', 'sv'], IS: ['is'], EE: ['et'], LV: ['lv'],
  LT: ['lt'], SI: ['sl'], HR: ['hr'], RS: ['sr'], KZ: ['kk', 'ru'], MN: ['mn'],
};

function signalIcon(level) {
  return { ok: 'check', warn: 'alert', high: 'x', info: 'info', unknown: 'help' }[level] || 'info';
}

function signalLabel(level) {
  return { ok: '通过', warn: '留意', high: '高风险', info: '提示', unknown: '未知' }[level] || '提示';
}

function computeRisk() {
  const signals = [];
  const add = (id, level, title, detail) => signals.push({ id, level, title, detail });
  const prof = state.profiles && state.profiles.primary;
  if (!prof) {
    add('noip', 'unknown', '暂无出口数据', '所有 IP 数据源均未返回结果，无法评估风险信号。');
    return { level: 'unknown', label: '待评估', score: 0, signals, summary: '出口数据不足，暂无法评估' };
  }
  const d = prof.data;
  const c = state.consensus;
  const fp = state.fingerprint;

  // 1. 网络类型
  const ct = d.connectionType;
  if (ct === 'isp') add('nettype', 'ok', '运营商网络', `出口 IP 归属于 ISP 网络（${d.isp || '—'}）。`);
  else if (ct === 'hosting') add('nettype', 'warn', '数据中心 / 托管网络', 'ipwho.is 将该网络归类为 hosting（数据中心 / 云服务），常见于 VPN、代理或云主机出口。');
  else if (ct === 'business') add('nettype', 'ok', '商业网络', '出口 IP 归属于商业网络（business），通常不是住宅宽带。');
  else if (ct === 'education') add('nettype', 'info', '教育网络', '出口 IP 归属于教育网络（education）。');
  else add('nettype', 'unknown', '网络类型未知', '未能取得 connection.type 字段，无法判断是住宅、商业还是托管网络。');

  // 2. Cloudflare WARP / Gateway
  const cf = state.sources.find((s) => s.id === 'cf-trace' && s.status === 'ok');
  if (cf) {
    const w = cf.data.extra && cf.data.extra.warp;
    if (w === 'off') add('warp', 'ok', '未检测到 Cloudflare WARP', 'Cloudflare Trace 返回 warp=off。');
    else if (w === 'on' || w === 'plus') add('warp', 'info', 'Cloudflare WARP 已开启', `Cloudflare Trace 返回 warp=${w}，出口经过 Cloudflare WARP。`);
    else add('warp', 'unknown', 'WARP 状态未知', `Cloudflare Trace 返回 warp=${w || '空'}。`);
    if (cf.data.extra && cf.data.extra.gateway === 'on') add('gateway', 'info', 'Cloudflare Gateway 已启用', 'Cloudflare Trace 返回 gateway=on。');
  } else {
    add('warp', 'unknown', 'WARP 状态未知', 'Cloudflare Trace 不可达，无法读取 warp 状态。');
  }

  // 3. 时区一致性
  const sysTz = fp && fp.timezone ? fp.timezone.id : null;
  const ipTz = d.timezone || null;
  if (sysTz && ipTz) {
    const rel = tzRelation(ipTz, sysTz);
    if (rel === 'same') add('tz', 'ok', '时区一致', `系统时区 ${sysTz} 与 IP 归属地时区 ${ipTz} 完全一致。`);
    else if (rel === 'offset') add('tz', 'ok', '时区偏移一致（名称不同）', `系统时区 ${sysTz} 与 IP 时区 ${ipTz} 名称不同，但当前 UTC 偏移相同（${tzOffsetLabel(sysTz)}）。同偏移地区很常见；若你并未在两地之间，也可留意是否为代理节点。`);
    else add('tz', 'warn', '时区不一致', `系统时区为 ${sysTz}（${tzOffsetLabel(sysTz)}），IP 归属地时区为 ${ipTz}（${tzOffsetLabel(ipTz)}）。可能是代理 / VPN、跨境出行或系统时区设置不同。`);
  } else {
    add('tz', 'unknown', '时区无法比较', '缺少系统时区或 IP 时区字段。');
  }

  // 4. 语言与地区
  const lang = fp && fp.language ? fp.language : null;
  if (lang && d.countryCode) {
    const prefix = String(lang).toLowerCase().split('-')[0];
    const expected = COUNTRY_LANGS[String(d.countryCode).toUpperCase()];
    if (!expected) add('lang', 'unknown', '语言无法比较', `浏览器语言 ${lang}；没有 ${d.countryCode} 的常见语言对照，跳过判断。`);
    else if (expected.includes(prefix)) add('lang', 'ok', '语言与 IP 地区相符', `浏览器语言 ${lang} 与 IP 国家 / 地区 ${countryNameZh(d.countryCode)} 的常见语言一致。`);
    else add('lang', 'info', '语言与 IP 地区不同', `浏览器语言 ${lang}，而 IP 位于 ${countryNameZh(d.countryCode)}。可能是语言设置、旅行或代理，仅作参考。`);
  } else {
    add('lang', 'unknown', '语言无法比较', '缺少浏览器语言或 IP 国家代码。');
  }

  // 5. WebRTC
  const wr = state.webrtc;
  if (wr.status === 'done') {
    const wa = webrtcAnalysis();
    if (wa.leak) add('webrtc', 'high', 'WebRTC 暴露了不同的公网 IP', `ICE 候选中的公网地址 ${wa.mismatched.join('、')} 与出口 IP（${wa.exits.join('、')}）不一致，可能绕过代理 / VPN。`);
    else if (wa.publicIps.length && wa.hasExits) add('webrtc', 'ok', 'WebRTC 公网 IP 与出口一致', `STUN 候选返回 ${wa.publicIps.join('、')}，与出口 IP 一致。`);
    else if (wa.publicIps.length) add('webrtc', 'unknown', 'WebRTC 公网 IP 无法比对', `STUN 候选返回 ${wa.publicIps.join('、')}，但出口 IP 数据尚不可用。`);
    else if ((wr.candidates || []).some((x) => x.isMdns)) add('webrtc', 'ok', 'WebRTC 未暴露公网 IP', '只收集到 mDNS（.local）隐藏的主机候选，没有发现公网 srflx 候选。');
    else if ((wr.candidates || []).length) add('webrtc', 'info', 'WebRTC 仅返回本地地址', '只收集到私有 / 本地候选，没有公网地址暴露。');
    else add('webrtc', 'unknown', 'WebRTC 未返回候选地址', '可能被浏览器隐私设置、扩展或网络环境阻止。');
  } else if (wr.status === 'unsupported') {
    add('webrtc', 'unknown', 'WebRTC 不可用', '当前浏览器不支持 RTCPeerConnection。');
  } else {
    add('webrtc', 'unknown', 'WebRTC 检测中', '等待 ICE 候选收集完成。');
  }

  // 6. 双栈归属
  const p4 = state.profiles.v4;
  const p6 = state.profiles.v6;
  if (p4 && p6) {
    const c4 = p4.data.countryCode;
    const c6 = p6.data.countryCode;
    const a4 = asnNumber(p4.data.asn);
    const a6 = asnNumber(p6.data.asn);
    if ((c4 && c6 && c4 !== c6) || (a4 && a6 && a4 !== a6)) {
      const parts = [];
      if (c4 && c6 && c4 !== c6) parts.push(`国家 / 地区 ${c4} ≠ ${c6}`);
      if (a4 && a6 && a4 !== a6) parts.push(`ASN AS${a4} ≠ AS${a6}`);
      add('dualstack', 'info', 'IPv4 与 IPv6 归属不一致', `${parts.join('，')}。可能是双栈分流、代理只接管了其中一种协议，或 GeoIP 数据差异。`);
    } else if (c4 && c6 && a4 && a6) {
      add('dualstack', 'ok', 'IPv4 / IPv6 归属一致', `双栈出口同属 ${countryNameZh(c4)}、AS${a4}。`);
    } else {
      add('dualstack', 'unknown', '双栈归属信息不足', '缺少 IPv4 或 IPv6 的完整归属字段。');
    }
  } else if (p4 || p6) {
    add('dualstack', 'info', '仅检测到单栈出口', p4 ? '当前网络只有 IPv4 出口，未检测到 IPv6。' : '当前网络只有 IPv6 出口，未检测到 IPv4。');
  } else {
    add('dualstack', 'unknown', '双栈信息不可用', '没有可用的出口数据。');
  }

  // 7. DNS ECS
  const dns = dnsSummary();
  if (dns.reachable.length) {
    if (dns.ecs.length) {
      add('dns-ecs', 'warn', 'DNS 解析器转发了子网（ECS）', `${dns.ecs.map((e) => `${e.name}：${e.ecs}${e.related ? '（与出口同子网）' : ''}`).join('；')}。EDNS Client Subnet 会把你的网络子网暴露给权威 DNS，降低隐私。`);
    } else {
      add('dns-ecs', 'ok', 'DoH 解析未携带 ECS 子网', `可达的 ${dns.reachable.length} 个加密 DNS 解析器均未向权威服务器转发客户端子网。`);
    }
  } else if (state.dns.status === 'done') {
    add('dns-ecs', 'unknown', 'DoH 检测不可用', '所有公共 DoH 解析器均不可达，无法检查 ECS。');
  } else {
    add('dns-ecs', 'unknown', 'DNS 检测中', '等待 DoH 查询完成。');
  }

  // 8. 数据源归属一致性
  const ag = prof.agreement;
  if (ag) {
    const conflicts = [];
    if (!ag.country.ok) conflicts.push(`国家 / 地区：${ag.country.values.join(' / ')}`);
    if (!ag.asn.ok) conflicts.push(`ASN：${ag.asn.values.map((v) => `AS${v}`).join(' / ')}`);
    if (!ag.timezone.ok) conflicts.push(`时区：${ag.timezone.values.join(' / ')}`);
    if (conflicts.length) add('geo-conflict', 'warn', '数据源归属判断不一致', `不同数据源对同一出口 IP 的归属存在分歧——${conflicts.join('；')}。`);
    else if (ag.geoCount >= 2) add('geo-consensus', 'ok', '多源归属交叉验证通过', `${ag.geoCount} 个综合数据源对出口 IP 的国家 / 地区、ASN 与时区判断一致${ag.countryCount > ag.geoCount ? `，另有 ${ag.countryCount - ag.geoCount} 个数据源独立确认国家 / 地区` : ''}。`);
  }

  const high = signals.filter((s) => s.level === 'high').length;
  const warn = signals.filter((s) => s.level === 'warn').length;
  const score = high * 2 + warn;
  let level = 'low';
  if (score >= 5) level = 'high';
  else if (score >= 2) level = 'medium';
  else if (score >= 1) level = 'guarded';

  const meta = {
    low: { label: '低', summary: '未发现明显的代理 / VPN 迹象' },
    guarded: { label: '偏低', summary: '有 1 项信号值得留意，整体仍属正常范围' },
    medium: { label: '中等', summary: '存在多项值得核实的信号' },
    high: { label: '较高', summary: '检测到较多代理 / VPN 相关特征' },
  }[level];
  return { level, label: meta.label, score, signals, summary: meta.summary };
}

/* ------------------------------------------------------------
 * 11. 渲染
 * ------------------------------------------------------------ */

function banner(level, ico, title, subHtml) {
  return `<div class="banner ${level}"><span class="banner-ico">${icon(ico)}</span><div class="banner-main"><div class="banner-title">${escapeHtml(title)}</div>${subHtml ? `<p class="banner-sub">${subHtml}</p>` : ''}</div></div>`;
}

function render() {
  analyze();
  const risk = computeRisk();
  state.risk = risk;
  renderHero(risk);
  renderIpCard();
  renderRiskCard(risk);
  renderStackCard();
  renderSources();
  renderDns();
  renderWebRtc();
  renderRiskDetail(risk);
  renderFingerprint();
  updateRerunButton();
}

function renderHero(risk) {
  const statsEl = $('#hero-stats');
  const updatedEl = $('#hero-updated');
  if (!statsEl || !updatedEl) return;
  const ok = state.sources.filter((s) => s.status === 'ok');
  const total = state.sources.length || SOURCE_DEFS.length;
  const lat = median(ok.map((s) => s.latency));
  const c = state.consensus;

  let consistency = { text: '检测中', tone: 'unknown' };
  if (c && c.primaryFamily) {
    if (c.primaryFamily === 'v4' && c.v4.conflict) {
      consistency = { text: '有差异', tone: 'medium' };
    } else {
      const ag = state.profiles.primary && state.profiles.primary.agreement;
      const allOk = ag && ag.country.ok && ag.asn.ok && ag.timezone.ok;
      if (allOk && ag.geoCount >= 2) consistency = { text: '多源一致', tone: 'low' };
      else if (allOk) consistency = { text: 'IP 一致', tone: 'low' };
      else consistency = { text: '部分差异', tone: 'guarded' };
    }
  } else if (state.phase === 'done') {
    consistency = { text: '无数据', tone: 'unknown' };
  }

  const riskTone = ['low', 'guarded', 'medium', 'high'].includes(risk.level) ? risk.level : 'unknown';
  statsEl.innerHTML = `
    <div class="stat"><span class="stat-label">数据源</span><span class="stat-value">${ok.length}<span class="stat-sub">/ ${total} 成功</span></span></div>
    <div class="stat"><span class="stat-label">中位延迟</span><span class="stat-value">${lat == null ? '—' : escapeHtml(fmtMs(lat))}</span></div>
    <div class="stat"><span class="stat-label">出口一致性</span><span class="stat-value is-text tone-${consistency.tone}">${escapeHtml(consistency.text)}</span></div>
    <div class="stat"><span class="stat-label">风险等级</span><span class="stat-value is-text tone-${riskTone}">${escapeHtml(risk.label)}</span></div>
  `;

  if (state.phase === 'done') {
    const secs = state.startedAt && state.finishedAt ? ((state.finishedAt - state.startedAt) / 1000).toFixed(1) : null;
    updatedEl.textContent = `更新于 ${fmtTime(state.finishedAt || new Date())}${secs ? ` · 本轮用时 ${secs} s` : ''} · 所有检测均在本地完成`;
  } else {
    const pendingParts = [];
    if (state.dns.status !== 'done') pendingParts.push('DNS');
    if (state.webrtc.status !== 'done') pendingParts.push('WebRTC');
    updatedEl.textContent = `已返回 ${ok.length}/${total} 个数据源${pendingParts.length ? ` · 正在检测 ${pendingParts.join(' / ')}…` : ' · 正在等待其余数据源…'}`;
  }
}

function renderIpCard() {
  const root = $('#ip-card');
  if (!root) return;
  const p = state.profiles && state.profiles.primary;

  if (!p) {
    if (state.phase === 'done') {
      root.innerHTML = `<div class="lead-inner">
        <div class="lead-top"><div class="kicker-row"><span class="kicker">出口 IP</span><span class="tag tag-warn">未获取到数据</span></div><div class="lead-actions"><button class="btn btn-outline btn-sm" type="button" data-copy-report>${icon('report')}<span>复制摘要</span></button></div></div>
        <div class="ip-empty"><div class="ip-empty-title">暂时无法确定出口 IP</div><p class="ip-empty-text">所有 IP 数据源均未成功返回。可能是当前网络限制了这些公共 API、广告拦截插件拦截了请求，或服务暂时不可用。DNS、WebRTC 与浏览器指纹检测不依赖这些数据源，仍可查看；稍后点击右上角「重新检测」重试。</p></div>
      </div>`;
    } else {
      root.innerHTML = `<div class="lead-inner">
        <div class="lead-top"><div class="kicker-row"><span class="kicker">出口 IP</span><span class="tag tag-neutral"><span class="spinner"></span>检测中</span></div></div>
        <span class="sk sk-ip"></span><span class="sk sk-place"></span><span class="sk sk-block"></span>
      </div>`;
    }
    return;
  }

  const d = p.data;
  const c = p.consensus;
  const fam = p.family;
  const cc = d.countryCode;
  const loc = formatPlace(d);
  const sourceNames = p.fullSources.map((s) => s.name);
  if (p.enrichUsed) sourceNames.push(`${p.enrichUsed.sourceName}（补充）`);
  if (p.extraSources && p.extraSources.length) sourceNames.push(...p.extraSources.map((s) => s.name));
  const tz = d.timezone || null;
  const sysTz = state.fingerprint && state.fingerprint.timezone ? state.fingerprint.timezone.id : null;
  const tzRel = tzRelation(tz, sysTz);
  const tzSub = [
    d.timezoneAbbr || (tz ? tzOffsetLabel(tz) : ''),
    tzRel === 'same' ? '与系统时区一致' : tzRel === 'offset' ? '与系统时区偏移相同' : tzRel === 'diff' ? '与系统时区不同' : '',
  ].filter(Boolean).join(' · ');
  const ispName = d.isp || d.org || null;
  const orgKey = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ispSub = [d.org, d.asnName].find((v) => v && v !== ispName && orgKey(v).slice(0, 10) !== orgKey(ispName).slice(0, 10)) || '';
  const secondary = state.profiles.secondary;
  const dualHint = secondary ? `另有 ${secondary.family === 'v6' ? 'IPv6' : 'IPv4'} 出口` : '';
  const conflictHtml = c.conflict
    ? `<div class="ip-warn">同一协议族出现多个出口地址：${escapeHtml(c.others.map((o) => `${o.ip}（${o.count} 个源）`).join('、'))}。可能是个别数据源异常、多出口负载均衡或分流。</div>`
    : '';
  const statusTag = c.conflict
    ? '<span class="tag tag-warn">数据源不一致</span>'
    : `<span class="tag tag-ok">共识 ${c.count}/${c.total}</span>`;
  const famTag = `<span class="tag ${fam === 'v4' ? 'tag-blue' : 'tag-info'}">${fam === 'v4' ? 'IPv4' : 'IPv6'}</span>`;
  const coordSub = d.postal ? `邮编 ${d.postal}` : '近似位置 · WGS84';

  root.innerHTML = `<div class="lead-inner">
    <div class="lead-top">
      <div class="kicker-row"><span class="kicker">出口 IP</span>${famTag}${statusTag}</div>
      <div class="lead-actions">
        <button class="btn btn-outline btn-sm" type="button" data-copy="${escapeHtml(p.ip)}">${icon('copy')}<span>复制 IP</span></button>
        <button class="btn btn-outline btn-sm" type="button" data-copy-report>${icon('report')}<span>复制摘要</span></button>
      </div>
    </div>
    <div class="ip-headline">
      <div class="ip-value-wrap"><span class="ip-value ${fam === 'v6' ? 'is-v6' : ''}" id="primary-ip">${escapeHtml(p.ip)}</span></div>
      <button class="copy-icon" type="button" data-copy="${escapeHtml(p.ip)}" aria-label="复制出口 IP" title="复制出口 IP">${icon('copy')}</button>
    </div>
    <div class="ip-place">
      ${cc ? `<span class="cc-badge">${escapeHtml(cc)}</span>` : ''}
      <span class="place-text">${escapeHtml(loc)}</span>
      ${dualHint ? `<span class="dual-hint">${escapeHtml(dualHint)}</span>` : ''}
    </div>
    ${conflictHtml}
    <div class="ip-details">
      <div class="detail"><span class="detail-label">运营商</span><span class="detail-value">${escapeHtml(ispName || '—')}</span>${ispSub ? `<span class="detail-sub">${escapeHtml(ispSub)}</span>` : ''}</div>
      <div class="detail"><span class="detail-label">ASN</span><span class="detail-value mono">${escapeHtml(d.asn || '—')}</span><span class="detail-sub">${escapeHtml(d.asn ? networkTypeLabel(d.connectionType) : '—')}</span></div>
      <div class="detail"><span class="detail-label">时区</span><span class="detail-value mono">${escapeHtml(tz || '—')}</span><span class="detail-sub">${escapeHtml(tzSub || '—')}</span></div>
      <div class="detail"><span class="detail-label">经纬度</span><span class="detail-value mono">${escapeHtml(fmtCoord(d.lat, d.lon))}</span><span class="detail-sub">${escapeHtml(coordSub)}</span></div>
    </div>
    <div class="ip-foot">
      <span>归属来源：${escapeHtml(sourceNames.join(' + ') || '暂无归属数据')}</span>
      <span>${state.phase === 'done' ? `更新于 ${fmtTime(state.finishedAt)}` : '正在交叉验证…'}</span>
    </div>
  </div>`;
}

function renderRiskCard(risk) {
  const root = $('#risk-card');
  if (!root) return;
  root.dataset.tone = risk.level;
  const active = { low: 1, guarded: 2, medium: 3, high: 4, unknown: 0 }[risk.level] || 0;
  const segs = Array.from({ length: 4 }, (_, i) => `<span class="meter-seg ${i < active ? 'on' : ''}"></span>`).join('');
  const weight = { high: 0, warn: 1, info: 2, unknown: 3, ok: 4 };
  const top = [...risk.signals].sort((a, b) => weight[a.level] - weight[b.level]).slice(0, 3);
  root.innerHTML = `<div class="side-inner">
    <div class="kicker-row"><span class="kicker">风险速览</span><span class="tag tag-neutral">启发式</span></div>
    <div class="risk-top tone-${risk.level}">
      <div class="risk-level"><span class="risk-label">${escapeHtml(risk.label)}</span><span class="risk-suffix">风险</span></div>
      <p class="risk-summary">${escapeHtml(risk.summary)}</p>
      <div class="meter" role="img" aria-label="风险等级：${escapeHtml(risk.label)}">${segs}</div>
    </div>
    <ul class="mini-signals">${top.map((s) => `<li class="lvl-${s.level}"><span class="sq" aria-hidden="true"></span><span>${escapeHtml(s.title)}</span></li>`).join('')}</ul>
    <a class="text-link" href="#risk">查看全部 ${risk.signals.length} 项信号 <span aria-hidden="true">→</span></a>
  </div>`;
}

function renderStackCard() {
  const root = $('#stack-card');
  if (!root) return;
  const rows = ['v4', 'v6'].map((fam) => {
    const p = state.profiles && state.profiles[fam];
    const label = fam === 'v4' ? 'IPv4' : 'IPv6';
    if (!p) {
      const loading = state.phase !== 'done';
      return `<div class="stack-row"><div class="stack-top"><span class="fam-label fam-${fam}">${label}</span><span class="stack-absent">${loading ? '检测中…' : `未检测到 ${label} 出口`}</span></div></div>`;
    }
    const d = p.data;
    const metaParts = [];
    if (d.countryCode) metaParts.push(`<span class="cc-badge">${escapeHtml(d.countryCode)}</span>`);
    const place = formatPlace(d);
    if (place !== '—') metaParts.push(`<span>${escapeHtml(place)}</span>`);
    if (d.isp || d.org) metaParts.push(`<span>${escapeHtml(d.isp || d.org)}</span>`);
    if (d.asn) metaParts.push(`<span class="asn-tag">${escapeHtml(d.asn)}</span>`);
    return `<div class="stack-row">
      <div class="stack-top"><span class="fam-label fam-${fam}">${label}</span><span class="stack-ip">${escapeHtml(p.ip)}</span><button class="copy-mini" type="button" data-copy="${escapeHtml(p.ip)}" aria-label="复制 ${label} 地址" title="复制 ${label} 地址">${icon('copy')}</button></div>
      <div class="stack-meta">${metaParts.join('') || '<span class="muted">暂无归属数据</span>'}</div>
    </div>`;
  }).join('');
  const cf = state.sources.find((s) => s.id === 'cf-trace' && s.status === 'ok');
  const cfExtra = cf && cf.data ? cf.data.extra : null;
  const foot = cfExtra
    ? `<div class="stack-foot"><span>CF 边缘 ${escapeHtml(cfExtra.colo || '—')}</span><span>${escapeHtml(cfExtra.tls || '—')}</span><span>${escapeHtml(cfExtra.http || '—')}</span><span>WARP ${escapeHtml(cfExtra.warp || '—')}</span></div>`
    : '';
  root.innerHTML = `<div class="side-inner">
    <div class="kicker-row"><span class="kicker">双栈出口</span><span class="tag tag-neutral">IPv4 / IPv6</span></div>
    <div class="stack-rows">${rows}</div>${foot}
  </div>`;
}

function sourceAgreementHtml() {
  const c = state.consensus;
  if (!c || !c.primaryFamily) {
    if (state.phase === 'done') {
      return `<div class="consensus high"><span class="consensus-ico high">${icon('x')}</span><div class="consensus-main"><div class="consensus-title">所有 IP 数据源均未成功返回</div><p class="consensus-sub">可能是当前网络限制了这些公共 API、广告拦截插件拦截了请求，或服务暂时不可用。DNS、WebRTC 与浏览器指纹检测不依赖这些 IP 数据源，仍可正常查看。</p></div></div>`;
    }
    return `<div class="consensus neutral"><span class="consensus-ico neutral"><span class="spinner"></span></span><div class="consensus-main"><div class="consensus-title">正在并行请求多个数据源…</div><p class="consensus-sub">结果会随着每个数据源返回实时更新，单个源超时不会阻塞其他源。</p></div></div>`;
  }
  const p = state.profiles.primary;
  const ag = p.agreement;
  const cons = c[p.family];
  const chips = [];
  for (const fam of ['v4', 'v6']) {
    const cc = c[fam];
    if (!cc) continue;
    chips.push(`<span class="chip ${cc.conflict ? 'warn' : 'ok'}">${fam === 'v4' ? 'IPv4' : 'IPv6'} ${escapeHtml(cc.ip)} · ${cc.count}/${cc.total} 源${cc.conflict ? '不一致' : '一致'}</span>`);
  }
  if (ag.country.known) chips.push(`<span class="chip ${ag.country.ok ? 'ok' : 'warn'}">国家 / 地区 ${ag.country.ok ? '一致' : '冲突'} · ${escapeHtml(ag.country.values.map((v) => countryNameZh(v)).join(' / '))}（${ag.countryCount} 源）</span>`);
  else chips.push('<span class="chip neutral">国家 / 地区 未验证</span>');
  if (ag.asn.known) chips.push(`<span class="chip ${ag.asn.ok ? 'ok' : 'warn'}">ASN ${ag.asn.ok ? '一致' : '冲突'} · ${escapeHtml(ag.asn.values.map((v) => `AS${v}`).join(' / '))}</span>`);
  else chips.push('<span class="chip neutral">ASN 未验证</span>');
  if (ag.timezone.known) chips.push(`<span class="chip ${ag.timezone.ok ? 'ok' : 'warn'}">时区 ${ag.timezone.ok ? '一致' : '冲突'} · ${escapeHtml(ag.timezone.values.join(' / '))}</span>`);
  else chips.push('<span class="chip neutral">时区 未验证</span>');
  if (ag.geoCount >= 2) chips.push(`<span class="chip ok">${ag.geoCount} 个综合源交叉验证</span>`);
  else if (ag.geoCount === 1) chips.push('<span class="chip neutral">仅 1 个综合源，归属无法交叉验证</span>');
  else chips.push('<span class="chip neutral">暂无综合归属源</span>');

  const conflict = cons.conflict || !ag.country.ok || !ag.asn.ok || !ag.timezone.ok;
  const famLabel = p.family === 'v4' ? 'IPv4' : 'IPv6';
  let cls; let ico; let title; let sub;
  if (cons.conflict) {
    cls = 'warn'; ico = 'alert';
    title = '出口 IP 存在分歧';
    sub = `${famLabel} 数据源返回了多个不同地址：${escapeHtml(cons.others.map((o) => `${o.ip}（${o.count} 个源）`).join('、'))}。可能是多出口负载均衡、分流代理，或个别 API 返回了不同协议族。`;
  } else if (conflict) {
    cls = 'warn'; ico = 'alert';
    title = '出口 IP 一致，但归属数据有分歧';
    sub = `${cons.count}/${cons.total} 个数据源返回同一个 ${famLabel} 地址；${ag.geoCount} 个综合源对归属的判断存在差异，详见下方标签与数据源明细。`;
  } else if (ag.geoCount >= 2) {
    cls = ''; ico = 'check';
    title = '多源结果一致';
    const extraCountry = ag.countryCount > ag.geoCount ? `，另有 ${ag.countryCount - ag.geoCount} 个数据源独立确认国家 / 地区` : '';
    sub = `${cons.count}/${cons.total} 个数据源返回同一个 ${famLabel} 地址（${escapeHtml(cons.ip)}）；${ag.geoCount} 个综合数据源的归属字段相互印证${extraCountry}。`;
  } else if (ag.geoCount === 1) {
    cls = ''; ico = 'check';
    title = '出口 IP 一致，归属来自单一综合源';
    sub = `${cons.count}/${cons.total} 个数据源返回同一个地址（${escapeHtml(cons.ip)}）；目前只有 1 个综合源给出归属字段，其余为纯 IP 回显源，无法交叉验证归属。`;
  } else {
    cls = 'neutral'; ico = 'info';
    title = '出口 IP 一致';
    sub = `${cons.count}/${cons.total} 个数据源返回同一个地址（${escapeHtml(cons.ip)}），但暂无可用的归属字段。`;
  }
  return `<div class="consensus ${cls || 'ok'}"><span class="consensus-ico ${cls}">${icon(ico)}</span><div class="consensus-main"><div class="consensus-title">${escapeHtml(title)}</div><p class="consensus-sub">${sub}</p><div class="chips">${chips.join('')}</div></div></div>`;
}

function sourceRowHtml(src) {
  const pending = src.status === 'pending';
  const ok = src.status === 'ok';
  const d = src.data || {};
  const fam = ok ? ipFamily(d.ip) : null;
  const cons = fam ? state.consensus && state.consensus[fam] : null;
  const match = ok && cons ? normIp(cons.ip) === normIp(d.ip) : null;
  const rowCls = pending ? 'is-pending' : ok ? '' : 'is-error';
  const variant = src.variant ? `<span class="src-variant">${escapeHtml(src.variant)}</span>` : '';
  const sourceCell = `<div class="src"><span class="src-badge" style="--src:${src.color};--src-ink:${src.ink || '#fff'}">${escapeHtml(src.badge || 'IP')}</span><span class="src-text"><span class="src-name">${escapeHtml(src.name)}${variant}</span><span class="src-host">${escapeHtml(src.host)}</span></span></div>`;
  let ipCell = '<span class="muted">—</span>';
  let geoCell = '<span class="muted">—</span>';
  let ispCell = '<span class="muted">—</span>';
  let latCell = '<span class="muted">—</span>';
  let statusCell = '<span class="status status-pending"><span class="spinner"></span>检测中</span>';

  if (ok) {
    ipCell = `<span class="ip-group ${fam === 'v6' ? 'is-v6' : ''}"><span class="ip-cell">${escapeHtml(d.ip)}</span><span class="fam-dot fam-${fam}">${fam}</span></span>`;
    const place = formatPlace(d);
    geoCell = place !== '—' ? `<span class="geo-cell">${escapeHtml(place)}</span>` : '<span class="muted">—</span>';
    const ispParts = [];
    if (d.isp || d.org) ispParts.push(`<span>${escapeHtml(d.isp || d.org)}</span>`);
    if (d.asn) ispParts.push(`<span class="asn-tag">${escapeHtml(d.asn)}</span>`);
    if (ispParts.length) ispCell = ispParts.join('');
    if (src.latency != null) {
      const pct = Math.max(6, Math.min(100, Math.round((src.latency / 3000) * 100)));
      const barCls = src.latency < 450 ? '' : src.latency < 1200 ? 'mid' : 'slow';
      latCell = `<span class="lat"><span class="lat-num">${escapeHtml(fmtMs(src.latency))}</span><span class="lat-bar"><i class="${barCls}" style="width:${pct}%"></i></span></span>`;
    }
    statusCell = match === false
      ? '<span class="status status-warn">不一致</span>'
      : `<span class="status status-ok">${icon('check')}一致</span>`;
  } else if (src.status === 'error') {
    const label = (src.error && src.error.label) || '失败';
    statusCell = `<span class="status status-error">${escapeHtml(label)}</span>`;
  }

  const rowTitle = src.status === 'error'
    ? ` title="${escapeHtml(`${src.name}：${(src.error && (src.error.message || src.error.label)) || '请求失败'}`)}"`
    : '';
  return `<tr class="${rowCls}"${rowTitle}>
    <td class="td-source" data-label="数据源">${sourceCell}</td>
    <td data-label="出口 IP">${ipCell}</td>
    <td data-label="归属地">${geoCell}</td>
    <td data-label="运营商 / ASN">${ispCell}</td>
    <td data-label="延迟">${latCell}</td>
    <td class="td-status" data-label="状态">${statusCell}</td>
  </tr>`;
}

function renderSources() {
  const countEl = $('#sources-count');
  const summaryEl = $('#sources-summary');
  const tableEl = $('#sources-table');
  if (!summaryEl || !tableEl) return;
  const okCount = state.sources.filter((s) => s.status === 'ok').length;
  if (countEl) countEl.textContent = state.phase === 'loading' && !okCount ? '检测中' : `${okCount} / ${state.sources.length} 成功`;
  summaryEl.innerHTML = sourceAgreementHtml();
  const rows = state.sources.map(sourceRowHtml).join('');
  tableEl.innerHTML = `<table class="src-table"><thead><tr><th>数据源</th><th>出口 IP</th><th>归属地</th><th>运营商 / ASN</th><th>延迟</th><th>状态</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function renderDns() {
  const root = $('#dns-body');
  if (!root) return;
  const rows = state.dns.resolvers || [];
  const reachable = rows.filter((r) => r.status === 'ok');
  const ecs = reachable.filter((r) => r.ecs).map((r) => ({ name: r.name, ecs: r.ecs, related: ecsRelated(r.ecs) }));

  let head;
  if (!reachable.length && state.dns.status !== 'done') {
    head = banner('', 'clock', '正在通过公共 DoH 解析器查询…', `并行测试 ${rows.length} 个加密 DNS 解析器，检查可达性、解析器出口 IP 与 ECS 子网。`);
  } else if (!reachable.length) {
    head = banner('high', 'x', 'DoH 检测不可用', '当前网络无法访问任何公共加密 DNS 解析器（可能是网络限制、CORS 或服务暂时不可用）。这不等于 DNS 泄露，只是本项无法检测。');
  } else if (ecs.length) {
    const sub = `${escapeHtml(reachable.map((r) => r.name).join('、'))} 有响应；其中 ${ecs.length} 个解析器返回了 ECS 子网：${escapeHtml(ecs.map((e) => `${e.name} ${e.ecs}${e.related ? '（与出口同子网）' : ''}`).join('；'))}。`;
    head = banner('warn', 'alert', `加密 DNS 可达 ${reachable.length}/${rows.length}，发现 ECS 子网转发`, sub);
  } else {
    const sub = `${escapeHtml(reachable.map((r) => r.name).join('、'))} 有响应；未发现解析器向权威 DNS 转发客户端子网（ECS）。解析器出口 IP 与你的出口 IP 不同属于正常现象——公共 DoH 由服务商代你递归解析。`;
    head = banner('ok', 'check', `加密 DNS 可达 ${reachable.length}/${rows.length}，未发现 ECS 子网转发`, sub);
  }

  const tiles = rows.map((r) => {
    let status;
    if (r.status === 'ok') status = `<span class="status status-ok">${icon('check')}可达</span>`;
    else if (r.status === 'error') status = `<span class="status status-error">${escapeHtml((r.error && r.error.label) || '失败')}</span>`;
    else status = '<span class="status status-pending"><span class="spinner"></span>检测中</span>';

    let ipHtml = '<span class="muted">—</span>';
    if (r.status === 'ok') {
      const ips = r.resolverIps || [];
      ipHtml = ips.length ? ips.map((ip) => `<span class="mono">${escapeHtml(ip)}</span>`).join('<br>') : '<span class="muted">未返回出口 IP</span>';
    }
    let ecsHtml = '<span class="muted">—</span>';
    if (r.status === 'ok') {
      if (r.ecs) {
        const rel = ecsRelated(r.ecs);
        ecsHtml = `<span class="tag tag-warn">${escapeHtml(r.ecs)}${rel ? ' · 同出口子网' : ''}</span>`;
      } else {
        ecsHtml = '<span class="tag tag-ok">未携带</span>';
      }
    }
    const latHtml = r.status === 'ok' && r.latency != null ? `<span class="mono">${escapeHtml(fmtMs(r.latency))}</span>` : '<span class="muted">—</span>';
    const errHtml = r.status === 'error' ? `<div class="dns-error">${escapeHtml((r.error && (r.error.message || r.error.label)) || '请求失败')}</div>` : '';
    return `<div class="dns-tile dns-${r.id} ${r.status === 'error' ? 'is-error' : ''}">
      <div class="dns-head"><div><div class="dns-name">${escapeHtml(r.fullName)}</div><div class="dns-host mono">${escapeHtml(r.host)}</div></div>${status}</div>
      <div class="dns-rows">
        <div class="dns-row"><span>解析器出口 IP</span><span>${ipHtml}</span></div>
        <div class="dns-row"><span>ECS 子网</span><span>${ecsHtml}</span></div>
        <div class="dns-row"><span>延迟</span><span>${latHtml}</span></div>
      </div>
      ${errHtml}
    </div>`;
  }).join('');

  const note = `<div class="note"><span class="note-ico">${icon('info')}</span><div><strong>这是 DNS 泄露检测吗？</strong><p>纯静态页面无法观察你的系统解析器实际走了哪条 DNS。这里检测的是：公共加密 DNS（DoH）是否可达、解析器出口 IP，以及解析器是否向权威 DNS 转发你的子网（ECS）。真正的 DNS 泄露测试需要权威 DNS 服务器记录随机子域查询的来源——那需要一个后端；本站坚持零后端，所以只做能力边界内的诚实检查。</p></div></div>`;
  root.innerHTML = head + `<div class="dns-grid">${tiles}</div>` + note;
}

function renderWebRtc() {
  const root = $('#webrtc-body');
  const stateEl = $('#webrtc-state');
  if (!root) return;
  const wr = state.webrtc;
  const wa = webrtcAnalysis();
  const sorted = [...(wr.candidates || [])].sort((a, b) => ({ host: 0, srflx: 1, prflx: 2, relay: 3 }[a.type] ?? 9) - ({ host: 0, srflx: 1, prflx: 2, relay: 3 }[b.type] ?? 9));
  let pill = '检测中';
  let html = '';

  const candTable = () => {
    if (!sorted.length) return '';
    const rows = sorted.map((c) => {
      const mismatch = c.isPublic && wa.hasExits && !wa.exits.includes(normIp(c.address));
      let note = '—';
      let noteCls = '';
      if (c.isMdns) note = 'mDNS 隐藏';
      else if (c.isPublic && c.type === 'host') { note = '公网主机地址'; noteCls = 'warn'; }
      else if (c.isPublic) { note = mismatch ? '与出口不一致' : '与出口一致'; noteCls = mismatch ? 'high' : ''; }
      else if (c.isIp) note = '私有 / 本地地址';
      const addrText = c.isMdns ? `${c.address.slice(0, 8)}…${c.address.slice(-11)}` : c.address;
      return `<tr>
        <td><span class="type-badge ${escapeHtml(c.type)}">${escapeHtml(c.type)}</span></td>
        <td class="cand-addr"><span title="${escapeHtml(c.address)}">${escapeHtml(addrText)}</span>${c.isMdns ? ' <span class="tag-mini">mDNS</span>' : ''}</td>
        <td class="mono">${escapeHtml(c.port)}</td>
        <td class="mono">${escapeHtml(String(c.protocol || '').toUpperCase())}</td>
        <td class="cand-note ${noteCls}">${escapeHtml(note)}</td>
      </tr>`;
    }).join('');
    return `<div class="cand-wrap"><table class="cand-table"><thead><tr><th>类型</th><th>地址</th><th>端口</th><th>协议</th><th>判断</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  };

  if (wr.status === 'unsupported') {
    pill = '不可用';
    html = banner('', 'help', '当前浏览器不支持 WebRTC', '未找到 RTCPeerConnection，无法进行候选地址检测。') + `<div class="note"><span class="note-ico">${icon('info')}</span><div>这不代表存在泄露，只是本项检测不可用。</div></div>`;
  } else if (wr.status !== 'done') {
    if (!sorted.length) {
      html = banner('', 'clock', '正在收集 ICE 候选地址…', `通过 STUN 服务器探测，最多等待约 ${Math.round(WEBRTC_TIMEOUT / 1000)} 秒；浏览器隐私设置可能会隐藏本地地址。`);
    } else {
      html = banner('', 'clock', `已收集 ${sorted.length} 个候选，等待更多 STUN 响应…`, '收集完成后会自动比对出口 IP。') + candTable();
    }
  } else {
    if (wa.leak) {
      pill = '发现不一致';
      html = banner('high', 'alert', 'WebRTC 暴露了与出口不一致的公网 IP', `ICE 候选中的公网地址 <span class="mono">${escapeHtml(wa.mismatched.join('、'))}</span> 与你的出口 IP（<span class="mono">${escapeHtml(wa.exits.join('、'))}</span>）不同，可能绕过代理 / VPN 泄露真实地址。`) + candTable();
    } else if (wa.publicIps.length && wa.hasExits) {
      pill = '出口一致';
      html = banner('ok', 'check', 'WebRTC 公网 IP 与出口 IP 一致', `STUN 返回的公网候选为 <span class="mono">${escapeHtml(wa.publicIps.join('、'))}</span>，与出口 IP 一致，未发现绕过代理的额外地址。`) + candTable();
    } else if (wa.publicIps.length) {
      pill = '公网 IP 可见';
      html = banner('info', 'info', 'WebRTC 返回了公网 IP', `STUN 返回 <span class="mono">${escapeHtml(wa.publicIps.join('、'))}</span>，但出口 IP 数据源尚未成功返回，无法判断是否一致。`) + candTable();
    } else if (sorted.some((c) => c.isMdns)) {
      pill = '未暴露公网 IP';
      html = banner('ok', 'check', '未发现公网 IP 泄露', '只收集到 mDNS（<span class="mono">.local</span>）隐藏的主机候选，浏览器没有把公网地址暴露给网页。') + candTable();
    } else if (sorted.length) {
      pill = '仅本地地址';
      html = banner('ok', 'shield', '仅返回本地 / 私有地址', 'ICE 候选中没有公网地址，不会泄露你的公网 IP。') + candTable();
    } else {
      pill = '未返回候选';
      html = banner('', 'help', '未收集到候选地址', '可能被浏览器隐私设置、扩展或防火墙阻止。这通常不是坏事，但无法据此判断是否泄露。');
    }
    html += `<div class="note"><span class="note-ico">${icon('info')}</span><div><strong>为什么 WebRTC 会泄露 IP？</strong><p>WebRTC 直连 STUN 服务器时可能绕过代理，暴露真实公网 IP。现代浏览器通常用 mDNS 隐藏本地主机地址；如果这里出现与出口 IP 不同的公网地址，请检查浏览器的 WebRTC 隐私设置或代理的 UDP 处理策略。</p></div></div>`;
  }

  if (stateEl) stateEl.textContent = pill;
  root.innerHTML = html;
}

function renderRiskDetail(risk) {
  const root = $('#risk-body');
  if (!root) return;
  const active = { low: 1, guarded: 2, medium: 3, high: 4, unknown: 0 }[risk.level] || 0;
  const segs = Array.from({ length: 4 }, (_, i) => `<span class="meter-seg ${i < active ? 'on' : ''}"></span>`).join('');
  const signalsHtml = risk.signals.map((s) => `<li class="signal lvl-${s.level}">
    <span class="signal-ico">${icon(signalIcon(s.level))}</span>
    <div class="signal-body"><div class="signal-title">${escapeHtml(s.title)}<span class="signal-tag">${signalLabel(s.level)}</span></div><p>${escapeHtml(s.detail)}</p></div>
  </li>`).join('');
  root.innerHTML = `<div class="risk-detail-head"><div class="risk-top tone-${risk.level}">
      <div class="risk-level"><span class="risk-label">${escapeHtml(risk.label)}</span><span class="risk-suffix">风险</span></div>
      <p class="risk-summary">${escapeHtml(risk.summary)}</p>
      <div class="meter" role="img" aria-label="风险等级：${escapeHtml(risk.label)}">${segs}</div>
    </div></div>
    <ul class="signal-list">${signalsHtml}</ul>
    <div class="note"><span class="note-ico">${icon('info')}</span><div><strong>这只是启发式判断，不是断言。</strong><p>企业网络、云桌面、跨境出行、隐私浏览器、mDNS 行为或 GeoIP 误差都可能触发提示。信号“通过”也不代表绝对没有代理；请结合实际情况判断。</p></div></div>`;
}

function renderFingerprint() {
  const root = $('#fp-body');
  if (!root) return;
  const fp = state.fingerprint;
  if (!fp) {
    root.innerHTML = '<span class="sk sk-block"></span>';
    return;
  }
  const ipTz = state.profiles && state.profiles.primary ? state.profiles.primary.data.timezone : null;
  const tzRel = ipTz ? tzRelation(ipTz, fp.timezone.id) : null;
  const tzTag = tzRel === 'same'
    ? '<span class="tag-mini ok">与 IP 时区一致</span>'
    : tzRel === 'offset'
      ? '<span class="tag-mini info">与 IP 时区偏移相同</span>'
      : tzRel === 'diff'
        ? '<span class="tag-mini warn">与 IP 时区不同</span>'
        : '';
  const screenStr = fp.screen.w && fp.screen.h
    ? `${fp.screen.w} × ${fp.screen.h} · DPR ${fp.screen.dpr} · ${fp.screen.colorDepth ?? '—'} bit`
    : `未提供（DPR ${fp.screen.dpr} · ${fp.screen.colorDepth ?? '—'} bit）`;
  const touchStr = `${fp.maxTouchPoints} 点 · ${fp.coarsePointer ? '粗指针（触屏）' : '细指针（鼠标）'}`;
  const uaDataStr = fp.uaData
    ? `<span class="mono">${escapeHtml(fp.uaData.brands || '—')}</span><span class="kv-tags"><span class="tag-mini">${fp.uaData.mobile ? '移动设备' : '非移动设备'}</span></span>`
    : '<span class="muted">浏览器未提供 User-Agent Client Hints</span>';
  const rows = [
    ['用户代理（UA）', `<span class="mono">${escapeHtml(fp.ua)}</span>`, 'kv-wide'],
    ['UA 品牌（Client Hints）', uaDataStr, ''],
    ['平台', `<span class="mono">${escapeHtml(fp.platform)}</span>`, ''],
    ['浏览器语言', `<span class="mono">${escapeHtml(fp.languages.join(', ') || '—')}</span>`, ''],
    ['系统时区', `<span class="mono">${escapeHtml(fp.timezone.id || '—')}</span> · ${escapeHtml(fp.timezone.offsetLabel || '—')}${tzTag ? `<span class="kv-tags">${tzTag}</span>` : ''}`, ''],
    ['时区偏移', `<span class="mono">${escapeHtml(fp.timezone.offsetLabel || '—')}</span>`, ''],
    ['屏幕', `<span class="mono">${escapeHtml(screenStr)}</span>`, ''],
    ['视口', `<span class="mono">${fp.viewport.w} × ${fp.viewport.h}</span>`, ''],
    ['CPU 逻辑线程', `<span class="mono">${escapeHtml(fp.hardwareConcurrency == null ? '未提供' : String(fp.hardwareConcurrency))}</span>`, ''],
    ['设备内存', `<span class="mono">${escapeHtml(fp.deviceMemory)}</span>`, ''],
    ['触控能力', `<span class="mono">${escapeHtml(touchStr)}</span>`, ''],
    ['Cookie', `<span class="mono">${fp.cookieEnabled ? '已启用' : '已禁用'}</span>`, ''],
    ['隐私信号', `<span class="mono">DNT ${escapeHtml(fp.dnt)} · GPC ${escapeHtml(fp.gpc)}</span>`, ''],
    ['WebGL 厂商', `<span class="mono">${escapeHtml(fp.webgl.vendor)}</span>`, ''],
    ['WebGL 渲染器', `<span class="mono">${escapeHtml(fp.webgl.renderer)}</span>`, ''],
    ['Canvas 哈希', `<span class="mono">${escapeHtml(fp.canvasHash ? `#${fp.canvasHash}` : '不可用')}</span>`, ''],
  ];
  const kvHtml = rows.map(([label, value, cls]) => `<div class="kv ${cls}"><span class="kv-label">${escapeHtml(label)}</span><span class="kv-value">${value}</span></div>`).join('');
  root.innerHTML = `<div class="fp-hero">
      <div><span class="kicker">本地指纹 ID</span><div class="fp-id" id="fp-id">${escapeHtml(formatFpId(fp.fpId))}</div><p class="fp-note">由 UA、平台、语言、时区、屏幕、CPU / 内存、WebGL 与 Canvas 哈希在本地组合后哈希得到；不会上传，也不会写入存储。相同设备与浏览器通常保持稳定，更换浏览器或隐私插件后会变化。</p></div>
      <button class="btn btn-dark btn-sm" type="button" data-copy="${escapeHtml(fp.fpId)}">${icon('copy')}<span>复制 ID</span></button>
    </div>
    <div class="kv-grid">${kvHtml}</div>`;
}

function updateRerunButton() {
  const btn = $('#rerun');
  if (btn) btn.classList.toggle('is-loading', state.phase === 'loading');
}

/* ------------------------------------------------------------
 * 12. 报告、复制与主题
 * ------------------------------------------------------------ */

function buildReport() {
  const lines = [];
  lines.push('IPScope · 网络出口体检摘要');
  lines.push(`时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`);
  const p = state.profiles && state.profiles.primary;
  if (p) {
    const d = p.data;
    lines.push(`主出口：${p.ip}（${p.family === 'v4' ? 'IPv4' : 'IPv6'}）`);
    lines.push(`归属地：${formatPlace(d)}`);
    lines.push(`运营商：${d.isp || d.org || '—'}${d.asn ? `（${d.asn}）` : ''}`);
    lines.push(`时区：${d.timezone || '—'}`);
    lines.push(`经纬度：${fmtCoord(d.lat, d.lon)}`);
  } else {
    lines.push('主出口：未获取到数据');
  }
  const c = state.consensus;
  if (c && c.v4) lines.push(`IPv4：${c.v4.ip}（${c.v4.count}/${c.v4.total} 源一致）`);
  if (c && c.v6) lines.push(`IPv6：${c.v6.ip}（${c.v6.count}/${c.v6.total} 源一致）`);
  lines.push(`IP 数据源：${state.sources.filter((s) => s.status === 'ok').length}/${state.sources.length} 成功`);
  const ds = dnsSummary();
  lines.push(`DNS / DoH：${ds.reachable.length}/${ds.total} 可达；ECS：${ds.ecs.length ? ds.ecs.map((e) => `${e.name} ${e.ecs}`).join('；') : '未发现'}`);
  if (state.webrtc.status === 'done') {
    const wa = webrtcAnalysis();
    if (wa.leak) lines.push(`WebRTC：公网 IP 与出口不一致（${wa.mismatched.join(', ')}）`);
    else if (wa.publicIps.length && wa.hasExits) lines.push(`WebRTC：与出口一致（${wa.publicIps.join(', ')}）`);
    else if (wa.publicIps.length) lines.push(`WebRTC：公网 IP 可见（${wa.publicIps.join(', ')}），出口未知`);
    else if ((state.webrtc.candidates || []).some((x) => x.isMdns)) lines.push('WebRTC：仅 mDNS 隐藏的主机候选');
    else if ((state.webrtc.candidates || []).length) lines.push('WebRTC：仅本地 / 私有地址');
    else lines.push('WebRTC：未返回候选地址');
  }
  if (state.risk) lines.push(`风险速览：${state.risk.label}（${state.risk.summary}）`);
  if (state.fingerprint) lines.push(`本地指纹 ID：${state.fingerprint.fpId}`);
  lines.push('说明：数据来自第三方公共 API 与浏览器本地特征，仅供参考，不构成安全结论。');
  return lines.join('\n');
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function flashButton(btn, ok) {
  if (btn.dataset.flashing === '1') return;
  btn.dataset.flashing = '1';
  const label = btn.querySelector('span');
  const hadLabel = !!label;
  const originalText = label ? label.textContent : '';
  const originalHtml = btn.innerHTML;
  if (hadLabel) label.textContent = ok ? '已复制' : '复制失败';
  else btn.innerHTML = icon(ok ? 'check' : 'x');
  btn.classList.toggle('is-done', ok);
  setTimeout(() => {
    if (hadLabel) label.textContent = originalText;
    else btn.innerHTML = originalHtml;
    btn.classList.remove('is-done');
    delete btn.dataset.flashing;
  }, 1400);
}

async function onDocumentClick(event) {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const copyBtn = target.closest('[data-copy]');
  if (copyBtn) {
    const ok = await copyText(copyBtn.getAttribute('data-copy') || '');
    flashButton(copyBtn, ok);
    return;
  }
  const reportBtn = target.closest('[data-copy-report]');
  if (reportBtn) {
    const ok = await copyText(buildReport());
    flashButton(reportBtn, ok);
  }
}

function initTheme() {
  const btn = $('#theme-toggle');
  if (!btn) return;
  const apply = (theme, persist) => {
    document.documentElement.dataset.theme = theme;
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
    }
    btn.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
    const label = theme === 'dark' ? '切换到浅色主题' : '切换到深色主题';
    btn.setAttribute('aria-label', label);
    btn.title = label;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', '#052962');
  };
  apply(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', false);
  btn.addEventListener('click', () => {
    apply(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true);
  });
}

/* ------------------------------------------------------------
 * 13. 运行流程
 * ------------------------------------------------------------ */

function resetState() {
  try { if (state.pc) state.pc.close(); } catch { /* ignore */ }
  state.pc = null;
  state.phase = 'loading';
  state.startedAt = new Date();
  state.finishedAt = null;
  state.sources = SOURCE_DEFS.map((def) => ({ ...def, status: 'pending', data: null, error: null, latency: null }));
  state.enrich = { v4: null, v6: null };
  state.consensus = null;
  state.profiles = null;
  state.dns = {
    status: 'loading',
    resolvers: DNS_RESOLVERS.map((r) => ({ ...r, status: 'pending', latency: null, resolverIps: [], ecs: null, error: null })),
  };
  state.webrtc = { status: 'loading', candidates: [], publicIps: [] };
  state.fingerprint = collectFingerprint();
  state.risk = null;
}

async function runAll() {
  const myRun = ++state.runId;
  resetState();
  render();

  startDns(myRun);
  startWebRTC(myRun);

  const initialTasks = state.sources.map((src) => runSource(src, myRun));
  Promise.allSettled(initialTasks).then(async () => {
    if (state.runId !== myRun) return;
    analyze();
    const crossChecks = appendCrossChecks(myRun);
    const enrichJob = enrichFamilies(myRun);
    await Promise.allSettled([enrichJob, ...crossChecks]);
    if (state.runId !== myRun) return;
    analyze();
    state.phase = 'done';
    state.finishedAt = new Date();
    render();
  });
}

function init() {
  initTheme();
  const dateEl = $('#today-date');
  if (dateEl) {
    try {
      dateEl.textContent = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }).format(new Date());
    } catch { /* keep static fallback */ }
  }
  document.addEventListener('click', onDocumentClick);
  const rerun = $('#rerun');
  if (rerun) rerun.addEventListener('click', () => { runAll(); });
  runAll();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
