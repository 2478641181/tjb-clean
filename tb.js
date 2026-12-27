function run() {
  var data = [];
  var taskList = (DATA && DATA.activity && DATA.activity.taskList) || [];
  var tasks = taskList.map(function (k) {
    return DATA.taskData[k];
  }).filter(Boolean);

  tasks.forEach(function (oneTask) {
    var t = oneTask.task || {};
    var items = t.item || [];
    var before = t.before || [];
    var baseUrl = t.baseurl || '';
    var scheme = t.scheme || 'taobao://m.taobao.com/tbopen/index.html?h5Url=';
    var mainUrl = oneTask.main || 'taobao://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fm.taobao.com';
    var wait = Number(t.wait || 20);
    var mainIndex = Number(t.mainIndex || 0);

    // 前置任务
    before.forEach(function (b) {
      if (!b || !b.url) return;
      var raw = b.url.indexOf('http') === 0 ? b.url : ('https' + b.url);
      data.push({
        url: scheme + encodeURIComponent(raw),
        wait: Number(b.wait || 5)
      });
    });

    // 进入主页
    data.push({ url: mainUrl, wait: 5 });

    // 逐条任务
    items.forEach(function (line, i) {
      var parts = String(line || '').trim().split(/\s+/);
      if (!parts[0]) return;
      var url = baseUrl;
      parts.forEach(function (p, idx) {
        url = url.replace(new RegExp('占位参数' + (idx + 1), 'g'), p);
      });
      if (url.indexOf('://') === 0) url = 'https' + url;

      data.push({
        url: scheme + encodeURIComponent(url),
        wait: (mainIndex > 0 && (i + 1) % mainIndex === 0) ? wait + 3 : wait
      });

      if (mainIndex > 0 && (i + 1) % mainIndex === 0) {
        data.push({ url: mainUrl, wait: 5 });
      }
    });

    // 回到主页结束
    data.push({ url: oneTask.endpage || mainUrl, wait: 5 });
  });

  if (runNum > 1) {
    data = data.slice(runNum - 1);
  }

  return JSON.stringify({
    succes: 'ok',
    data: data
  });
}
