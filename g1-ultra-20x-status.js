/* On-device status page for JiangLing standalone 30TB SKU test. */
"use strict";
(function () {
  var ROOT = "https://one.google.com/g1-20x-status";
  var KEY = "jl.g1.20x.test.v2";
  var SOURCE = "g1.ios.30tb.ai.pro.m", TARGET = "com.google.one.30tb.m";
  var url = typeof $request !== "undefined" && $request ? String($request.url || "") : "";
  if (!/^https:\/\/one\.google\.com\/g1-20x-status(?:[/?#]|$)/.test(url)) {
    $done({});
    return;
  }
  var store = typeof $persistentStore !== "undefined" ? $persistentStore : null;
  var clearing = /(?:\?|&)clear=1(?:&|$)/.test(url);
  var exportJson = /(?:\?|&)format=json(?:&|$)/.test(url);
  if (clearing && store && typeof store.write === "function") {
    try {store.write("[]",KEY);}catch(e){}
  }
  var items = [];
  try {
    if (store && typeof store.read === "function") {
      items = JSON.parse(store.read(KEY) || "[]");
      if (!Array.isArray(items)) items = [];
    }
  } catch(e) { items = []; }
  items = items.slice(-50);
  var total = items.reduce(function(v,x) {return v+(Number(x.hits)||0);},0);
  var lastHit = null;
  for (var i=items.length-1;i>=0;i--) if (items[i].hits > 0) {lastHit=items[i];break;}
  var result = {
    mode: "30tb-only-rewrite",
    source: SOURCE,target: TARGET,
    responses: items.length,hitCount: total,lastHit: lastHit,events: items
  };
  var headers = {"Cache-Control":"no-store","Content-Type":"text/html; charset=utf-8"};
  if (exportJson) {
    headers["Content-Type"] = "application/json; charset=utf-8";
    $done({response:{status:200,headers:headers,body:JSON.stringify(result,null,2)}});
    return;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g,function(c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }
  var lines=[
    "<!doctype html><html lang=zh-CN><head><meta charset=utf-8>",
    "<meta name=viewport content='width=device-width,initial-scale=1'>",
    "<title>Ultra 20x SKU 改写命中报告</title>",
    "<style>body{font:15px/1.6 -apple-system,system-ui,sans-serif;max-width:940px;margin:20px auto;padding:0 15px;color:#24292f}h1{font-size:23px}h2{font-size:18px}table{border-collapse:collapse;width:100%;display:block;overflow-x:auto}th,td{padding:8px;border-bottom:1px solid #ddd;text-align:left;white-space:nowrap;font-size:13px}code{overflow-wrap:anywhere}a{margin-right:16px;color:#1357a8}.note{background:#f4f6f8;padding:12px;border-radius:6px}</style>",
    "</head><body><h1>Ultra 20x（30 TB）旧 SKU 改写测试</h1>",
    "<p class=note>此页面由手机本地 Shadowrocket 提供。只检查脚本有没有修改 Google 返回的商品编号，不代表 Apple 可售、升级资格或购买成功。本模块不会修改现有 5x 的 SKU，也不会确认购买。</p>",
    "<p>源 SKU：<code>"+SOURCE+"</code><br>目标 SKU：<code>"+TARGET+"</code></p>",
    "<p><b>最近 50 条相关响应的实际替换次数：</b>"+total+
    "<br><b>最近一次实际命中：</b>"+(lastHit?esc(lastHit.at)+" UTC / "+esc(lastHit.route):"尚未出现")+
    "</p>",
    "<p><a href='"+ROOT+"'>刷新</a><a href='"+ROOT+"?format=json'>导出 JSON</a><a href='"+ROOT+"?clear=1'>清空记录</a></p>",
    "<h2>最近记录（倒序）</h2>",
    "<table><thead><tr><th>时间 UTC</th><th>路径类别</th><th>状态</th><th>发现源编号</th><th>实际替换</th></tr></thead><tbody>"
  ];
  items.slice().reverse().forEach(function(x) {
    var status = x.status==="rewritten"?"实际已替换":
      x.status==="path-not-eligible"?"源编号存在，但路径不匹配":
      x.status==="source-not-seen"?"该响应没有源编号":
      x.status==="non-text"?"响应不是文本":"未知";
    lines.push("<tr><td>"+esc(x.at)+"</td><td>"+esc(x.route)+"</td><td>"+esc(status)+
      "</td><td>"+(Number(x.seen)||0)+"</td><td>"+(Number(x.hits)||0)+"</td></tr>");
  });
  lines.push("</tbody></table><p class=note>如果显示「实际已替换」但 Google One 仍提示交易未完成，说明至少这个响应的字符串替换成功；下一步应排查 Apple 商品查询、现有 5x 到 20x 的升级资格或其他未覆盖的购买请求。</p></body></html>");
  $done({response:{status:200,headers:headers,body:lines.join("")}});
})();