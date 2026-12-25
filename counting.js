/* Google Analytics for the main site and the cricket games. Nothing from Google loads until the visitor says yes.
 * The games' own anonymous counts are separate (cricket/stats.js). Its off switch, and "Don't count me here" on the
 * dashboard, turn this off too. Load it with async, never defer: a slow signal must not hold up a saved game. See /cricket/privacy/. SiteCounting.choice(), .set(bool), .blocked(). */
(() => {
  // Shared with moneymzansi.co.za: in Google Analytics, filter on Hostname to see one site.
  const ID = "G-7626CQ4H69", HOSTS = ["michaelfourie.co.za", "www.michaelfourie.co.za"], KEY = "site-google-counting", OFF = "cricket-stats-off";
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
  const testing = location.hostname === "localhost" && get("cricket-stats-test") === "1";
  let loaded = false, bar = null;

  function blocked() {
    if (navigator.globalPrivacyControl || [navigator.doNotTrack, window.doNotTrack].some((v) => v === "1" || v === "yes")) return "signal";
    if (get(OFF) === "1") return "off";
    if (!testing && (!HOSTS.includes(location.hostname) || navigator.webdriver)) return "local";
    return "";
  }
  const choice = () => get(KEY);

  // Friend links and saved games can sit in the address, so only the path and campaign labels are sent.
  function address() {
    const keep = new URLSearchParams();
    for (const [k, v] of new URLSearchParams(location.search)) if (/^utm_(source|medium|campaign)$/.test(k)) keep.set(k, v.slice(0, 60));
    return location.origin + location.pathname + (keep.size ? "?" + keep : "");
  }
  function referrer() {
    try { const r = new URL(document.referrer); return /^https?:$/.test(r.protocol) ? r.origin + (r.origin === location.origin ? r.pathname : "/") : ""; } catch { return ""; }
  }
  function load() {
    window["ga-disable-" + ID] = false;
    if (loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", ID, { page_location: address(), page_referrer: referrer(), allow_google_signals: false, allow_ad_personalization_signals: false, cookie_expires: 180 * 86400 });
    const s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
    document.head.append(s);
    detail();
  }

  /* Detail, sent only while Google is on. Names of our own pages, projects and cricketers, never anything a visitor types. */
  const page = location.pathname.replace(/index(\.html)?$/, ""), game = /^\/cricket\/(t20|odi|tests|sa20)\//.exec(page)?.[1] || (page.startsWith("/cricket") ? "home" : "");
  const short = (v) => String(v).replace(/\s+/g, " ").trim().slice(0, 100);
  function send(name, params) {
    if (!loaded || window["ga-disable-" + ID]) return;
    const p = {};
    for (const [k, v] of Object.entries(params || {})) if (["string", "number", "boolean"].includes(typeof v)) p[k] = typeof v === "number" ? v : typeof v === "boolean" ? (v ? "yes" : "no") : short(v);
    window.gtag("event", name, p);
  }
  // Every game event our own counts record (cricket/stats.js), as cricket_…; opening a page is already a page view.
  const fromGame = ([name, props]) => { if (name !== "open") send("cricket_" + name, { game, ...props }); };
  function detail() {
    if (game) return;
    document.addEventListener("click", (e) => {
      const el = e.target.closest?.("a,button"), href = el?.getAttribute("href") || "";
      if (!el || el.closest(".ask-count")) return;
      const place = area(el), project = el.closest(".project")?.querySelector("h3")?.textContent;
      const method = /wa\.me/.test(href) ? "whatsapp" : href.startsWith("tel:") ? "phone" : href.startsWith("mailto:") ? "email" : /linkedin\.com/.test(href) ? "linkedin" : null;
      if (method) send("contact_click", { method, place });
      else if (/CV\.pdf/i.test(href)) send("cv_download", { place });
      else if (project) send("project_click", { project, action: el.classList.contains("demo") ? "demo" : /github\.com/.test(href) ? "code" : "open" });
      else send("button_click", { button: el.getAttribute("aria-label") || el.textContent, place });
    }, true);
    const seen = new Set(), io = new IntersectionObserver((list) => list.forEach((x) => {
      if (!x.isIntersecting || seen.has(x.target)) return;
      seen.add(x.target); io.unobserve(x.target); send("section_view", { section: area(x.target) });
    }), { rootMargin: "-45% 0px -45% 0px" });
    document.querySelectorAll("section:not(.ask-count)").forEach((x) => io.observe(x));
  }
  function area(el) {
    const s = el.closest("section,header,footer,nav,.sticky-cta");
    return !s ? "page" : s.id || (s.tagName === "SECTION" ? short(s.querySelector("h1,h2")?.textContent || "section") : s.className === "sticky-cta" ? "sticky bar" : s.tagName.toLowerCase());
  }
  function stop() {
    window["ga-disable-" + ID] = true;
    for (const name of document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((n) => /^_ga(_|$)/.test(n)))
      for (const domain of ["", "; domain=" + location.hostname, "; domain=." + location.hostname.replace(/^www\./, "")]) document.cookie = `${name}=; max-age=0; path=/${domain}`;
  }
  function set(yes) {
    put(KEY, yes ? "yes" : "no");
    close();
    if (yes && !blocked()) load(); else stop();
  }

  function close() { bar?.remove(); bar = null; document.documentElement.style.removeProperty("--ask"); document.documentElement.classList.remove("ask-open"); }
  function ask() {
    const css = document.createElement("style");
    css.textContent = `.ask-count{position:fixed;z-index:60;left:0;right:0;bottom:0;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px 16px;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:#04120f;color:#fff;border-top:2px solid #ffd23f;font:500 15px/1.4 Barlow,Inter,system-ui,sans-serif;text-align:left}
.ask-count p{margin:0;max-width:560px;flex:1 1 260px;color:#fff;font:inherit}.ask-count a{color:#fff;text-decoration:underline}
.ask-count div{display:flex;gap:10px}.ask-count button{min-height:44px;min-width:104px;margin:0;padding:0 16px;border:2px solid #fff;border-radius:10px;background:none;box-shadow:none;color:#fff;font:700 15px/1 Barlow,Inter,system-ui,sans-serif;cursor:pointer}
.ask-count button:focus-visible,.ask-count a:focus-visible{outline:3px solid #ffd23f;outline-offset:2px}
.ask-open body{padding-bottom:var(--ask)}.ask-open body.match-active{padding-bottom:0}body.match-active .ask-count{display:none}@media print{.ask-count{display:none}}`;
    bar = document.createElement("section");
    bar.className = "ask-count"; bar.setAttribute("aria-label", "Visitor counting");
    bar.innerHTML = `<p>May I use Google Analytics to count visits? It sets cookies. No ads. <a href="/cricket/privacy/">Privacy</a></p><div><button type="button" data-ask="no">No thanks</button><button type="button" data-ask="yes">Allow</button></div>`;
    // Kept away from the games' own click handling.
    bar.addEventListener("click", (e) => { e.stopPropagation(); const b = e.target.closest("[data-ask]"); if (b) set(b.dataset.ask === "yes"); });
    document.head.append(css); document.body.append(bar);
    document.documentElement.style.setProperty("--ask", bar.offsetHeight + "px");
    document.documentElement.classList.add("ask-open");
  }

  window.SiteCounting = Object.freeze({ choice, set, blocked, stop: () => { close(); stop(); } });
  // From here on, game events come straight through. Any that waited for this file are passed on after a yes, and dropped otherwise.
  const waiting = Array.isArray(window.CricketCounts) ? window.CricketCounts : [];
  window.CricketCounts = { push: (item) => { try { fromGame(item); } catch {} } };
  dispatchEvent(new Event("sitecounting"));
  if (blocked()) { stop(); return; }
  if (choice() === "yes") { load(); waiting.forEach((item) => window.CricketCounts.push(item)); }
  else if (choice() !== "no" && put(KEY + "-test", "1")) { try { localStorage.removeItem(KEY + "-test"); } catch {}
    if (document.body && document.readyState !== "loading") ask(); else addEventListener("DOMContentLoaded", ask);
  }
})();
