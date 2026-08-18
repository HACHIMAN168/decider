(function () {
  'use strict';

  var COLORS = [
    '#0a84ff', '#ff9f0a', '#30d158', '#ff375f', '#bf5af2',
    '#5e5ce6', '#64d2ff', '#ffd60a', '#ff453a', '#32d74b',
    '#0bd0d0', '#ff2d55'
  ];
  var DURATION = 3400;
  var MAX_SIZE = 300;
  var MIN_SIZE = 200;

  var rotation = 0;
  var spinning = false;

  function computeSlices(options) {
    var weights = options.map(function (o) {
      return window.DeciderRandom.normalizeWeight(o.weight);
    });
    var total = 0;
    for (var i = 0; i < weights.length; i++) total += weights[i];
    var slices = [];
    var angle = 0;
    for (var j = 0; j < options.length; j++) {
      var size = weights[j] / total * Math.PI * 2;
      slices.push({ start: angle, size: size });
      angle += size;
    }
    return slices;
  }

  function fitText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxWidth) {
      text = text.slice(0, -1);
    }
    return text + '…';
  }

  function draw(canvas, options, rot) {
    var size = Math.max(MIN_SIZE, Math.min(MAX_SIZE, canvas.parentNode.clientWidth));
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';

    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    var cx = size / 2;
    var cy = size / 2;
    var r = size / 2 - 4;
    var slices = computeSlices(options);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    for (var i = 0; i < slices.length; i++) {
      var start = -Math.PI / 2 + slices[i].start;
      var frac = slices[i].size / (Math.PI * 2);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, start, start + slices[i].size);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();

      var fontPx = Math.max(9, Math.min(15, Math.floor(frac * r * 1.3)));
      ctx.save();
      ctx.rotate(start + slices[i].size / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -slices[i].size / 2, slices[i].size / 2);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#fff';
      ctx.font = '600 ' + fontPx + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(fitText(ctx, options[i].text, r * 0.72), r * 0.18, 0);
      ctx.restore();
    }

    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.strokeStyle = '#d1d1d6';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function spin(canvas, options, onDone) {
    if (spinning || options.length === 0) return;
    var picked = window.DeciderRandom.weightedPick(options);
    if (!picked) return;

    var slices = computeSlices(options);
    var idx = options.indexOf(picked);
    var center = -Math.PI / 2 + slices[idx].start + slices[idx].size / 2;
    var from = rotation;
    var extra = (4 + Math.random() * 2) * Math.PI * 2;
    var target0 = -Math.PI / 2 - center;
    var k = Math.max(0, Math.ceil((from + extra - target0) / (Math.PI * 2)));
    var target = target0 + k * Math.PI * 2;

    spinning = true;
    var startTime = null;

    function frame(ts) {
      if (startTime === null) startTime = ts;
      var t = Math.min(1, (ts - startTime) / DURATION);
      var ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      rotation = from + (target - from) * ease;
      draw(canvas, options, rotation);
      if (t < 1) {
        window.requestAnimationFrame(frame);
      } else {
        rotation = target;
        spinning = false;
        draw(canvas, options, rotation);
        onDone(picked);
      }
    }
    window.requestAnimationFrame(frame);
  }

  window.DeciderWheel = {
    render: function (canvas, options) {
      draw(canvas, options, rotation);
    },
    spin: spin,
    isSpinning: function () {
      return spinning;
    }
  };
})();