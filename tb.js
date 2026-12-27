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
    var wait = Number(t.wait || 15);
    var mainIndex = Number(t.mainIndex || 0);

    before.forEach(function (b) {
      if (!b || !b.url) return;
      var raw = b.url.indexOf('http') === 0 ? b.url : ('https' + b.url);
      data.push({
        url: scheme + encodeURIComponent(raw),
        wait: Number(b.wait || 5)
      });
    });

    data.push({ url: mainUrl, wait: 5 });

    items.forEach(function (line, i) {
      var parts = String(line || '').trim().split(/\s+/);
      if (!parts[0]) return;
      var url = baseUrl;
      var itemWait = wait;
      // 格式: deliveryId implId [sceneId] [wait]
      url = url.replace(/占位参数1/g, parts[0] || '');
      url = url.replace(/占位参数2/g, parts[1] || '');
      if (parts[2]) {
        url = url.replace(/占位参数3/g, parts[2]);
      } else {
        url = url.replace(/占位参数3/g, '5365');
      }
      if (parts[3]) {
        itemWait = Number(parts[3]) || wait;
      }
      if (url.indexOf('://') === 0) url = 'https' + url;

      data.push({
        url: scheme + encodeURIComponent(url),
        wait: (mainIndex > 0 && (i + 1) % mainIndex === 0) ? itemWait + 3 : itemWait
      });

      if (mainIndex > 0 && (i + 1) % mainIndex === 0) {
        data.push({ url: mainUrl, wait: 5 });
      }
    });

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
