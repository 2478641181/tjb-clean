/**
 * Loon 淘金币纯净版拦截脚本
 * 1. ctt1818.com/tjb/get_tjb_b.php -> 直接返回 {}
 * 2. raw.gitcode.com/.../tjb.json  -> 直接返回 GitHub 个人仓库的 tjb.json
 */

const CLEAN_CONFIG_URL = "https://raw.githubusercontent.com/2478641181/tjb-clean/main/tjb.json";
const reqUrl = ($request && $request.url) || "";

if (reqUrl.indexOf("ctt1818.com/tjb/get_tjb_b.php") !== -1) {
  $done({
    response: {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8"
      },
      body: "{}"
    }
  });
} else if (reqUrl.indexOf("raw.gitcode.com/Oemers/TTTASK/raw/main/src/taobao/new/tjb.json") !== -1) {
  $httpClient.get(
    {
      url: CLEAN_CONFIG_URL + "?t=" + Date.now(),
      timeout: 12
    },
    function (error, response, data) {
      if (error || !data || response.status !== 200) {
        console.log("[tjb-clean] 获取 GitHub tjb.json 失败: " + (error || (response && response.status)));
        $done({});
        return;
      }
      $done({
        response: {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8"
          },
          body: data
        }
      });
    }
  );
} else {
  $done({});
}
