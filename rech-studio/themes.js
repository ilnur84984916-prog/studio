function daylightTheme(id, name, icon, colors) {
  return {
    id, name, header: 'landscape', icon, images: { cover: './road-' + id + '.png' },
    manifest: './manifest-' + id + '.json',
    colors
  };
}
const THEMES = [
  {
    id: 'dawn', name: 'Рассвет в дороге', header: 'landscape', icon: 'sun',
    images: { cover: './road-dawn.webp' }, manifest: './manifest.json',
    colors: {
      '--bg': '#191923', '--panel': '#22212d', '--line': '#393643', '--ink': '#fff4ea',
      '--dim': '#b8b2bf', '--amber': '#efbdab', '--mint': '#dfbac1',
      '--orb-light': '#fff3d4', '--orb-mid': '#eead9e', '--orb-dark': '#796783',
      '--halo': 'rgba(245,165,155,.22)', '--display': 'var(--serif)'
    }
  },
  daylightTheme('summer', 'Лето', 'sunflower', {
    '--bg': '#fff8e9', '--panel': '#fffcf4', '--line': '#deceb2',
    '--ink': '#302815', '--dim': '#716044', '--amber': '#895800',
    '--mint': '#715623', '--orb-light': '#fffcea', '--orb-mid': '#ffda7c',
    '--orb-dark': '#b47521', '--halo': 'rgba(242,182,57,.23)', '--display': 'var(--sans)'
  }),
  daylightTheme('mountains', 'Горы', 'mountains', {
    '--bg': '#0e292f', '--panel': '#16353a', '--line': '#335157',
    '--ink': '#e2f2ef', '--dim': '#a9c5c6', '--amber': '#81dcd6',
    '--mint': '#9ed8d2', '--orb-light': '#e2fff7', '--orb-mid': '#81cfcb',
    '--orb-dark': '#1a505a', '--halo': 'rgba(103,201,200,.22)', '--display': 'var(--sans)'
  }),
  daylightTheme('garden', 'Цветущий сад', 'flower', {
    '--bg': '#faf8ed', '--panel': '#fffdf4', '--line': '#d9d8c6',
    '--ink': '#293b31', '--dim': '#626b59', '--amber': '#9c503e',
    '--mint': '#6e604a', '--orb-light': '#fff9df', '--orb-mid': '#f2c3ad',
    '--orb-dark': '#9f9e77', '--halo': 'rgba(219,153,131,.2)', '--display': 'var(--serif)'
  }),
  {
    id: 'night', name: 'Ночная студия', header: 'wave', icon: 'moon',
    images: { cover: null }, manifest: './manifest-night.json',
    colors: {
      '--bg': '#071224', '--panel': '#101f34', '--line': '#2d405b', '--ink': '#e5efff',
      '--dim': '#a7bad1', '--amber': '#a6d3ff', '--mint': '#bcdcf6',
      '--orb-light': '#edf7ff', '--orb-mid': '#9bbfdf', '--orb-dark': '#203956',
      '--halo': 'rgba(110,170,235,.22)', '--display': 'var(--serif)'
    }
  }
];
const DAY_THEMES = ['summer','mountains','garden'];
const DAY_MS = 86400000;

// NOAA fractional-year approximation. All dates and minutes use Kazan civil time (UTC+3).
function kazanSun(date) {
  const localMs = date.getTime() + 3 * 3600000;
  const day = Math.floor(localMs / DAY_MS);
  const year = new Date(localMs).getUTCFullYear();
  const yearStart = Date.UTC(year, 0, 1);
  const yearDays = (Date.UTC(year + 1, 0, 1) - yearStart) / DAY_MS;
  const angle = 2 * Math.PI * (day - yearStart / DAY_MS) / yearDays;
  const c = n => Math.cos(n * angle), s = n => Math.sin(n * angle);
  const equation = 229.18 * (.000075 + .001868*c(1) - .032077*s(1) - .014615*c(2) - .040849*s(2));
  const declination = .006918 - .399912*c(1) + .070257*s(1) - .006758*c(2)
    + .000907*s(2) - .002697*c(3) + .00148*s(3);
  const rad = Math.PI / 180, lat = 55.79 * rad;
  const hourAngle = Math.acos((Math.cos(90.833 * rad) - Math.sin(lat) * Math.sin(declination))
    / (Math.cos(lat) * Math.cos(declination))) / rad;
  const noon = 720 - 4 * 49.12 - equation + 180;
  return {day, minutes: (localMs - day * DAY_MS) / 60000,
    sunrise: Math.round(noon - 4 * hourAngle), sunset: Math.round(noon + 4 * hourAngle)};
}
function selectedTheme(choice, dayChoice, sun, reading) {
  const night = sun.minutes < sun.sunrise || sun.minutes >= sun.sunset;
  if (choice === 'auto') {
    if (night) return 'night';
    if (sun.minutes < sun.sunrise + 120) return 'dawn';
    if (dayChoice === 'rotate') return DAY_THEMES[((sun.day % 3) + 3) % 3];
    return DAY_THEMES.includes(dayChoice) ? dayChoice : 'summer';
  }
  if (reading && night && (choice === 'summer' || choice === 'garden')) return 'night';
  return choice;
}
function applyTheme() {
  const sun = kazanSun(typeof window.__now === 'function' ? window.__now() : new Date());
  const id = selectedTheme(setup.theme, setup.dayTheme, sun, !$('reader').hidden);
  const theme = THEMES.find(t => t.id === id) || THEMES[0];
  const root = document.documentElement;
  if (root.dataset.theme === theme.id) return;
  root.dataset.theme = theme.id;
  root.dataset.header = theme.header;
  Object.entries(theme.colors).forEach(([key, value]) => root.style.setProperty(key, value));
  root.style.setProperty('--cover', theme.images.cover ? 'url("' + theme.images.cover + '")' : 'none');
  document.querySelector('meta[name="theme-color"]').content = theme.colors['--bg'];
  document.querySelector('link[rel="manifest"]').setAttribute('href', theme.manifest);
  $('themeName').textContent = theme.name;
  $('themeIcon').setAttribute('href', '#i-' + theme.icon);
  drawWave();
}

// The envelope stays in place. Only the amplitude and the fine filaments drift.
let waveFrame = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)');
function drawWave() {
  cancelAnimationFrame(waveFrame);
  if ($('home').hidden || document.hidden || document.documentElement.dataset.header !== 'wave') return;
  const canvas = $('wave'), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  let last = -Infinity;
  function paint(now) {
    if (now - last >= 40) {
      last = now;
      ctx.clearRect(0, 0, w, h);
      const time = still.matches ? 0 : now * 0.00052;
      const amplitude = .95 + .05 * Math.sin(time);
      const horizon = h * .69;
      const water = ctx.createLinearGradient(0, horizon, 0, h);
      water.addColorStop(0, '#142b47');
      water.addColorStop(.14, '#10223b');
      water.addColorStop(1, '#0f1c30');
      ctx.fillStyle = water;
      ctx.fillRect(0, horizon, w, h - horizon);
      for (let strand = 0; strand < 34; strand++) {
        const f = strand / 33;
        ctx.beginPath();
        for (let x = 0; x <= w + 1; x += 2) {
          const t = x / w;
          const envelope = Math.sin(Math.PI * Math.min(1,t)) ** 1.8;
          const phase = (t - .37) * 15 + .27 * Math.sin(time * .65) + f * 2.45;
          const wave = Math.cos(phase) * (.64 + .36 * Math.cos((t - .4) * 7) ** 2);
          const y = h * (.50 - envelope * (wave * (.34 - f * .17) - .045 * f) * amplitude);
          if (!x) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = strand === 0 ? '#e0f3ff' : 'rgba(152,204,255,' + (.13 + .33 * (1-f)) + ')';
        ctx.lineWidth = strand === 0 ? 2 : .8;
        ctx.shadowBlur = strand < 3 ? 10 : 0;
        ctx.shadowColor = '#90caff';
        ctx.stroke();
      }
      // Broken, tapering reflections beneath the crest.
      ctx.shadowBlur = 0;
      for (let i = 0; i < 29; i++) {
        const f = i / 29, drift = Math.sin(i * 23 + time) * (.02 + f * .035);
        const x = w * (.49 + drift), y = h * (.70 + f * .26);
        const width = w * (.075 + .24 * f) * (.68 + .32 * Math.cos(i * 8 + time));
        const light = ctx.createLinearGradient(x-width, y, x+width, y);
        light.addColorStop(0, 'transparent');
        light.addColorStop(.5, 'rgba(177,215,255,' + (.14 + .75 * (1-f)) + ')');
        light.addColorStop(1, 'transparent');
        ctx.fillStyle = light;
        ctx.fillRect(x-width, y, width*2, 1);
      }
    }
    if (!still.matches) waveFrame = requestAnimationFrame(paint);
  }
  paint(performance.now());
}
still.addEventListener('change', drawWave);
