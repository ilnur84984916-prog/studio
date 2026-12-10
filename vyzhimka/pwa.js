(() => {
  if (!["https:", "http:"].includes(location.protocol)) return;
  const root = new URL("./", document.currentScript.src);
  const manifest = document.createElement("link");
  manifest.rel = "manifest";
  manifest.href = new URL("manifest.webmanifest", root);
  document.head.append(manifest);
  if (window.isSecureContext && "serviceWorker" in navigator) {
    navigator.serviceWorker.register(new URL("sw.js", root)).catch(error => {
      console.warn("Офлайн-режим недоступен", error.message);
    });
  }
  if (!document.querySelector("#app") || !/iPhone/i.test(navigator.userAgent) ||
      navigator.standalone || matchMedia("(display-mode: standalone)").matches) return;
  try {
    if (localStorage.getItem("vyzhimka.iosInstallHint")) return;
    const hint = document.createElement("aside");
    hint.className = "install-tip";
    hint.innerHTML = '<span>Поделиться → На экран „Домой“</span><button aria-label="Закрыть подсказку">✕</button>';
    hint.querySelector("button").onclick = () => hint.remove();
    document.body.append(hint);
    localStorage.setItem("vyzhimka.iosInstallHint", "1");
  } catch {}
})();
