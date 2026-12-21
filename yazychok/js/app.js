'use strict';
// Экраны: двор, занятие, награда; уголок родителя поверх.
const App = (() => {
  function show(name) {
    for (const s of ['yard', 'lesson', 'reward']) $(s).hidden = s !== name;
    document.body.dataset.screen = name;
  }
  function init() {
    Yard.init();
    Parent.initLock($('lock'));
    $('parent-close').addEventListener('click', Parent.close);
    $('home').addEventListener('click', () => { Lesson.stop(); show('yard'); Yard.render(); });
    $('reward-ok').addEventListener('click', () => { Voice.stop(); show('yard'); Yard.render(); });
    show('yard');
  }
  return {show, init};
})();
document.addEventListener('DOMContentLoaded', App.init);
