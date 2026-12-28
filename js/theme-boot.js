// Classic script run before first paint, to avoid a light flash when the dark theme is chosen.
try {
  const { theme } = JSON.parse(localStorage.getItem('clockjs.settings')) ?? {};
  if (theme) document.documentElement.dataset.theme = theme;
} catch {
  /* defaults apply */
}
