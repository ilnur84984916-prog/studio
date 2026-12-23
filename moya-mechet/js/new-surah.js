'use strict';
const NewSurah = (() => {
  // Та же эмаль, чеканка и гравировка, что у фонарей в зале минарета.
  function illustration(id) {
    // Новая сура: все ярусы фонарика ещё тёмные — видно, сколько аятов впереди.
    const lamp = LessonArt.lamp(id, (Content.surahs.find(s => s.n === id)?.ayahs || []).map(() => 0))
      .replace('<svg ', '<svg x="98" y="81" width="156" height="188" ')
      .replaceAll('glass-fill-', 'arrival-fill-');
    return `<svg class="arrival-art" viewBox="0 0 360 346" aria-hidden="true">
      <defs>
        <linearGradient id="arrival-sky" x2="0" y2="1"><stop stop-color="#17394a"/><stop offset=".58" stop-color="#376867"/><stop offset="1" stop-color="#889884"/></linearGradient>
        <clipPath id="arrival-arch"><path d="M37 307V142q0-61 66-84 47-17 73-43 26 26 73 43 66 23 66 84v165Z"/></clipPath>
      </defs>
      <g clip-path="url(#arrival-arch)">
        <path fill="url(#arrival-sky)" d="M32 10h290v300H32z"/>
        <ellipse cx="176" cy="158" rx="120" ry="118" fill="url(#halo)"/>
        <g fill="#e1c892"><circle cx="71" cy="156" r="1.5"/><circle cx="117" cy="87" r="2"/><circle cx="261" cy="113" r="1.5"/><circle cx="281" cy="148" r="1"/></g>
        <use href="#spark" transform="translate(78 119) scale(1.05)" color="#f4d38b"/>
        <use href="#spark" transform="translate(234 79) scale(.8)" color="#e5cba1"/>
        <path d="M20 249q54-50 126-20t123-14l60-31v134H20" fill="#709389"/>
        <path d="M20 268q59-43 126-19t110-4l72-25v99H20" fill="#4a7872"/>
        <path d="M16 292q79-47 151-20t155-20v68H16" fill="#305957"/>
        <use href="#sprig" transform="translate(51 322) rotate(-23) scale(.57)" style="--botanical:#254e50"/>
        <use href="#sprig" transform="translate(299 324) scale(-.56 .56)" style="--botanical:#254e50"/>
        <path d="M176 14v70" stroke="#d7be83" stroke-width="2" stroke-dasharray="4 3"/>
        <path d="m176 52 4 5-4 5-4-5z" fill="#e6c38a"/>
        <g class="arrival-lamp">${lamp}
          <g transform="translate(176 83.3) scale(2.23)" fill="none" stroke="#ffe0a2" stroke-linecap="round">
            <path d="M-23 18q13-3 21-10m4 0q8 7 21 10m-37 0q7-3 10-7m8 0q3 4 10 7" opacity=".66" stroke-width=".7"/>
            <path d="M-25 25l2 28m48-28-2 28m-40 14 9 2m25-2-9 2" stroke-width=".85" opacity=".73"/>
          </g>
        </g>
      </g>
      <path d="M37 307V142q0-61 66-84 47-17 73-43 26 26 73 43 66 23 66 84v165Z" fill="none" stroke="#cead73" stroke-width="3"/>
      <path d="M30 308V142q0-67 70-91 46-16 76-45 30 29 76 45 70 24 70 91v166" fill="none" stroke="#819384"/>
      <path d="M28 310h296l6 7H22z" fill="#c6a575"/><path d="M21 319h310v4H21z" fill="#617a70"/>
      <g transform="translate(279 263)"><g class="arrival-nur">
        <use href="#nurArt" transform="rotate(10) scale(.87)"/>
        <use href="#spark" transform="translate(39 -35)" color="#ffe49e"/>
        <use href="#spark" transform="translate(47 -21) scale(.6)" color="#f6ca7b"/>
      </g></g>
    </svg>`;
  }

  let dismiss;
  function show(id, signal) {
    const surah = Content.surahs.find(s => s.n === id);
    if (!surah || signal?.aborted) return Promise.resolve(false);
    dismiss?.();

    const dialog = document.createElement('dialog');
    dialog.className = 'surah-arrival';
    dialog.setAttribute('aria-label', 'Новая сура · ' + surah.name_ru);
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'arrival-skip';
    skip.setAttribute('aria-label', 'Продолжить урок');
    skip.innerHTML = `<span class="arrival-panel">${illustration(id)}
      <span class="arrival-caption">
        <svg class="arrival-flower" viewBox="-70 -20 140 40" aria-hidden="true"><path d="M-68 0h44m48 0h44" stroke="currentColor"/><use href="#flower"/></svg>
        <span class="arrival-label">Новая сура</span><strong class="arrival-name"></strong>
        <span class="arrival-next">Продолжить <span aria-hidden="true">›</span></span>
      </span></span>`;
    skip.querySelector('.arrival-name').textContent = surah.name_ru;
    dialog.append(skip);
    document.body.append(dialog);

    return new Promise(resolve => {
      function finish(shown) {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        dialog.close();
        dialog.remove();
        dismiss = undefined;
        resolve(shown);
      }
      const abort = () => finish(false);
      dismiss = abort;
      const timer = setTimeout(() => finish(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 700 : 3600);
      signal?.addEventListener('abort', abort, {once:true});
      skip.onclick = () => finish(true);
      dialog.oncancel = event => { event.preventDefault(); finish(true); };
      dialog.showModal();
    });
  }
  return {show};
})();
