// 页面刚打开、游戏的代码还没下来的那几秒归它管。四个页面都把它原样写进 HTML（vite.config.ts 的 bootScript），
// 用最普通的写法，模块没下来也跑得动：下了很久说一声；下不动给个「再试一次」；游戏自己的脚本没了（网站一天更新好几回，
// 刚好赶上的那几秒旧文件已经不在）就自己重开一次，一分钟最多一次。
(function () {
  var en = !/^zh/i.test(navigator.language || 'zh');
  try { en = (localStorage.getItem('hang-on:lang') || (en ? 'en' : 'zh')) === 'en'; } catch (e) {}
  if (/[?&]lang=en/.test(location.search)) en = true;
  if (/[?&]lang=zh/.test(location.search)) en = false;
  var name = document.getElementById('bootName');
  var line = document.getElementById('bootLine');
  if (en && name) name.textContent = 'Hang On';
  // 来追我的链接：服务器把「谁、几秒，等你来追」写在这一行上，英文的放在 data-en
  if (en && line) line.textContent = line.getAttribute('data-en') || 'Opening…';
  setTimeout(function () { if (document.getElementById('boot') && line) line.textContent = en ? 'Still downloading. Slow connection…' : '还在下载，网有点慢…'; }, 8000);
  var asked = false;
  var again = function (zh, eng) {
    var boot = document.getElementById('boot');
    if (!boot || asked) return;
    asked = true;
    if (line) line.textContent = en ? eng : zh;
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = en ? 'Try again' : '再试一次';
    b.onclick = function () { location.reload(); };
    boot.appendChild(b);
  };
  setTimeout(function () { again('等太久了，可能没连上。', 'This is taking too long.'); }, 25000);
  addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window) {
      // 图、字体、别人的脚本（访客统计）没下来不管；游戏自己的脚本没下来才是打不开
      if (t.tagName !== 'SCRIPT' || !/\/hang-on\/assets\//.test(t.src || '')) return;
      try {
        var last = +(sessionStorage.getItem('hang-on:again') || 0);
        if (Date.now() - last > 60000) {
          sessionStorage.setItem('hang-on:again', String(Date.now()));
          // 先把这一页要的每个脚本重新要一遍，再重开：iPhone 的 Safari 会记着「没有」，光重开不再去问（src/again.ts 的 afresh）
          var all = [].map.call(document.querySelectorAll('script[type=module][src],link[rel=modulepreload]'), function (n) {
            var u = n.src || n.href;
            var fresh = function () { return fetch(u, { cache: 'reload' }).catch(function () {}); };
            return fetch(u).then(function (r) { return r.ok ? r : fresh(); }, fresh);
          });
          var go = function () { location.reload(); };
          Promise.all(all).then(go);
          setTimeout(go, 4000);
          return;
        }
      } catch (x) {}
    }
    again('没打开，再试一次。', 'That did not open. Try again.');
  }, true);
})();
