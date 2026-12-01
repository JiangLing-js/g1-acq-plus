/* Local, read-only diagnostic page for JiangLing passive SKU scanner. */
"use strict";
(function () {
  var ROOT = "https://one.google.com/g1-scan-view";
  var KEY = "jl.g1.sku.scan.v2";
  var url = typeof $request !== "undefined" && $request ? String($request.url || "") : "";
  if (!/^https:\/\/one\.google\.com\/g1-scan-view(?:[/?#]|$)/.test(url)) {
    $done({});
    return;
  }
  var store = typeof $persistentStore !== "undefined" ? $persistentStore : null;
  var text = url.indexOf("format=txt") !== -1;
  var json = url.indexOf("format=json") !== -1;
  var clear = url.indexOf("clear=1") !== -1;
  var cleared = false;
  if (clear && store && typeof store.write === "function") {
    try { cleared = store.write("{}", KEY) === true; } catch (e) {}
  }
  var saved = {};
  try {
    if (store && typeof store.read === "function") {
      saved = JSON.parse(store.read(KEY) || "{}");
    }
  } catch (e) { saved = {}; }
  if (!saved || saved.schemaVersion !== 2) saved = {};
  var skus = Array.isArray(saved.skus) ? saved.skus : [];
  var events = Array.isArray(saved.events) ? saved.events : [];
  var info = {
    mode: "passive-no-rewrite",
    version: saved.version || "no-data",
    updatedAt: saved.updatedAt || "",
    responses: saved.responses || 0,
    textResponses: saved.textResponses || 0,
    matchedResponses: saved.matchedResponses || 0,
    truncated: saved.truncated === true,
    skus: skus,
    events: events,
    dryRunMode: true
  };
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }
  function renderHtml() {
    var body = [
      "<!doctype html><html lang=zh-CN><head><meta charset=utf-8>",
      "<meta name=viewport content='width=device-width,initial-scale=1'>",
      "<title>G1 SKU Passive Scan</title>",
      "<style>body{font:15px/1.6 -apple-system,system-ui,sans-serif;max-width:950px;margin:22px auto;padding:0 14px;color:#202124}",
      "h1{font-size:24px}h2{font-size:19px;margin-top:28px}a{color:#1765bd}small,.muted{color:#60666c}",
      "table{border-collapse:collapse;width:100%;display:block;overflow-x:auto}th,td{padding:8px;border-bottom:1px solid #ddd;text-align:left;white-space:nowrap;font-size:13px}",
      "code{overflow-wrap:anywhere;white-space:normal}button,.btn{border:1px solid #b8c2cc;background:#f7f9fb;border-radius:6px;padding:8px 11px;cursor:pointer;text-decoration:none}",
      ".links{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0}.note{background:#f4f6f8;padding:10px 12px;border-radius:6px}",
      "</style></head><body><h1>Google One / Gemini SKU 被动扫描</h1>",
      "<p class=note><b>只读模式</b>：不改写响应、不调用购买接口。仅记录发现的 SKU、时间及脱敏的请求路径类别；没有存储响应正文、Cookie、查询参数或账户信息。</p>",
      "<p><b>最后记录：</b>" + esc(info.updatedAt || "尚未捕获") +
      " (UTC)<br><b>响应数：</b>" + info.responses +
      "，含 SKU：" + info.matchedResponses +
      "，不同 SKU：" + skus.length + "</p>",
      "<div class=links><a class=btn href='" + ROOT + "'>刷新</a>",
      "<a class=btn href='" + ROOT + "?format=txt'>导出 TXT</a>",
      "<a class=btn href='" + ROOT + "?format=json'>导出 JSON</a>",
      "<a class=btn href='" + ROOT + "?clear=1'>清空扫描记录</a></div>",
      cleared ? "<p>扫描记录已清空。</p>" : "",
      "<h2>模拟改写命中检查（不实际改写）</h2>",
      "<p class=note>模拟命中表示源 SKU 出现在可改写路径；不代表真实执行了替换或 App Store 可购买。实际命中请查看改写模块的管理页。</p>",
      renderDryRuns(events),
      "<h2>疑似 30 TB / Ultra 编号</h2>",
      table(skus.filter(function (s) { return /30tb|ultra/i.test(s.id); })),
      "<h2>疑似 20 TB 编号</h2>",
      table(skus.filter(function (s) { return /20tb/i.test(s.id); })),
      "<h2>全部采集到的编号（" + skus.length + "）</h2>",
      table(skus),
      "<h2>最近响应（最多 30 条）</h2>",
      "<table><thead><tr><th>时间 UTC</th><th>域名/路径类别</th><th>状态</th><th>识别数量</th><th>新编号</th><th>本次编号</th></tr></thead><tbody>"
    ];
    events.slice().reverse().forEach(function (e) {
      body.push("<tr><td>" + esc(e.at) + "</td><td>" + esc(e.route) +
        "</td><td>" + esc(e.status) + "</td><td>" + Number(e.distinct || 0) +
        "</td><td>" + Number(e.newCount || 0) + "</td><td>" +
        esc(Array.isArray(e.ids) ? e.ids.join(", ") : "") + "</td></tr>");
    });
    body.push("</tbody></table><p class=muted>SKU 名称只是响应中出现的候选标识，不代表该商品可购买、当前价格或优惠资格。若没有新记录，检查扫描模块、HTTPS 解密、App 缓存和请求是否经过上述两个域名。</p>",
      "<p class=muted>本机页面由 Shadowrocket 请求脚本生成；只有手机上启用扫描模块时该地址才会打开。请勿同时启用改写模块。</p>",
      "</body></html>");
    return body.join("");
  }
  function renderDryRuns(events) {
    var rules = [
      {name:"Ultra 20x 旧价",from:"g1.ios.30tb.ai.pro.m",to:"g1.ios.30tb.m"},
      {name:"Ultra 5x 旧价",from:"g1.ios.20tb.m.v2",to:"g1.ios.20tb.m"},
      {name:"Pro 99p",from:"g1.ios.20tb.m.v2",to:"com.google.gemini.2tb.ai.m.3month_ip_99p"}
    ];
    var html = ["<table><thead><tr><th>规则</th><th>源 SKU → 目标 SKU</th><th>最近源 SKU</th><th>请求路径</th><th>诊断结果</th></tr></thead><tbody>"];
    rules.forEach(function (r) {
      var latest = null;
      for (var i = events.length - 1; i >= 0; i--) {
        var e = events[i];
        var v = Array.isArray(e.dryRun) ? e.dryRun.filter(function (x) {return x.from === r.from && x.to === r.to;})[0] : null;
        if (v && v.observed > 0) { latest = {e:e,v:v}; break; }
      }
      var status = !latest ? "尚未观察到" : latest.v.wouldHit ? "模拟命中（可改写路径）" : "扫描到了，但改写路径不支持";
      html.push("<tr><td>" + esc(r.name) + "</td><td><code>" + esc(r.from) + " → " + esc(r.to) +
        "</code></td><td>" + esc(latest ? latest.e.at : "—") + "</td><td>" + esc(latest ? latest.e.route : "—") +
        "</td><td>" + esc(status) + "</td></tr>");
    });
    html.push("</tbody></table>");
    return html.join("");
  }
  function table(items) {
    if (!items.length) return "<p class=muted>暂无候选编号。</p>";
    var rows = ["<table><thead><tr><th>SKU</th><th>出现次数</th><th>最近出现 UTC</th></tr></thead><tbody>"];
    items.forEach(function (s) {
      rows.push("<tr><td><code>" + esc(s.id) + "</code></td><td>" + Number(s.count || 0) +
        "</td><td>" + esc(s.lastSeen || "") + "</td></tr>");
    });
    rows.push("</tbody></table>");
    return rows.join("");
  }
  var headers = {"Cache-Control":"no-store"};
  if (json) {
    headers["Content-Type"] = "application/json; charset=utf-8";
    headers["Content-Disposition"] = 'attachment; filename="jl-g1-sku-scan.json"';
    $done({response:{status:200,headers:headers,body:JSON.stringify(info,null,2)}});
    return;
  }
  if (text) {
    var lines = ["Google One / Gemini passive SKU scan", "Updated: " + info.updatedAt,
      "Responses: " + info.responses, "Matched: " + info.matchedResponses,
      "SKU count: " + skus.length, "", "[SKUs]"];
    skus.forEach(function (s) { lines.push(s.id + " | count=" + s.count + " | lastSeen=" + s.lastSeen); });
    lines.push("", "[Dry-run rewrite checks: NOT actual rewrites]");
    events.forEach(function (e) {
      if (!Array.isArray(e.dryRun)) return;
      e.dryRun.forEach(function (r) {
        if (r.observed > 0) lines.push(e.at+" | "+e.route+" | "+r.name+" | observed="+r.observed+" | wouldHit="+r.wouldHit);
      });
    });
    lines.push("", "[Recent responses]");
    events.slice().reverse().forEach(function (e) {
      lines.push([e.at,e.route,e.status,"distinct="+e.distinct,"new="+e.newCount].join(" | "));
      if (Array.isArray(e.ids) && e.ids.length) lines.push("  " + e.ids.join(", "));
    });
    headers["Content-Type"] = "text/plain; charset=utf-8";
    headers["Content-Disposition"] = 'attachment; filename="jl-g1-sku-scan.txt"';
    $done({response:{status:200,headers:headers,body:lines.join("\n")}});
    return;
  }
  headers["Content-Type"] = "text/html; charset=utf-8";
  $done({response:{status:200,headers:headers,body:renderHtml()}});
})();