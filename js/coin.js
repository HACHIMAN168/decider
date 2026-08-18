(function () {
  'use strict';

  var DURATION = 1500;

  var rotation = 0;
  var flipping = false;

  function flip(coinEl, side, onDone) {
    if (flipping) return;
    flipping = true;

    var final = side === 0 ? 0 : 180;
    var turns = 5 + Math.floor(Math.random() * 3);
    var k = Math.max(turns, Math.floor(rotation / 360) + turns + 1);
    var target = final + 360 * k;

    coinEl.style.transition = 'none';
    coinEl.style.transform = 'rotateY(' + (rotation % 360) + 'deg)';
    void coinEl.offsetWidth;
    coinEl.style.transition = 'transform ' + DURATION + 'ms cubic-bezier(0.22, 0.61, 0.36, 1)';
    coinEl.style.transform = 'rotateY(' + target + 'deg)';
    rotation = target;

    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      flipping = false;
      coinEl.style.transition = 'none';
      coinEl.style.transform = 'rotateY(' + (rotation % 360) + 'deg)';
      onDone();
    }

    coinEl.addEventListener('transitionend', function handler(e) {
      if (e.propertyName !== 'transform') return;
      coinEl.removeEventListener('transitionend', handler);
      finish();
    });
    window.setTimeout(finish, DURATION + 150);
  }

  window.DeciderCoin = {
    flip: flip,
    isFlipping: function () {
      return flipping;
    }
  };
})();