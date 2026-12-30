/* Runs before the app, written in old-style JavaScript on purpose so even very old browsers can run it.
   1. If the browser is too old for the app, show an "update your browser" message instead of a blank page.
   2. If the page is opened inside Instagram, Facebook, TikTok, Snapchat and similar apps, suggest opening it
      in Chrome or Safari, where sign-in, payments and "Add to Home Screen" work properly. */
(function () {
  var ua = navigator.userAgent || "";
  var android = /Android/i.test(ua);
  var ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  // ---- 1. Old browser check: the app needs ?., ?? and ||= (Chrome 85+, Safari 14+, Samsung Internet 14+).
  var modern = true;
  try { modern = new Function("var a = {}; a.b ||= 1; return (a?.b ?? 0) === 1;")() && !!window.Promise && !!window.fetch; }
  catch (e) { modern = false; }

  function showOld() {
    if (window.__nnOldShown) return; window.__nnOldShown = true;
    var how = android ? "Open the <b>Play Store</b>, search <b>Chrome</b> and tap <b>Update</b>. Then open this link again in Chrome."
      : ios ? "Open <b>Settings → General → Software Update</b> and install the update. Then open this link again in Safari."
      : "Update your browser (Chrome, Safari, Edge or Firefox), then open this link again.";
    document.body.innerHTML = '<div style="font-family:Nunito,Arial,sans-serif;max-width:420px;margin:12vh auto;padding:24px;text-align:center;color:#1b2742">' +
      '<div style="font-size:56px">🛡️</div><h1 style="font-size:24px;margin:10px 0">Your browser needs an update</h1>' +
      '<p style="font-size:17px;line-height:1.5">Non Negotiables needs a newer browser to run.</p>' +
      '<p style="font-size:17px;line-height:1.5">' + how + '</p>' +
      '<p style="font-size:14px;color:#6b7891;margin-top:24px">Still stuck? Email hello@nonnegotiablesapp.com</p></div>';
  }
  if (!modern) {
    if (document.body) showOld(); else document.addEventListener("DOMContentLoaded", showOld);
    return;
  }
  // Safety net: if the app's code fails to even load (a browser feature missing), show the same message.
  window.addEventListener("error", function (e) {
    if (e && e.error && e.error.name === "SyntaxError" && /\/js\/(app|viking|quotes)\.js/.test(e.filename || "")) showOld();
  });

  // ---- 2. In-app browser tip.
  var inApp = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Snapchat|TikTok|musical_ly|BytedanceWebview|Line\/|Twitter|LinkedInApp|Pinterest/i.test(ua);
  if (!inApp) return;
  try { if (sessionStorage.getItem("nn-inapp-dismissed")) return; } catch (e) {}

  function showTip() {
    var bar = document.createElement("div");
    bar.setAttribute("role", "dialog");
    bar.style.cssText = "position:fixed;left:10px;right:10px;top:10px;z-index:99999;background:#0f1b3d;color:#fff;border-radius:16px;" +
      "padding:14px 16px;font-family:Nunito,Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:15px;line-height:1.4";
    var url = location.href;
    var body = android
      ? 'For the best experience, open this in your phone\'s browser (like <b>Chrome</b> or <b>Samsung Internet</b>). Sign-in and payments work better there. ' +
        'If the button doesn\'t work, tap <b>⋮</b> (top right) → <b>Open in browser</b>.'
      : 'For the best experience, open this in <b>Safari</b>: tap <b>•••</b> (top or bottom corner) → <b>Open in browser</b>. ' +
        'Sign-in, payments and adding the app to your Home Screen work there.';
    bar.innerHTML = '<div style="font-weight:800;font-size:16px;margin-bottom:4px">Open in your browser 🌐</div><div>' + body + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"></div>';
    var row = bar.lastChild;
    function btn(label, gold) {
      var b = document.createElement(gold ? "a" : "button");
      b.textContent = label;
      b.style.cssText = "border:0;border-radius:12px;padding:10px 14px;font-weight:800;font-size:15px;text-decoration:none;font-family:inherit;" +
        (gold ? "background:#ffc61a;color:#3b2a00" : "background:rgba(255,255,255,.15);color:#fff");
      row.appendChild(b); return b;
    }
    if (android) {
      // No package name: Android opens the phone's default browser, whichever one it is (Chrome, Samsung Internet, Firefox...).
      var open = btn("Open in browser", true);
      open.href = "intent://" + url.replace(/^https?:\/\//, "") + "#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=" + encodeURIComponent(url) + ";end";
    } else {
      var copy = btn("Copy link", true); copy.href = "#";
      copy.addEventListener("click", function (e) {
        e.preventDefault();
        try { navigator.clipboard.writeText(url); copy.textContent = "Copied! Paste it in Safari"; } catch (err) { copy.textContent = url; }
      });
    }
    btn("Not now", false).addEventListener("click", function () {
      bar.parentNode.removeChild(bar);
      try { sessionStorage.setItem("nn-inapp-dismissed", "1"); } catch (e) {}
    });
    document.body.appendChild(bar);
  }
  if (document.body) showTip(); else document.addEventListener("DOMContentLoaded", showTip);
})();
