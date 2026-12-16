/*
  房语AI 大学生工作台 · 本地桥接服务（自定义模型版）
  版权所有 © 2026 房语AI。保留所有权利。

  职责：
  - 在本机提供静态页面服务（127.0.0.1，不对外开放）
  - 读取本地 config.json 中的自定义模型配置（文字 / 图片 / 视频）
  - 以 OpenAI 兼容格式转发模型请求，API Key 只留在本地，绝不下发浏览器

  在工作台目录运行： node ai-proxy.js
  然后打开 http://127.0.0.1:8787/

  配置：打开页面「设置 → AI 模型」，填写 Base URL / API Key / 模型名后保存；
        也可直接编辑同目录的 config.json。
*/
'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.FANGYU_PORT || 8787);
const HOST = '127.0.0.1';
const ROOT = __dirname;
const CONFIG_FILE = path.join(ROOT, 'config.json');
const LOCAL_HOSTS = new Set([HOST + ':' + PORT, 'localhost:' + PORT]);

/* 默认配置：只给占位，不含任何密钥。用户可在设置页或 config.json 修改。 */
const DEFAULT_CONFIG = {
  text:  { baseUrl: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat', name: 'DeepSeek Chat', path: '/chat/completions' },
  image: { baseUrl: 'https://api.openai.com/v1',    apiKey: '', model: 'gpt-image-1',   name: 'GPT Image',     path: '/images/generations' },
  video: { baseUrl: '',                              apiKey: '', model: '',              name: '',             path: '/videos/generations', pollPath: '' }
};
const TYPES = ['text', 'image', 'video'];

function deepMerge(base, extra) {
  const out = JSON.parse(JSON.stringify(base));
  if (extra && typeof extra === 'object') {
    TYPES.forEach(function (t) {
      if (extra[t] && typeof extra[t] === 'object') Object.assign(out[t], extra[t]);
    });
  }
  return out;
}
function loadConfig() {
  try { return deepMerge(DEFAULT_CONFIG, JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))); }
  catch (e) { return JSON.parse(JSON.stringify(DEFAULT_CONFIG)); }
}
function saveConfig(cfg) {
  const clean = {};
  TYPES.forEach(function (t) {
    const c = cfg[t] || {};
    clean[t] = {
      baseUrl: String(c.baseUrl || '').trim().replace(/\/+$/, ''),
      apiKey: String(c.apiKey || '').trim(),
      model: String(c.model || '').trim(),
      name: String(c.name || '').trim(),
      path: String(c.path || '').trim() || DEFAULT_CONFIG[t].path
    };
    if (t === 'video') clean[t].pollPath = String(c.pollPath || '').trim();
  });
  const tmp = CONFIG_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(clean, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  try { fs.chmodSync(tmp, 0o600); } catch (e) {}
  fs.renameSync(tmp, CONFIG_FILE);
  return clean;
}
function isConfigured(c) { return !!(c && c.baseUrl && c.apiKey && c.model); }
function maskKey(k) {
  k = String(k || '');
  if (!k) return '';
  if (k.length <= 8) return k.slice(0, 2) + '••••' + k.slice(-2);
  return k.slice(0, 4) + '••••' + k.slice(-4);
}
function publicConfig(cfg) {
  const out = {};
  TYPES.forEach(function (t) {
    const c = cfg[t];
    out[t] = { baseUrl: c.baseUrl, apiKey: maskKey(c.apiKey), model: c.model, name: c.name, path: c.path, configured: isConfigured(c) };
    if (t === 'video') out[t].pollPath = c.pollPath || '';
  });
  return out;
}

/* ---------- 通用 HTTP(JSON) 请求：自动识别 http/https ---------- */
function requestJSON(fullUrl, method, headers, payload, timeoutMs) {
  return new Promise(function (resolve, reject) {
    let u;
    try { u = new URL(fullUrl); } catch (e) { return reject(new Error('无效的 API 地址：' + fullUrl)); }
    const lib = u.protocol === 'http:' ? http : https;
    const body = payload === undefined || payload === null ? null : Buffer.from(JSON.stringify(payload), 'utf8');
    const h = Object.assign({ 'Accept': 'application/json', 'User-Agent': 'Fangyu-Workbench-Bridge/2.0' }, headers || {});
    if (body) { h['Content-Type'] = 'application/json; charset=utf-8'; h['Content-Length'] = body.length; }
    const req = lib.request(u, { method: method || 'GET', headers: h }, function (r) {
      const parts = [];
      r.on('data', function (c) { parts.push(c); });
      r.on('end', function () {
        const raw = Buffer.concat(parts).toString('utf8');
        let json = null;
        try { json = raw ? JSON.parse(raw) : null; } catch (e) {}
        resolve({ status: r.statusCode || 502, json: json, raw: raw, headers: r.headers || {} });
      });
    });
    req.setTimeout(timeoutMs || 120000, function () { req.destroy(new Error('上游模型响应超时')); });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}
function errText(r) {
  if (!r) return '模型服务暂时不可用';
  const j = r.json || {};
  return (j.error && (j.error.message || j.error.msg)) || j.message || j.errorMsg || (r.raw || '').slice(0, 300) || ('请求失败（' + r.status + '）');
}
function endpoint(c) {
  const base = String(c.baseUrl || '').replace(/\/+$/, '');
  let p = String(c.path || '').trim();
  if (!p) p = '/chat/completions';
  if (/^https?:\/\//i.test(p)) return p;      // path 允许填完整 URL
  return base + (p.startsWith('/') ? p : '/' + p);
}
function authHeaders(c) {
  const h = {};
  if (c.apiKey) h['Authorization'] = 'Bearer ' + c.apiKey;
  return h;
}

/* ---------- HTTP 工具 ---------- */
function send(res, status, obj, type) {
  res.writeHead(status, {
    'content-type': (type || 'application/json') + '; charset=utf-8',
    'cache-control': 'no-store'
  });
  if (type === 'application/json' || !type) res.end(JSON.stringify(obj));
  else res.end(obj);
}
function bodyJson(req) {
  return new Promise(function (resolve, reject) {
    const parts = [];
    req.on('data', function (c) { parts.push(c); });
    req.on('end', function () {
      try { const raw = Buffer.concat(parts).toString('utf8'); resolve(raw ? JSON.parse(raw) : {}); }
      catch (e) { reject(new Error('请求体必须是 JSON')); }
    });
    req.on('error', reject);
  });
}
function serveFile(res, file, type) {
  fs.readFile(file, function (e, buf) {
    if (e) return send(res, 404, { error: '文件不存在' });
    res.writeHead(200, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-cache' });
    res.end(buf);
  });
}

/* ---------- 从各类响应中尽力提取文本 / 图片 / 视频地址 ---------- */
function pickText(j) {
  if (j === null || j === undefined) return '';
  if (typeof j === 'string') return j;
  if (Array.isArray(j)) return j.map(pickText).filter(Boolean).join('\n');
  if (typeof j !== 'object') return String(j);
  const paths = [
    ['choices', 0, 'message', 'content'], ['choices', 0, 'text'], ['choices', 0, 'delta', 'content'],
    ['content'], ['text'], ['reply'], ['answer'], ['output', 'text'], ['outputText'],
    ['data', 'content'], ['data', 'text'], ['result', 'content'], ['response', 'content'],
    ['message', 'content']
  ];
  for (const p of paths) {
    let cur = j, ok = true;
    for (const k of p) { if (cur && Object.prototype.hasOwnProperty.call(cur, k)) cur = cur[k]; else { ok = false; break; } }
    if (ok && typeof cur === 'string' && cur.trim()) return cur;
    if (ok && Array.isArray(cur)) { const t = pickText(cur); if (t) return t; }
  }
  return '';
}
function pickUrl(j, wantVideo) {
  const urlKeys = wantVideo
    ? ['video_url', 'videoUrl', 'url', 'output', 'download_url', 'file_url', 'data', 'result', 'task_id', 'id']
    : ['url', 'image_url', 'imageUrl', 'b64_json', 'b64'];
  function walk(v, depth) {
    if (depth > 5 || v === null || v === undefined) return '';
    if (typeof v === 'string') {
      if (/^data:image\//.test(v) || /^https?:\/\//i.test(v) || /^[A-Za-z0-9+/=]{100,}$/.test(v)) return v;
      return '';
    }
    if (Array.isArray(v)) { for (const x of v) { const r = walk(x, depth + 1); if (r) return r; } return ''; }
    if (typeof v === 'object') {
      for (const k of urlKeys) {
        if (Object.prototype.hasOwnProperty.call(v, k)) {
          const r = walk(v[k], depth + 1);
          if (r) return r;
        }
      }
      for (const k of Object.keys(v)) { const r = walk(v[k], depth + 1); if (r) return r; }
    }
    return '';
  }
  return walk(j, 0);
}
function normalizeImageUrl(u) {
  if (!u) return '';
  if (/^https?:\/\//i.test(u) || u.startsWith('data:')) return u;
  return 'data:image/png;base64,' + u;   // b64_json 直接补前缀
}

/* ---------- 接口 ---------- */
async function handleApi(req, res, pathname, cfg) {
  /* 状态：前端不再需要授权，只看三类模型是否配置好 */
  if (pathname === '/api/status' && req.method === 'GET') {
    const conf = {}; TYPES.forEach(function (t) { conf[t] = isConfigured(cfg[t]); });
    const any = TYPES.some(function (t) { return conf[t]; });
    return send(res, 200, {
      ok: true, connected: any, pending: false, error: '', checked: Date.now(),
      configured: conf,
      providers: { text: cfg.text.name || cfg.text.model, image: cfg.image.name || cfg.image.model, video: cfg.video.name || cfg.video.model },
      models: { text: cfg.text.model, image: cfg.image.model, video: cfg.video.model },
      preferred: conf.text ? { id: cfg.text.model, title: cfg.text.name || cfg.text.model, name: cfg.text.model } : null
    });
  }

  /* 读取配置（密钥脱敏） */
  if (pathname === '/api/config' && req.method === 'GET') {
    return send(res, 200, publicConfig(cfg));
  }

  /* 保存配置 */
  if (pathname === '/api/config' && req.method === 'POST') {
    let body;
    try { body = await bodyJson(req); } catch (e) { return send(res, 400, { error: e.message }); }
    const cur = loadConfig();
    TYPES.forEach(function (t) {
      const inc = body[t]; if (!inc || typeof inc !== 'object') return;
      const key = String(inc.apiKey || '').trim();
      cur[t] = {
        baseUrl: String(inc.baseUrl || '').trim().replace(/\/+$/, ''),
        apiKey: key.indexOf('•') >= 0 ? cur[t].apiKey : key,   // 掩码代表保持不变
        model: String(inc.model || '').trim(),
        name: String(inc.name || '').trim(),
        path: String(inc.path || '').trim() || DEFAULT_CONFIG[t].path
      };
      if (t === 'video') cur[t].pollPath = String(inc.pollPath ?? cfg.video.pollPath ?? '').trim();
    });
    try { cfg = saveConfig(cur); } catch (e) { return send(res, 500, { error: '保存配置失败：' + e.message }); }
    return send(res, 200, publicConfig(cfg));
  }

  /* 连通性测试：对文字模型发一个极简请求；图片/视频只校验配置完整性并探测地址 */
  if (pathname === '/api/test' && req.method === 'POST') {
    let body; try { body = await bodyJson(req); } catch (e) { return send(res, 400, { error: e.message }); }
    const t = TYPES.indexOf(body.type) >= 0 ? body.type : 'text';
    const c = cfg[t];
    if (!isConfigured(c)) return send(res, 400, { error: '请先完整填写 Base URL、API Key 和模型名' });
    try {
      if (t === 'text') {
        const r = await requestJSON(endpoint(c), 'POST', authHeaders(c), {
          model: c.model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 5, temperature: 0
        }, 30000);
        if (r.status < 200 || r.status >= 300) return send(res, 502, { ok: false, error: errText(r) });
        return send(res, 200, { ok: true, message: '文字模型连接正常', model: c.model });
      }
      // 图片 / 视频：仅探测 Base URL 可达性，不实际生成以免产生费用
      const probe = new URL(c.baseUrl);
      const reachable = await new Promise(function (resolve) {
        const lib = probe.protocol === 'http:' ? http : https;
        const q = lib.request(probe, { method: 'GET', timeout: 8000 }, function (r) { r.resume(); resolve(true); });
        q.on('error', function () { resolve(false); }); q.on('timeout', function () { q.destroy(); resolve(false); }); q.end();
      });
      return send(res, 200, { ok: true, reachable: reachable, message: (reachable ? '地址可达' : '地址暂不可达，请检查网络') + '；配置已保存，生成时才会实际调用', model: c.model });
    } catch (e) { return send(res, 502, { ok: false, error: e.message }); }
  }

  /* 文字对话：OpenAI chat/completions 兼容 */
  if (pathname === '/api/chat' && req.method === 'POST') {
    const c = cfg.text;
    if (!isConfigured(c)) return send(res, 400, { error: '文字模型尚未配置。请到「设置 → AI 模型」填写 Base URL、API Key 和模型名。' });
    let body; try { body = await bodyJson(req); } catch (e) { return send(res, 400, { error: e.message }); }
    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (!messages.length) return send(res, 400, { error: '没有可发送的内容' });
    const payload = {
      model: c.model,
      messages: messages,
      temperature: typeof body.temperature === 'number' ? body.temperature : 0.7
    };
    if (body.maxTokens > 0) payload.max_tokens = body.maxTokens;
    try {
      const r = await requestJSON(endpoint(c), 'POST', authHeaders(c), payload, 150000);
      if (r.status < 200 || r.status >= 300) return send(res, r.status === 401 ? 401 : r.status, { error: errText(r) });
      const text = pickText(r.json);
      if (!text) return send(res, 502, { error: '模型未返回有效内容：' + (r.raw || '').slice(0, 200) });
      return send(res, 200, { text: text, model: c.model, modelName: c.name || c.model });
    } catch (e) { return send(res, 502, { error: '调用文字模型失败：' + e.message }); }
  }

  /* 图片生成：OpenAI images/generations 兼容 */
  if (pathname === '/api/image' && req.method === 'POST') {
    const c = cfg.image;
    if (!isConfigured(c)) return send(res, 400, { error: '图片模型尚未配置。请到「设置 → AI 模型」填写图片模型的 Base URL、API Key 和模型名。' });
    let body; try { body = await bodyJson(req); } catch (e) { return send(res, 400, { error: e.message }); }
    const prompt = String(body.prompt || '').trim();
    if (!prompt) return send(res, 400, { error: '请输入图片描述' });
    const payload = { model: c.model, prompt: prompt, n: 1 };
    if (body.size) payload.size = body.size;
    try {
      const r = await requestJSON(endpoint(c), 'POST', authHeaders(c), payload, 150000);
      if (r.status < 200 || r.status >= 300) return send(res, r.status, { error: errText(r) });
      const raw = pickUrl(r.json, false);
      if (!raw) return send(res, 502, { error: '图片模型未返回图片地址：' + (r.raw || '').slice(0, 200) });
      return send(res, 200, { image: normalizeImageUrl(raw), model: c.model });
    } catch (e) { return send(res, 502, { error: '调用图片模型失败：' + e.message }); }
  }

  /* 视频生成：通用兼容（提交后尽力解析地址或任务号） */
  if (pathname === '/api/video' && req.method === 'POST') {
    const c = cfg.video;
    if (!isConfigured(c)) return send(res, 400, { error: '视频模型尚未配置。请到「设置 → AI 模型」填写视频模型的 Base URL、API Key 和模型名（可自定义请求路径）。' });
    let body; try { body = await bodyJson(req); } catch (e) { return send(res, 400, { error: e.message }); }
    const prompt = String(body.prompt || '').trim();
    if (!prompt) return send(res, 400, { error: '请输入视频描述' });
    const payload = Object.assign({ model: c.model, prompt: prompt }, body.extra && typeof body.extra === 'object' ? body.extra : {});
    try {
      let r = await requestJSON(endpoint(c), 'POST', authHeaders(c), payload, 150000);
      if (r.status < 200 || r.status >= 300) return send(res, r.status, { error: errText(r) });
      let url = pickUrl(r.json, true);
      const result = r.json || {};
      const info = result.data || result.result || {};
      const task = result.task_id ?? result.id ?? info.task_id ?? info.id ?? '';
      if (!url && task && c.pollPath) {
        const submitUrl = new URL(endpoint(c));
        const pollUrl = new URL(c.pollPath.replace(/\{id\}/g, encodeURIComponent(String(task))), submitUrl);
        if (pollUrl.origin === submitUrl.origin) {
          for (let i = 0; i < 12; i++) {
            await new Promise(function (resolve) { setTimeout(resolve, 5000); });
            const pr = await requestJSON(pollUrl.href, 'GET', authHeaders(c), undefined, 30000);
            if (pr.status >= 200 && pr.status < 300) {
              const got = pickUrl(pr.json, true);
              if (/^https?:\/\//i.test(got)) { url = got; break; }
            }
          }
        }
      }
      const video = /^https?:\/\//i.test(url) ? url : '';
      const message = video ? '' : (task
        ? '已提交生成任务，任务号：' + task + '。完整结果请到服务商控制台查看。'
        : '模型已受理任务但未直接返回视频地址。');
      return send(res, 200, { video: video, task: video ? '' : String(task), model: c.model, message: message });
    } catch (e) { return send(res, 502, { error: '调用视频模型失败：' + e.message }); }
  }

  return send(res, 404, { error: '未知接口' });
}

/* ---------- 服务 ---------- */
http.createServer(function (req, res) {
  const host = req.headers.host;
  const origin = req.headers.origin;
  if (!LOCAL_HOSTS.has(host) || (origin && origin !== 'http://' + host)) {
    return send(res, 403, { error: '请从本机工作台页面访问' });
  }
  let pathname;
  try { pathname = new URL(req.url, 'http://' + host).pathname; }
  catch (e) { return send(res, 400, { error: 'bad url' }); }

  if (pathname.startsWith('/api/')) {
    if (req.method === 'POST' && !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
      return send(res, 415, { error: '请求类型必须为 JSON' });
    }
    return handleApi(req, res, pathname, loadConfig());
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method not allowed' });
  if (pathname === '/' || pathname === '/index.html' || pathname === '/access.html') {
    return serveFile(res, path.join(ROOT, 'index.html'), 'text/html');
  }
  return send(res, 404, { error: '文件不存在' });
}).listen(PORT, HOST, function () {
  const cfg = loadConfig();
  console.log('房语AI工作台桥接已启动：http://' + HOST + ':' + PORT + '/');
  console.log('配置文件：' + CONFIG_FILE);
  TYPES.forEach(function (t) { console.log('  ' + t + '：' + (isConfigured(cfg[t]) ? '已配置（' + (cfg[t].name || cfg[t].model) + '）' : '未配置')); });
  console.log('API Key 仅保存在本地，不会发送给浏览器。按 Ctrl + C 停止。');
});
