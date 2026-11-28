// Legacy deploy validation marker: acc-os-x-maps-v17-roblox-icon-proxy
const CACHE="acc-os-x-v36-reliable-offline-20261128";
const MAP_CACHE="acc-os-x-maps-v18-mount-bbya-correct-place";
const MAP_ICON_REV="KAI_ONE_MY_MAPS_V18_MOUNT_BBYA_CORRECT_PLACE";
const MAP_CORE=[
  `./my-maps-launcher-v1.js?rev=${MAP_ICON_REV}`,
  "./launcher-layout-stability-v1.js?rev=KAI_ONE_LAUNCHER_LAYOUT_STABILITY_V6_BWD_ADMIN_OWNER"
];
const CORE=[
  "./",
  "./index.html",
  "./desktop-mode-v1.js?rev=KAI_ONE_DESKTOP_MODE_V1",
  "./app.js",
  "./home-launchpad.js",
  "./app-destinations-v1.js?rev=VERIFIED_DESTINATIONS_20261104",
  "./content-upload-v1.js?rev=OWNER_CONTENT_UPLOAD_V1",
  "./home-launcher-chain-v1.js?rev=KAI_ONE_HOME_LAUNCHER_CHAIN_V1",
  "./owner-phone-launcher-v1.js?rev=KAI_ONE_OWNER_PHONE_LAUNCHER_V3_FAST_TAP_BUILD10",
  "./owner-app-launcher-v2.js?rev=KAI_ONE_MY_APPS_V4_NEW_APPS_BWD_CLIENT_REMOVED",
  "./my-projects-launcher-v1.js?rev=KAI_ONE_MY_PROJECTS_V5_NADMO_LIVE",
  "./my-admin-launcher-v1.js?rev=KAI_ONE_MY_ADMIN_V3_BWD_OWNER_PACKAGE",
  "./release-version-v257.js?rev=BUILD257_PRODUCTION_PUBLISHING_STABLE",
  "./produce-copilot-v2578.js?rev=BUILD257_8_R4_OWNER_UPLOAD_DURABLE_PUBLISH",
  "./produce-copilot-preview-fix-v25762.js?rev=BUILD257_6_4_PREVIEW_ONLY_NO_SCROLL_CONTROL",
  "./kai-autopilot-media-drop-v1.js?rev=KAI_AUTOPILOT_MEDIA_DROP_V2_DURABLE_UPLOAD",
  "./kai-autopilot-folder-fallback-v1.js?rev=KAI_AUTOPILOT_SINGLE_MEDIA_BUTTON_V5_ANDROID_PICKER_FEEDBACK_COMPACT",
  "./home-quick-access-v1.js?rev=KAI_ONE_HOME_QUICK_ACCESS_V1_CHANNEL_INFO_COMPACT",
  "./poster-studio-v1.js?rev=BUILD253_KAI_CREATIVE",
  "./kai-creative-client.js?rev=BUILD253_KAI_CREATIVE_CLIENT_V1",
  "./pwa-owner-safety-v1.js?rev=PWA_OWNER_SAFETY_V1",
  "./publishing-unmatched-meta-diagnostic-v1.js?rev=KAI_ONE_META_DIAGNOSTIC_V1",
  "./publishing-mobile-page-picker-v1.js?rev=KAI_ONE_DIRECT_OWNER_PAGE_MAP_V4_ALWAYS_VISIBLE",
  "./publishing-page-aliases-v1.js?rev=KAI_ONE_OWNER_PAGE_ALIASES_V4_SOCIAL_PAGE_GATEWAY",
  "./publishing-sync-reconcile-v2.js?rev=KAI_ONE_PUBLISH_SYNC_RECONCILE_V2_BUILD8",
  "./build8-ui-stabilization-v1.js?rev=KAI_ONE_BUILD8_UI_V1",
  "./bali-wedding-dj-launcher-v1.js?rev=KAI_ONE_BWD_CLIENT_APP_EXCLUDED_FROM_MY_APPS_V1",
  "./sync-cctv-launcher-v1.js?rev=KAI_ONE_SYNC_CCTV_LAUNCHER_V1_BUILD8",
  "./manifest.webmanifest",
  "./acc-os-x-192-build250.png",
  "./acc-os-x-512-build250.png",
  "./acc-os-x-maskable-512-build250.png",
  "./version.json",
  "./build-info.json",
  "./build.json"
];
const LEGACY_CONNECTOR_HOST="acc-publish-connector.ardarawk.workers.dev";
const V2_CONNECTOR_HOST="acc-publish-connectorv2.ardarawk.workers.dev";
const MAP_NETWORK_PATHS=new Set([
  "/my-maps-launcher-v1.js",
  "/launcher-layout-stability-v1.js"
]);
const FORCE_FRESH=new Set([
  "/",
  "/index.html",
  "/desktop-mode-v1.js",
  "/app.js",
  "/home-launchpad.js",
  "/app-destinations-v1.js",
  "/content-upload-v1.js",
  "/division-sync-hub-v2.js",
  "/home-launcher-chain-v1.js",
  "/owner-phone-launcher-v1.js",
  "/service-worker.js",
  "/owner-app-launcher-v2.js",
  "/my-projects-launcher-v1.js",
  "/my-admin-launcher-v1.js",
  "/release-version-v257.js",
  "/produce-copilot-v2578.js",
  "/release-version-v258.js",
  "/produce-copilot-contract-guard-v259.js",
  "/produce-copilot-preview-fix-v25762.js",
  "/kai-autopilot-media-drop-v1.js",
  "/kai-autopilot-folder-fallback-v1.js",
  "/home-quick-access-v1.js",
  "/publishing-mobile-page-picker-v1.js",
  "/publishing-page-aliases-v1.js",
  "/publishing-sync-reconcile-v2.js",
  "/build8-ui-stabilization-v1.js",
  "/bali-wedding-dj-launcher-v1.js",
  "/sync-cctv-launcher-v1.js"
]);
// Network-first for same-origin static assets. Never cache APIs or authenticated requests.
function validStatic(response, url) {
  if (!response || !response.ok || response.redirected) return false;
  const type = (response.headers.get("Content-Type") || "").toLowerCase();
  if (/\.m?js$/i.test(url.pathname)) return /javascript|ecmascript/.test(type);
  if (/\.css$/i.test(url.pathname)) return type.includes("text/css");
  if (/\.(json|webmanifest)$/i.test(url.pathname)) return /json|manifest/.test(type);
  if (/\.(png|jpg|jpeg|webp|svg|ico)$/i.test(url.pathname)) return type.startsWith("image/");
  return true;
}
async function precache(cacheName, paths, required = new Set()) {
  const cache = await caches.open(cacheName);
  const results = await Promise.allSettled(paths.map(async path => {
    const url = new URL(path, self.location.href);
    const request = new Request(url.href, {cache:"reload"});
    const response = await fetch(request);
    if (!validStatic(response, url)) throw new Error("Invalid static asset: " + path);
    await cache.put(request, response);
  }));
  for (let i = 0; i < results.length; i++) {
    if (results[i].status === "rejected" && required.has(paths[i])) throw results[i].reason;
  }
}
self.addEventListener("install", event => event.waitUntil(
  Promise.all([
    precache(CACHE, CORE, new Set(["./index.html","./app.js"])),
    precache(MAP_CACHE, MAP_CORE)
  ]).then(() => self.skipWaiting())
));
self.addEventListener("activate", event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key =>
    key.startsWith("acc-os-x-") && key !== CACHE && key !== MAP_CACHE
  ).map(key => caches.delete(key)))).then(() => self.clients.claim())
));
async function offlineResponse(request, url, cacheName, mapKey) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(mapKey || request) || (mapKey ? await cache.match(request) : undefined);
  if (validStatic(hit, url)) return hit;
  if (request.mode === "navigate") {
    const shell = await cache.match(new URL("./index.html", self.location.href).href);
    if (shell && shell.ok) return shell;
    return new Response("ACC OS X sedang offline. Sambungkan internet untuk membuka aplikasi.", {
      status:503, headers:{"Content-Type":"text/plain;charset=UTF-8","Cache-Control":"no-store"}
    });
  }
  // A missing script, image, or stylesheet must never receive the HTML app shell.
  return Response.error();
}
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (url.hostname === LEGACY_CONNECTOR_HOST) {
    const target = new URL(event.request.url);
    target.hostname = V2_CONNECTOR_HOST;
    event.respondWith(fetch(new Request(target.toString(),event.request)));
    return;
  }
  if (url.origin !== self.location.origin || event.request.method !== "GET") return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/api" || url.pathname === "/health" ||
      url.pathname.startsWith("/__acc_native/") ||
      event.request.headers.has("Authorization") || event.request.headers.has("X-ACC-Access-Code")) return;
  const isMap = MAP_NETWORK_PATHS.has(url.pathname);
  const cacheName = isMap ? MAP_CACHE : CACHE;
  const mapKey = isMap ? new Request(url.origin + url.pathname) : null;
  const request = isMap || FORCE_FRESH.has(url.pathname)
    ? new Request(event.request,{cache:"reload"}) : event.request;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (validStatic(response, url) && !/no-store|private/i.test(response.headers.get("Cache-Control") || "")) {
        const copy = response.clone();
        event.waitUntil(caches.open(cacheName).then(cache => cache.put(mapKey || event.request, copy)).catch(() => {}));
      }
      if (response.ok && !validStatic(response, url) && /\.(m?js|css|json|webmanifest|png|jpg|jpeg|webp|svg|ico)$/i.test(url.pathname)) {
        return offlineResponse(event.request, url, cacheName, mapKey);
      }
      return response;
    } catch {
      return offlineResponse(event.request, url, cacheName, mapKey);
    }
  })());
});
self.addEventListener("message", event => {if(event.data?.type==="SKIP_WAITING") self.skipWaiting();});
