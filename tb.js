function run() {
  var data = [];
  var TBOPEN = 'taobao://m.taobao.com/tbopen/index.html?h5Url=';

  function randInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function calcDeltaDays(baseDateStr) {
    if (!baseDateStr) return 0;
    var m = String(baseDateStr).match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return 0;
    var baseDay = Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
    var nowUtc8Day = Math.floor((Date.now() + 8 * 3600000) / 86400000);
    var delta = nowUtc8Day - baseDay;
    return delta > 0 ? delta : 0;
  }

  function shiftImplId(implId, deltaDays, roundOffset) {
    var s = String(implId || '');
    var m = s.match(/^([a-zA-Z]+)_(\d+)_(\d+)_(\d+)_(\d+)$/);
    if (!m) return s;
    var prefix = m[1];
    var period = Number(m[2]);
    var subId = m[3];
    var did = m[4];
    var times = Number(m[5]);
    var newPeriod = period > 0 ? period + deltaDays : period;
    var newTimes = times + (roundOffset || 0);
    return prefix + '_' + newPeriod + '_' + subId + '_' + did + '_' + newTimes;
  }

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

  function interleaveBuckets(buckets) {
    var out = [];
    var round = 0;
    while (true) {
      var active = [];
      for (var i = 0; i < buckets.length; i++) {
        if (buckets[i].length > round) active.push(buckets[i]);
      }
      if (!active.length) break;
      active.sort(function (a, b) {
        if (b.length !== a.length) return b.length - a.length;
        return a[0].key < b[0].key ? -1 : (a[0].key > b[0].key ? 1 : 0);
      });
      for (var j = 0; j < active.length; j++) {
        out.push(active[j][round]);
      }
      round += 1;
    }
    return out;
  }

  var baseDate = (DATA && DATA.activity && DATA.activity.baseDate) || '';
  var deltaDays = calcDeltaDays(baseDate);

  var taskList = (DATA && DATA.activity && DATA.activity.taskList) || [];
  if (typeof FUC !== 'undefined' && FUC && FUC.key) {
    if (Array.isArray(FUC.key) && FUC.key.length > 0) {
      taskList = FUC.key;
    } else if (typeof FUC.key === 'string' && FUC.key) {
      taskList = [FUC.key];
    }
  }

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

    var buckets = [];
    var hasCompactRepeat = false;

    items.forEach(function (entry, idx) {
      if (entry && typeof entry === 'object') {
        var u = wrapUrl(entry.url || entry.u || '', scheme);
        if (u) {
          buckets.push([{ key: String(idx), url: u, wait: Number(entry.wait || entry.w || defaultWait) }]);
        }
        return;
      }

      var raw = String(entry || '').trim();
      if (!raw) return;

      if (/^(taobao|taobaolite|tmall|alipays|alipay):\/\//i.test(raw) || /^https?:\/\//i.test(raw) || raw.indexOf('://') === 0) {
        var parsed = splitPipeWait(raw, defaultWait);
        var wu = wrapUrl(parsed.url, scheme);
        if (wu) {
          buckets.push([{ key: String(idx), url: wu, wait: parsed.wait }]);
        }
        return;
      }

      var parts = raw.split(/\s+/);
      if (!parts[0]) return;
      var did = parts[0];
      var baseImpl = parts[1] || '';
      var sid = parts[2] || '5365';
      var itemWait = defaultWait;
      var hdFrom = parts[4] || '100089';
      var repeat = 1;

      if (parts[3]) {
        var parsedWait = Number(parts[3]);
        if (parsedWait > 0 && parsedWait <= 120) {
          itemWait = parsedWait;
        } else if (!parts[4] && parsedWait >= 1000) {
          hdFrom = String(parts[3]);
        }
      }
      if (parts[5]) {
        var parsedRep = Number(parts[5]);
        if (parsedRep > 1 && parsedRep <= 20) {
          repeat = parsedRep;
          hasCompactRepeat = true;
        }
      }

      var bucket = [];
      for (var r = 0; r < repeat; r++) {
        var roundImpl = shiftImplId(baseImpl, deltaDays, r);
        var tpl = baseUrl
          .replace(/占位参数1/g, did)
          .replace(/占位参数2/g, roundImpl)
          .replace(/占位参数3/g, sid)
          .replace(/占位参数4/g, hdFrom);
        var itemUrl = wrapUrl(tpl, scheme);
        if (itemUrl) {
          bucket.push({ key: did + '_' + sid, url: itemUrl, wait: itemWait });
        }
      }
      if (bucket.length) buckets.push(bucket);
    });

    var expanded = hasCompactRepeat
      ? interleaveBuckets(buckets)
      : buckets.reduce(function (acc, b) { return acc.concat(b); }, []);

    if (expanded.length > 0 && mainUrl) {
      data.push({ url: mainUrl, wait: randInt(4, 7) });
    }

    expanded.forEach(function (step) {
      sinceMain += 1;
      var needMain = mainIndex > 0 && sinceMain >= mainIndex;
      var jitter = randInt(0, 4);
      data.push({
        url: step.url,
        wait: (needMain ? step.wait + 2 : step.wait) + jitter
      });
      if (needMain && mainUrl) {
        data.push({ url: mainUrl, wait: randInt(4, 8) });
        sinceMain = 0;
      }
    });

    if (expanded.length > 0 && oneTask.endpage) {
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
