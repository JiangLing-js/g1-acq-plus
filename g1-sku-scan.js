/* JiangLing passive Google One/Gemini SKU diagnostics. No response modification. */
"use strict";
(function () {
  var KEY = "jl.g1.sku.scan.v2";
  var VERSION = "jl-passive-scan-v2";
  var MAX_SKUS = 300;
  var MAX_EVENTS = 30;
  var MAX_BODY = 4000000;
  var url = typeof $request !== "undefined" && $request ? String($request.url || "") : "";
  var matchHost = /^https:\/\/(one|gemini)\.google\.com\//.exec(url);
  if (!matchHost || /^https:\/\/one\.google\.com\/g1-scan-view(?:[/?#]|$)/.test(url)) {
    $done({});
    return;
  }
  var body = typeof $response !== "undefined" && $response ? $response.body : null;
  var now = new Date().toISOString();
  var store = typeof $persistentStore !== "undefined" ? $persistentStore : null;
  var saved = {};
  try {
    if (store && typeof store.read === "function") {
      saved = JSON.parse(store.read(KEY) || "{}");
    }
  } catch (e) { saved = {}; }
  if (!saved || saved.schemaVersion !== 2) saved = {};
  var skus = Array.isArray(saved.skus) ? saved.skus.slice(0, MAX_SKUS) : [];
  var rows = Object.create(null);
  var ids = [];
  var valid = /^(?:g1\.|com\.google\.(?:one|gemini)\.)[A-Za-z0-9._-]{1,160}$/;
  skus.forEach(function (item) {
    if (!item || typeof item.id !== "string" || !valid.test(item.id) || rows[item.id]) return;
    var count = Number(item.count);
    rows[item.id] = {
      id: item.id,
      count: isFinite(count) && count > 0 ? Math.floor(count) : 0,
      lastSeen: typeof item.lastSeen === "string" ? item.lastSeen.slice(0, 32) : ""
    };
    ids.push(item.id);
  });
  var path = url.split(/[?#]/)[0].replace(/^https:\/\/[^/]+/, "").replace(/^\/u\/\d+\//, "/");
  var category = "other";
  if (/^\/about\/plans(?:\/|$)/.test(path)) category = "about/plans";
  else {
    var seg = /^\/([a-zA-Z-]{1,32})(?:\/|$)/.exec(path);
    if (seg) category = seg[1].toLowerCase();
  }
  // Store only the host and a sanitized path category, never URL query parameters.
  var route = matchHost[1] + ".google.com/" + category;
  var matched = Object.create(null);
  var total = 0, newCount = 0;
  var truncated = saved.truncated === true;
  var status = "non-text";
  var used = 0;
  if (typeof body === "string") {
    used = Math.min(body.length, MAX_BODY);
    var text = body.slice(0, MAX_BODY).replace(/\\u002e|\\x2e|&#0*46;|&#x0*2e;|&period;/gi, ".");
    var token = /(^|[^A-Za-z0-9._@%-])((?:g1\.|com\.google\.(?:one|gemini)\.)[A-Za-z0-9._-]+)(?=$|[^A-Za-z0-9._-])/g;
    var m;
    while ((m = token.exec(text)) !== null) {
      var id = m[2];
      if (!valid.test(id)) continue;
      matched[id] = (matched[id] || 0) + 1;
      total++;
      if (!rows[id]) {
        if (ids.length >= MAX_SKUS) { truncated = true; continue; }
        rows[id] = { id: id, count: 0, lastSeen: now };
        ids.push(id);
        newCount++;
      }
      rows[id].count++;
      rows[id].lastSeen = now;
    }
    status = total ? "sku-found" : "no-sku";
    if (body.length > MAX_BODY) status += "-partial";
  }
  function num(n) {
    var value = Number(n);
    return isFinite(value) && value > 0 ? Math.floor(value) : 0;
  }
  var eligible = /^https:\/\/one\.google\.com\/(?:u\/\d+\/)?(?:ai|plans|subscribe|upsell|about\/plans)(?:[/?#]|$)/.test(url);
  var probeRules = [
    {name:"20x old price",from:"g1.ios.30tb.ai.pro.m",to:"g1.ios.30tb.m"},
    {name:"5x old price",from:"g1.ios.20tb.m.v2",to:"g1.ios.20tb.m"},
    {name:"Pro 99p",from:"g1.ios.20tb.m.v2",to:"com.google.gemini.2tb.ai.m.3month_ip_99p"}
  ];
  var dryRun = probeRules.map(function (r) {
    var observed = matched[r.from] || 0;
    return {name:r.name,from:r.from,to:r.to,observed:observed,wouldHit:eligible ? observed : 0};
  });
  var event = {
    at: now, route: route, status: status, eligibleEndpoint: eligible, dryRun: dryRun,
    size: typeof body === "string" ? body.length : 0,
    examined: used, occurrences: total, distinct: Object.keys(matched).length,
    newCount: newCount, ids: Object.keys(matched).sort().slice(0, 30)
  };
  var events = Array.isArray(saved.events) ? saved.events.slice(-MAX_EVENTS + 1) : [];
  events.push(event);
  var state = {
    schemaVersion: 2, version: VERSION, updatedAt: now,
    responses: num(saved.responses) + 1,
    textResponses: num(saved.textResponses) + (typeof body === "string" ? 1 : 0),
    matchedResponses: num(saved.matchedResponses) + (total > 0 ? 1 : 0),
    truncated: truncated,
    skus: ids.sort().map(function (id) { return rows[id]; }),
    events: events
  };
  var stored = false;
  try {
    if (store && typeof store.write === "function") {
      stored = store.write(JSON.stringify(state), KEY) === true;
    }
  } catch (e) { stored = false; }
  console.log("[jl-g1-scan] " + route + " status=" + status +
    " distinct=" + Object.keys(matched).length + " added=" + newCount +
    " stored=" + (stored ? "yes" : "no"));
  $done({});
})();