/**
 * Loon 淘金币纯净版动态拦截脚本
 * 1. ctt1818.com/tjb/get_tjb_b.php -> 直接返回 {}
 * 2. raw.gitcode.com/.../tjb.json  ->
 *    - 若配置了个人 Cookie（包含 _m_h5_tk），先实时调用 mtop.taobao.pentaprism.scene.query
 *      拉取 sceneId=5365 与 9448 的待完成任务并动态生成 tjb.json 返回
 *    - 若未配置 Cookie、token 过期或请求失败，自动回退到 GitHub 静态 tjb.json
 */

const CLEAN_CONFIG_URL = "https://raw.githubusercontent.com/2478641181/tjb-clean/main/tjb.json";
const TB_JS_URL = "https://raw.githubusercontent.com/2478641181/tjb-clean/main/tb.js";
const MTOP_API = "mtop.taobao.pentaprism.scene.query";
const MTOP_VERSION = "1.0";
const APP_KEY = "12574478";
const SCENE_IDS = ["5365", "9448"];
const SKIP_TYPES = {
  task_trade: true,
  task_app_guide_push: true,
  system_task_process_new: true,
  system_task_sign: true
};

const reqUrl = ($request && $request.url) || "";

function getCookie() {
  try {
    if (typeof $argument !== "undefined" && $argument) {
      if (typeof $argument === "string") {
        const s = $argument.trim();
        if (s && s !== "{tb_cookie}") return s;
      } else if ($argument.tb_cookie) {
        return String($argument.tb_cookie).trim();
      }
    }
  } catch (e) {}
  try {
    const saved = $persistentStore.read("tb_cookie");
    if (saved) return String(saved).trim();
  } catch (e) {}
  return "";
}

function parseToken(cookieStr) {
  const m = String(cookieStr || "").match(/_m_h5_tk=([^;_]+)/);
  return m ? m[1] : "";
}

function buildConfig(items, tipText) {
  return {
    activity: {
      tip: tipText,
      vvv: 1,
      shortcut: "",
      list: ["开始任务"],
      mapping: {
        开始任务: { type: "task", key: ["赚金币"] }
      },
      taskList: ["赚金币"]
    },
    taskData: {
      tag: "tjb_clean",
      common: { url: TB_JS_URL },
      赚金币: {
        type: "task1",
        endpage: "taobao://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fm.taobao.com",
        main: "taobao://m.taobao.com/tbopen/index.html?h5Url=https%3A%2F%2Fm.taobao.com",
        endMessage: "淘金币任务结束",
        task: {
          tag: "tjb_clean",
          scheme: "taobao://m.taobao.com/tbopen/index.html?h5Url=",
          baseurl: "https://pages.tmall.com/wow/go/mx-growth/undertake/3d47a29c22504699886d09f9b7a5a067?disableNav=YES&deliveryId=占位参数1&sceneId=占位参数3&hd_from_id=100089&implId=占位参数2",
          wait: 15,
          mainIndex: 3,
          before: [],
          item: items
        }
      }
    }
  };
}

function replyJson(obj) {
  $done({
    response: {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: typeof obj === "string" ? obj : JSON.stringify(obj)
    }
  });
}

function fallbackToGitHub(reason) {
  console.log("[tjb-clean] 回退到 GitHub 静态配置: " + reason);
  try {
    $notification.post("淘金币纯净版", "已拦截配置（回退 GitHub）", reason);
  } catch (e) {}
  $httpClient.get({ url: CLEAN_CONFIG_URL + "?t=" + Date.now(), timeout: 10 }, function (err, resp, data) {
    if (err || !data || !resp || resp.status !== 200) {
      $done({});
      return;
    }
    replyJson(data);
  });
}

function queryScene(sceneId, cookieStr, token, cb) {
  const dataStr = JSON.stringify({ sceneId: sceneId });
  const t = String(Date.now());
  const sign = md5(token + "&" + t + "&" + APP_KEY + "&" + dataStr);
  const query = [
    "jsv=2.6.1",
    "appKey=" + APP_KEY,
    "t=" + t,
    "sign=" + sign,
    "api=" + MTOP_API,
    "v=" + MTOP_VERSION,
    "type=json",
    "dataType=json",
    "valueType=original",
    "data=" + encodeURIComponent(dataStr)
  ].join("&");

  const url = "https://h5api.m.taobao.com/h5/" + MTOP_API + "/" + MTOP_VERSION + "/?" + query;
  $httpClient.get(
    {
      url: url,
      timeout: 8,
      headers: {
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        "Referer": "https://pages.tmall.com/",
        "Origin": "https://pages.tmall.com",
        "Cookie": cookieStr
      }
    },
    function (err, resp, data) {
      if (err || !data) {
        cb(err || "empty response", null);
        return;
      }
      try {
        const json = JSON.parse(data);
        cb(null, json);
      } catch (e) {
        cb("invalid json", null);
      }
    }
  );
}

function fetchAllScenes(cookieStr) {
  const token = parseToken(cookieStr);
  if (!token) {
    fallbackToGitHub("Cookie 中缺少 _m_h5_tk");
    return;
  }

  const collected = [];
  let idx = 0;

  function next() {
    if (idx >= SCENE_IDS.length) {
      if (!collected.length) {
        fallbackToGitHub("未获取到可执行任务（可能已全部完成或 Cookie 已过期）");
        return;
      }
      const tip = "淘金币任务（实时更新）\n本次共 " + collected.length + " 条待完成任务";
      console.log("[tjb-clean] 动态拉取成功，共 " + collected.length + " 条任务");
      try {
        $notification.post("淘金币纯净版", "任务列表已自动更新", "共 " + collected.length + " 条待完成任务");
      } catch (e) {}
      replyJson(buildConfig(collected, tip));
      return;
    }

    const sid = SCENE_IDS[idx++];
    queryScene(sid, cookieStr, token, function (err, res) {
      if (err) {
        console.log("[tjb-clean] sceneId=" + sid + " 失败: " + err);
        next();
        return;
      }
      const ret = (res && res.ret) || [];
      if (ret.some(function (r) { return String(r).indexOf("TOKEN") !== -1; })) {
        fallbackToGitHub("Cookie/token 已过期: " + ret.join(","));
        return;
      }
      const models = (res && res.data && res.data.model) || [];
      models.forEach(function (m) {
        if (!m || m.complete === "true") return;
        if (SKIP_TYPES[m.taskType]) return;
        const tp = m.taskParams || {};
        const deliveryId = tp.deliveryId || m.id || "";
        const implId = tp.implId || "";
        if (!deliveryId || !implId) return;
        const desc = (m.assets && m.assets.desc) || "";
        const w = desc.indexOf("15秒") !== -1 ? 20 : 10;
        collected.push(deliveryId + " " + implId + " " + sid + " " + w);
      });
      next();
    });
  }

  next();
}

// ---------- 纯 JS MD5 实现（兼容 Loon 运行环境） ----------
function md5(string) {
  function rotateLeft(lValue, iShiftBits) {
    return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
  }
  function addUnsigned(lX, lY) {
    const lX8 = lX & 0x80000000;
    const lY8 = lY & 0x80000000;
    const lX4 = lX & 0x40000000;
    const lY4 = lY & 0x40000000;
    const lResult = (lX & 0x3fffffff) + (lY & 0x3fffffff);
    if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
    if (lX4 | lY4) {
      if (lResult & 0x40000000) return lResult ^ 0xc0000000 ^ lX8 ^ lY8;
      return lResult ^ 0x40000000 ^ lX8 ^ lY8;
    }
    return lResult ^ lX8 ^ lY8;
  }
  function f(x, y, z) { return (x & y) | (~x & z); }
  function g(x, y, z) { return (x & z) | (y & ~z); }
  function h(x, y, z) { return x ^ y ^ z; }
  function i(x, y, z) { return y ^ (x | ~z); }
  function ff(a, b, c, d, x, s, ac) {
    a = addUnsigned(a, addUnsigned(addUnsigned(f(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function gg(a, b, c, d, x, s, ac) {
    a = addUnsigned(a, addUnsigned(addUnsigned(g(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function hh(a, b, c, d, x, s, ac) {
    a = addUnsigned(a, addUnsigned(addUnsigned(h(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function ii(a, b, c, d, x, s, ac) {
    a = addUnsigned(a, addUnsigned(addUnsigned(i(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function convertToWordArray(str) {
    const lMessageLength = str.length;
    const lNumberOfWordsTemp1 = lMessageLength + 8;
    const lNumberOfWordsTemp2 = (lNumberOfWordsTemp1 - (lNumberOfWordsTemp1 % 64)) / 64;
    const lNumberOfWords = (lNumberOfWordsTemp2 + 1) * 16;
    const lWordArray = Array(lNumberOfWords - 1).fill(0);
    let lBytePosition = 0;
    let lByteCount = 0;
    while (lByteCount < lMessageLength) {
      const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
      lBytePosition = (lByteCount % 4) * 8;
      lWordArray[lWordCount] = lWordArray[lWordCount] | (str.charCodeAt(lByteCount) << lBytePosition);
      lByteCount++;
    }
    const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
    lBytePosition = (lByteCount % 4) * 8;
    lWordArray[lWordCount] = lWordArray[lWordCount] | (0x80 << lBytePosition);
    lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
    lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
    return lWordArray;
  }
  function wordToHex(lValue) {
    let wordToHexValue = "";
    for (let lCount = 0; lCount <= 3; lCount++) {
      const lByte = (lValue >>> (lCount * 8)) & 255;
      const temp = "0" + lByte.toString(16);
      wordToHexValue += temp.substr(temp.length - 2, 2);
    }
    return wordToHexValue;
  }
  function utf8Encode(str) {
    str = str.replace(/\r\n/g, "\n");
    let utftext = "";
    for (let n = 0; n < str.length; n++) {
      const c = str.charCodeAt(n);
      if (c < 128) {
        utftext += String.fromCharCode(c);
      } else if (c > 127 && c < 2048) {
        utftext += String.fromCharCode((c >> 6) | 192);
        utftext += String.fromCharCode((c & 63) | 128);
      } else {
        utftext += String.fromCharCode((c >> 12) | 224);
        utftext += String.fromCharCode(((c >> 6) & 63) | 128);
        utftext += String.fromCharCode((c & 63) | 128);
      }
    }
    return utftext;
  }

  const x = convertToWordArray(utf8Encode(string));
  let a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476;
  const S11 = 7, S12 = 12, S13 = 17, S14 = 22;
  const S21 = 5, S22 = 9, S23 = 14, S24 = 20;
  const S31 = 4, S32 = 11, S33 = 16, S34 = 23;
  const S41 = 6, S42 = 10, S43 = 15, S44 = 21;

  for (let k = 0; k < x.length; k += 16) {
    const AA = a, BB = b, CC = c, DD = d;
    a = ff(a, b, c, d, x[k + 0], S11, 0xd76aa478);
    d = ff(d, a, b, c, x[k + 1], S12, 0xe8c7b756);
    c = ff(c, d, a, b, x[k + 2], S13, 0x242070db);
    b = ff(b, c, d, a, x[k + 3], S14, 0xc1bdceee);
    a = ff(a, b, c, d, x[k + 4], S11, 0xf57c0faf);
    d = ff(d, a, b, c, x[k + 5], S12, 0x4787c62a);
    c = ff(c, d, a, b, x[k + 6], S13, 0xa8304613);
    b = ff(b, c, d, a, x[k + 7], S14, 0xfd469501);
    a = ff(a, b, c, d, x[k + 8], S11, 0x698098d8);
    d = ff(d, a, b, c, x[k + 9], S12, 0x8b44f7af);
    c = ff(c, d, a, b, x[k + 10], S13, 0xffff5bb1);
    b = ff(b, c, d, a, x[k + 11], S14, 0x895cd7be);
    a = ff(a, b, c, d, x[k + 12], S11, 0x6b901122);
    d = ff(d, a, b, c, x[k + 13], S12, 0xfd987193);
    c = ff(c, d, a, b, x[k + 14], S13, 0xa679438e);
    b = ff(b, c, d, a, x[k + 15], S14, 0x49b40821);
    a = gg(a, b, c, d, x[k + 1], S21, 0xf61e2562);
    d = gg(d, a, b, c, x[k + 6], S22, 0xc040b340);
    c = gg(c, d, a, b, x[k + 11], S23, 0x265e5a51);
    b = gg(b, c, d, a, x[k + 0], S24, 0xe9b6c7aa);
    a = gg(a, b, c, d, x[k + 5], S21, 0xd62f105d);
    d = gg(d, a, b, c, x[k + 10], S22, 0x02441453);
    c = gg(c, d, a, b, x[k + 15], S23, 0xd8a1e681);
    b = gg(b, c, d, a, x[k + 4], S24, 0xe7d3fbc8);
    a = gg(a, b, c, d, x[k + 9], S21, 0x21e1cde6);
    d = gg(d, a, b, c, x[k + 14], S22, 0xc33707d6);
    c = gg(c, d, a, b, x[k + 3], S23, 0xf4d50d87);
    b = gg(b, c, d, a, x[k + 8], S24, 0x455a14ed);
    a = gg(a, b, c, d, x[k + 13], S21, 0xa9e3e905);
    d = gg(d, a, b, c, x[k + 2], S22, 0xfcefa3f8);
    c = gg(c, d, a, b, x[k + 7], S23, 0x676f02d9);
    b = gg(b, c, d, a, x[k + 12], S24, 0x8d2a4c8a);
    a = hh(a, b, c, d, x[k + 5], S31, 0xfffa3942);
    d = hh(d, a, b, c, x[k + 8], S32, 0x8771f681);
    c = hh(c, d, a, b, x[k + 11], S33, 0x6d9d6122);
    b = hh(b, c, d, a, x[k + 14], S34, 0xfde5380c);
    a = hh(a, b, c, d, x[k + 1], S31, 0xa4beea44);
    d = hh(d, a, b, c, x[k + 4], S32, 0x4bdecfa9);
    c = hh(c, d, a, b, x[k + 7], S33, 0xf6bb4b60);
    b = hh(b, c, d, a, x[k + 10], S34, 0xbebfbc70);
    a = hh(a, b, c, d, x[k + 13], S31, 0x289b7ec6);
    d = hh(d, a, b, c, x[k + 0], S32, 0xeaa127fa);
    c = hh(c, d, a, b, x[k + 3], S33, 0xd4ef3085);
    b = hh(b, c, d, a, x[k + 6], S34, 0x04881d05);
    a = hh(a, b, c, d, x[k + 9], S31, 0xd9d4d039);
    d = hh(d, a, b, c, x[k + 12], S32, 0xe6db99e5);
    c = hh(c, d, a, b, x[k + 15], S33, 0x1fa27cf8);
    b = hh(b, c, d, a, x[k + 2], S34, 0xc4ac5665);
    a = ii(a, b, c, d, x[k + 0], S41, 0xf4292244);
    d = ii(d, a, b, c, x[k + 7], S42, 0x432aff97);
    c = ii(c, d, a, b, x[k + 14], S43, 0xab9423a7);
    b = ii(b, c, d, a, x[k + 5], S44, 0xfc93a039);
    a = ii(a, b, c, d, x[k + 12], S41, 0x655b59c3);
    d = ii(d, a, b, c, x[k + 3], S42, 0x8f0ccc92);
    c = ii(c, d, a, b, x[k + 10], S43, 0xffeff47d);
    b = ii(b, c, d, a, x[k + 1], S44, 0x85845dd1);
    a = ii(a, b, c, d, x[k + 8], S41, 0x6fa87e4f);
    d = ii(d, a, b, c, x[k + 15], S42, 0xfe2ce6e0);
    c = ii(c, d, a, b, x[k + 6], S43, 0xa3014314);
    b = ii(b, c, d, a, x[k + 13], S44, 0x4e0811a1);
    a = ii(a, b, c, d, x[k + 4], S41, 0xf7537e82);
    d = ii(d, a, b, c, x[k + 11], S42, 0xbd3af235);
    c = ii(c, d, a, b, x[k + 2], S43, 0x2ad7d2bb);
    b = ii(b, c, d, a, x[k + 9], S44, 0xeb86d391);
    a = addUnsigned(a, AA);
    b = addUnsigned(b, BB);
    c = addUnsigned(c, CC);
    d = addUnsigned(d, DD);
  }
  return (wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d)).toLowerCase();
}

// ---------- 入口 ----------
if (reqUrl.indexOf("ctt1818.com/tjb/get_tjb_b.php") !== -1) {
  console.log("[tjb-clean] 已拦截推广接口 ctt1818.com");
  replyJson({});
} else if (reqUrl.indexOf("raw.gitcode.com/Oemers/TTTASK/raw/main/src/taobao/tbck/tb.txt") !== -1) {
  console.log("[tjb-clean] 已拦截原版 tb.txt，替换为 GitHub 纯净 tb.js");
  $httpClient.get({ url: TB_JS_URL + "?t=" + Date.now(), timeout: 10 }, function (err, resp, data) {
    if (err || !data || !resp || resp.status !== 200) {
      $done({});
      return;
    }
    $done({
      response: {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
        body: data
      }
    });
  });
} else if (reqUrl.indexOf("raw.gitcode.com/Oemers/TTTASK/raw/main/src/taobao/new/tjb.json") !== -1) {
  const cookieStr = getCookie();
  if (cookieStr) {
    fetchAllScenes(cookieStr);
  } else {
    fallbackToGitHub("未配置 Cookie");
  }
} else {
  $done({});
}
