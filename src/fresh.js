// The plain link always plays the newest build. Browsers may keep a saved copy for a while, and a tab left open keeps its old one, so the page
// asks the site whether it has changed: when it opens, and when the player comes back to it. No answer (offline) means carry on as we are.
const TRIED = 'swellseeker.tried', idOf = html => (html.match(/name="build" content="(\w+)"/) || [])[1];
export function keepFresh(free) { // free(back) = nothing would be lost by reloading now
  const mine = document.querySelector('meta[name=build]')?.content; if (!mine || window.top !== window || !/^https?:$/.test(location.protocol)) return;
  const u = new URL(location.href); if (u.searchParams.has('v')) { u.searchParams.delete('v'); history.replaceState(null, '', u); } // old links carried a version number
  let last = 0, asking = false;
  const ask = async back => { if (asking || back && Date.now() - last < 30000) return; asking = true; last = Date.now();
    try { const r = await fetch(location.href, { cache: 'no-cache' }), now = r.ok && idOf(await r.text()); // this also replaces the browser's saved copy
      if (now && now !== mine && sessionStorage.getItem(TRIED) !== now && free(back)) { sessionStorage.setItem(TRIED, now); location.reload(); } } catch {} // once per build, so it can never go round in circles
    asking = false; };
  ask(false); document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(true); });
}
