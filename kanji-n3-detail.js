
  const player = document.querySelector('.stroke-player');
  const play = document.querySelector('#play-strokes');
  const status = document.querySelector('#stroke-status');
  const ink = [...player.querySelectorAll('.stroke-ink use')];
  let animations = [];

  if (typeof Element.prototype.animate === 'function') {
    player.hidden = false;
    play.addEventListener('click', async () => {
      play.disabled = true;
      status.textContent = '筆順を再生中';
      animations.forEach(animation => animation.cancel());
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let delay = 0;
      animations = ink.map((path, index) => {
        const duration = reducedMotion ? 1 : ([450, 780, 390, 430][index] ?? 430);
        const animation = path.animate(
          [{strokeDashoffset: 1, opacity: 1}, {strokeDashoffset: 0, opacity: 1}],
          {duration, delay, fill: 'forwards'}
        );
        delay += duration + (reducedMotion ? 0 : 160);
        return animation;
      });
      try {
        await Promise.all(animations.map(animation => animation.finished));
        status.textContent = `${ink.length}画の再生が終わりました。`;
      } finally {
        play.disabled = false;
      }
    });
  }
