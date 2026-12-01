/* Standalone 30TB legacy SKU experiment for Shadowrocket.
 * Only rewrites one.google.com eligible subscription-page responses.
 * Does NOT interact with Apple's StoreKit or place orders.
 */
"use strict";
(function () {
  var KEY = "jl.g1.20x.test.v2";
  var SOURCE = "g1.ios.30tb.ai.pro.m";
  var TARGET = "com.google.one.30tb.m";
  var url = typeof $request !== "undefined" && $request ? String($request.url || "") : "";
  if (!/^https:\/\/one\.google\.com\//.test(url) ||
      /^https:\/\/one\.google\.com\/g1-20x-status(?:[/?#]|$)/.test(url)) {
    $done({});
    return;
  }
  var allowed = /^https:\/\/one\.google\.com\/(?:u\/\d+\/)?(?:ai|plans|subscribe|upsell|about\/plans)(?:[/?#]|$)/.test(url);
  var body = typeof $response !== "undefined" && $response ? $response.body : undefined;
  var seen = 0, hits = 0;
  var out = body;
  if (typeof body === "string") {
    var pattern = /(^|[^A-Za-z0-9._@%-])((?:g1\.|com\.google\.(?:one|gemini)\.)[A-Za-z0-9._-]+)(?=$|[^A-Za-z0-9._-])/g;
    out = body.replace(pattern,function(full,before,id) {
      if (id !== SOURCE) return full;
      seen += 1;
      if (!allowed) return full;
      hits += 1;
      return before + TARGET;
    });
  }
  var status = typeof body !== "string" ? "non-text" :
    hits > 0 ? "rewritten" : seen > 0 ? "path-not-eligible" : "source-not-seen";
  var path = url.split(/[?#]/)[0].replace(/^https:\/\/[^/]+/, "").replace(/^\/u\/\d+\//, "/");
  var segment = /^\/(about\/plans|[a-zA-Z-]{1,32})(?:\/|$)/.exec(path);
  var route = segment ? segment[1] : "other";
  var store = typeof $persistentStore !== "undefined" ? $persistentStore : null;
  var items = [];
  try {
    if (store && typeof store.read === "function") {
      items = JSON.parse(store.read(KEY) || "[]");
      if (!Array.isArray(items)) items = [];
    }
  } catch(e) { items = []; }
  // Preserve active rewritten events rather than allowing unrelated requests to bury them.
  if (allowed || seen > 0) {
    items.push({
      at: new Date().toISOString(), route: route, status: status,
      eligible: allowed, seen: seen, hits: hits, source: SOURCE, target: TARGET
    });
    try {
      if (store && typeof store.write === "function") store.write(JSON.stringify(items.slice(-50)), KEY);
    } catch(e) {}
  }
  console.log("[jl-ultra-20x] path=" + route + " status=" + status + " seen=" + seen + " hits=" + hits);
  $done(hits > 0 ? {body: out} : {});
})();