function run() {
  var data = [];
  var TBOPEN = 'taobao://m.taobao.com/tbopen/index.html?h5Url=';

  function wrapUrl(raw, scheme) {
    var s = String(raw == null ? '' : raw).replace(/^\s+|\s+$/g, '');
    if (!s) return '';
    if (/^(taobao|taobaolite|tmall|alipays|alipay):\/\//i.test(s)) return s;
    if (s.indexOf('://') === 0) s = 'https' + s;
    if (/^https?:\/\//i.test(s)) return (scheme || TBOPEN) + encodeURIComponent(s);
    return s;
  }

  function splitPipeWait(str, fallbackWait) {
    var s = String(str || '');
    var idx = s.lastIndexOf('|');
    if (idx > 0) {
      var tail = s.slice(idx + 1).trim();
      if (/^\d+$/.test(tail)) {
        return { url: s.slice(0, idx), wait: Number(tail) };
      }
    }
    return { url: s, wait: fallbackWait };
  }

  var taskList = (DATA && DATA.activity && DATA.activity.taskList) || [];
  var tasks = taskList.map(function (k) {
    return DATA.taskData && DATA.taskData[k];
  }).filter(Boolean);

  tasks.forEach(function (oneTask) {
    var t = oneTask.task || {};
    var items = t.item || [];
    var before = t.before || [];
    var baseUrl = t.baseurl || '';
    var scheme = t.scheme || TBOPEN;
    var mainUrl = wrapUrl(oneTask.main || 'https://m.taobao.com', scheme);
    var defaultWait = Number(t.wait || 15);
    var mainIndex = Number(t.mainIndex || 0);
    var sinceMain = 0;

    before.forEach(function (b) {
      if (!b || !b.url) return;
      data.push({
        url: wrapUrl(b.url, scheme),
        wait: Number(b.wait || 5)
      });
    });

    if (items.length > 0 && mainUrl) {
      data.push({ url: mainUrl, wait: 5 });
    }

    items.forEach(function (entry) {
      var itemUrl = '';
      var itemWait = defaultWait;

      if (entry && typeof entry === 'object') {
        itemUrl = wrapUrl(entry.url || entry.u || '', scheme);
        itemWait = Number(entry.wait || entry.w || defaultWait);
      } else {
        var raw = String(entry || '').trim();
        if (!raw) return;

        if (/^(taobao|taobaolite|tmall|alipays|alipay):\/\//i.test(raw) || /^https?:\/\//i.test(raw) || raw.indexOf('://') === 0) {
          var parsed = splitPipeWait(raw, defaultWait);
          itemUrl = wrapUrl(parsed.url, scheme);
          itemWait = parsed.wait;
        } else {
          var parts = raw.split(/\s+/);
          if (!parts[0]) return;
          var tpl = baseUrl;
          tpl = tpl.replace(/占位参数1/g, parts[0] || '');
          tpl = tpl.replace(/占位参数2/g, parts[1] || '');
          tpl = tpl.replace(/占位参数3/g, parts[2] || '5365');
          tpl = tpl.replace(/占位参数4/g, parts[4] || '100089');
          if (parts[3]) {
            var parsedWait = Number(parts[3]);
            if (parsedWait > 0 && parsedWait <= 120) {
              itemWait = parsedWait;
            } else if (!parts[4] && parsedWait >= 1000) {
              tpl = baseUrl
                .replace(/占位参数1/g, parts[0] || '')
                .replace(/占位参数2/g, parts[1] || '')
                .replace(/占位参数3/g, parts[2] || '5365')
                .replace(/占位参数4/g, String(parts[3]));
            }
          }
          itemUrl = wrapUrl(tpl, scheme);
        }
      }

      if (!itemUrl) return;
      sinceMain += 1;

      var needMain = mainIndex > 0 && sinceMain >= mainIndex;
      data.push({
        url: itemUrl,
        wait: needMain ? itemWait + 3 : itemWait
      });

      if (needMain && mainUrl) {
        data.push({ url: mainUrl, wait: 5 });
        sinceMain = 0;
      }
    });

    if (items.length > 0 && oneTask.endpage) {
      data.push({ url: wrapUrl(oneTask.endpage, scheme), wait: 5 });
    }
  });

  if (runNum > 1) {
    data = data.slice(runNum - 1);
  }

  return JSON.stringify({
    succes: 'ok',
    data: data
  });
}
