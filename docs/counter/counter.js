'use strict';
/* Counts visits with GoatCounter: https://ascending.goatcounter.com
   Every page loads this one file. tools/add_counter.py puts the tag in. For each page it sends:
     /name              people: the same person coming back within 8 hours counts once
     name: opened       every opening, reloads included
     name: started      every time play begins from the title screen
   No cookies. counter/me.html stops the counting on one device. */
(() => {
  const { page, title } = document.currentScript.dataset;
  window.goatcounter = { endpoint: 'https://ascending.goatcounter.com/count', no_onload: true, no_events: true };

  const each = what => goatcounter.count({ path: `${page}: ${what}`, title: `${title}: ${what}`, event: true, no_session: true });

  /* Office Wars names its phase on <body>, the other two games name their mode on the interface. */
  const playing = () => {
    const now = document.body.dataset.phase || document.querySelector('[data-mode]')?.dataset.mode;
    return !!now && now !== 'title' && now !== 'menu';
  };

  const begin = () => {
    goatcounter.count({ path: '/' + page, title });
    each('opened');
    let was = false;
    setInterval(() => { const now = playing(); if (now && !was) each('started'); was = now; }, 1000);
  };

  const s = document.createElement('script');
  s.src = new URL('count.js', document.currentScript.src);
  s.onload = () => {
    if (document.visibilityState === 'visible') return begin();
    /* opened in a background tab: wait until someone looks at it */
    const seen = () => { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', seen); begin(); };
    document.addEventListener('visibilitychange', seen);
  };
  document.head.append(s);
})();
