// Runs before hydration so the page never paints one theme and then
// flashes to another once React and localStorage catch up.
//
// Inlined by `pages/_document.tsx`. The Content-Security-Policy allows it by
// its SHA-256 hash (see `src/lib/csp.ts`), so any change to this string
// automatically changes the hash on the next build — never inline a copy
// elsewhere or edit it in the rendered HTML.
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    var stored = localStorage.getItem("theme");
    var theme =
      stored === "light" || stored === "dark"
        ? stored
        : window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {}
})();
`;
