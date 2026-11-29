/* UI icons, stars and bullets: all raster sprites (Kenney CC0 Game Icons, UI Pack, Shooting Gallery) */
(function (global) {
  'use strict';
  function icon(name, cls) { return `<img class="ic ${cls || ''}" src="assets/ui/ic_${name}.png" alt="" draggable="false">`; }
  function star(on, cls) { return `<img class="st ${on ? 'on' : 'off'} ${cls || ''}" src="assets/ui/${on ? 'star_img' : 'star_off_img'}.png" alt="" draggable="false">`; }
  function bullet(on) { return `<img class="bl ${on ? 'on' : 'off'}" src="assets/ui/${on ? 'bullet_img' : 'bullet_empty_img'}.png" alt="" draggable="false">`; }
  function hydrate(root) {
    (root || document).querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = icon(el.dataset.icon); });
    (root || document).querySelectorAll('[data-star]').forEach((el) => { el.outerHTML = star(true); });
  }
  global.RRIcons = { icon, star, bullet, hydrate };
})(window);
