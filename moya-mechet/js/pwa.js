'use strict';
// Регистрация работы без интернета (sw.js). На file:// и в старых браузерах — тихо пропускается.
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
  window.addEventListener('load', () => {
    navigator.serviceWorker?.register('sw.js').catch(() => {});
  });
}
