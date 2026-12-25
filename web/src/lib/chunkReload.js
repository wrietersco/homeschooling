// A tab left open across a deploy asks for page files that no longer exist, so
// clicking a link does nothing. When a lazy page fails to load, do a full load
// of where the user was going; the fresh index.html points at the new files.
const CHUNK_ERROR =
  /dynamically imported module|importing a module script failed|unable to preload css|not a valid javascript mime type/i;

// A page that still fails this soon after a reload is not a stale-deploy problem.
export const RELOAD_GUARD_MS = 30_000;

export function installChunkReload(router, win = window) {
  router.onError((error, to) => {
    if (!CHUNK_ERROR.test(String(error?.message || error))) return;
    const url = router.resolve(to.fullPath).href;
    const key = `chunk-reload:${url}`;
    try {
      const last = Number(win.sessionStorage.getItem(key));
      if (last && Date.now() - last < RELOAD_GUARD_MS) return;
      win.sessionStorage.setItem(key, String(Date.now()));
    } catch {
      return; // without storage there is no loop guard
    }
    win.location.assign(url);
  });
}
