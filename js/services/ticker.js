// Web Worker: browsers throttle its timers far less than those of a hidden page.
setInterval(() => postMessage(null), 250);
