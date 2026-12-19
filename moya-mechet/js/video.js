'use strict';
// Видео-награды (пилот, решение Ильнура 18.12): короткие ролики без звука на больших событиях.
// Ролика нет (ещё не сделан или нет сети) — просто пропускается. Нажатие — пропустить.
// «Меньше движения» в системе — ролик не показывается.
const VideoReward = (() => {
  const files = {surah:'видео/сура_сдана.mp4', gift:'видео/подарок.mp4', intro:'видео/знакомство.mp4'};
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function play(name, signal) {
    const src = files[name];
    if (!src || reduced()) return Promise.resolve(false);
    return new Promise(resolve => {
      const box = document.createElement('div'), video = document.createElement('video');
      box.className = 'reward-video'; box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'Награда');
      Object.assign(video, {muted:true, playsInline:true, preload:'auto'});
      video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
      let done = false, shown = false;
      const finish = ok => {
        if (done) return; done = true;
        clearTimeout(wait); clearTimeout(cap); signal?.removeEventListener('abort', abort);
        video.pause(); box.classList.add('out');
        setTimeout(() => box.remove(), shown ? 250 : 0);
        resolve(ok);
      };
      const abort = () => finish(false);
      const wait = setTimeout(() => finish(false), 4000);          // не загрузился за 4 с — без ролика
      const cap = setTimeout(() => finish(true), 15000);           // не дольше 15 с
      video.addEventListener('canplay', () => {
        if (done || shown) return; shown = true; clearTimeout(wait);
        document.body.append(box); video.play().catch(() => finish(false));
      }, {once:true});
      video.addEventListener('ended', () => finish(true));
      video.addEventListener('error', () => finish(false));
      box.addEventListener('click', () => finish(true));
      signal?.addEventListener('abort', abort, {once:true});
      box.append(video); video.src = src; video.load();
    });
  }
  return {play, files};
})();
