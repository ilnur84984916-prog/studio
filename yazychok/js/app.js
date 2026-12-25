'use strict';
// Экраны: двор, занятие, награда; уголок родителя поверх.
const App = (() => {
  function show(name) {
    for (const s of ['yard', 'lesson', 'reward']) $(s).hidden = s !== name;
    document.body.dataset.screen = name;
  }
  function home() { Lesson.stop(); show('yard'); Yard.render(); }
  async function init() {
    // Свои записи и видео читаем из памяти браузера; если она не отвечает — двор всё равно открывается.
    await Promise.race([Media.init(), new Promise(r => setTimeout(r, 1500))]);
    Yard.init();
    Parent.initLock($('lock'));
    $('parent-close').addEventListener('click', Parent.close);
    $('home').addEventListener('click', home);
    $('reward-ok').addEventListener('click', home);
    show('yard');
  }
  return {show, init};
})();
document.addEventListener('DOMContentLoaded', App.init);
