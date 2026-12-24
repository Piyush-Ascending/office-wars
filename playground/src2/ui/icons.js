/* Own line icons on a 24 grid. The gesture icons share one small head with the cast's two tall eyes. */
const svg = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${(w * .8).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const head = (x, y, r = 5.4, eyes = true) => `<circle cx="${x}" cy="${y}" r="${r}"/>` + (eyes ? `<path d="M${x - 1.7} ${y - .9}v1.6M${x + 1.9} ${y - .9}v1.6"/>` : '');
export const I = {
  swipe: svg('<path d="M3 12h18M7 7.500L2.500 12 7 16.500M17 7.500l4.500 4.500-4.500 4.500"/>', 2.4),
  menu: svg('<path d="M4 6.5h16M4 12h11M4 17.5h16"/>', 2.6), close: svg('<path d="M6 6l12 12M18 6L6 18"/>', 2.6), left: svg('<path d="M15 4l-8 8 8 8"/>', 3), right: svg('<path d="M9 4l8 8-8 8"/>', 3),
  jump: svg('<path d="M5 13l7-8 7 8M12 5.5V15M6 20h12"/>', 2.6), run: svg('<circle cx="15.2" cy="4.4" r="2.1" fill="currentColor" stroke="none"/><path d="M13.6 8.4L9.4 9.6 7.6 13M13.6 8.4l-2.4 5.4 4 2.6-.8 5M11.4 14.6L9.4 18l-4.6.4M14.4 9.6l2 2.8 3.2.2"/>', 2.3),
  smile: svg(head(12, 12, 8.6, false) + '<path d="M9.2 9v2.4M14.8 9v2.4M8.2 14.6c2 2.6 5.6 2.6 7.6 0"/>', 2.2),
  talk: svg('<path d="M4 5h16v11h-8.5L7 20v-4H4z"/><path d="M8 9.4h8M8 12.4h5"/>', 2.2), seat: svg('<path d="M7 4v8h10V4M5 12h14v4H5zM12 16v3M7.5 21l4.5-2 4.5 2"/>', 2.2), stand: svg('<circle cx="12" cy="4.6" r="2.4"/><path d="M12 9v6M8 10.5l4-1.5 4 1.5M9 21l3-6 3 6"/>', 2.2),
  drive: svg('<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="2.2"/><path d="M3.8 10.4l6-.2M20.2 10.4l-6-.2M12 14.2v6.2"/>', 2.2), ride: svg('<circle cx="5.6" cy="16.4" r="3.6"/><circle cx="18.4" cy="16.4" r="3.6"/><path d="M5.6 16.4l4-6h5.6l3.2 6M9.6 10.4L7.8 8M15.2 10.4L14 6h3"/>', 2.1),
  look: svg('<path d="M5 4v6M5 14v6M12 4v2M12 10v10M19 4v9M19 17v3"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="8" r="2"/><circle cx="19" cy="15" r="2"/>', 2.1), pin: svg('<path d="M12 21c4.6-5 6.8-8.400 6.800-11.400A6.800 6.800 0 005.200 9.600C5.200 12.600 7.400 16 12 21z"/><circle cx="12" cy="9.600" r="2.300"/>', 2.1),
  badge: svg('<path d="M5 7h14v14H5zM10 7V3h4v4"/><circle cx="12" cy="12.400" r="2.200"/><path d="M8.600 18c1-2.200 5.800-2.200 6.800 0"/>', 2.1), help: svg('<path d="M8.400 8.600a3.700 3.700 0 117 1.800c-.8 1.500-3.400 1.900-3.400 4.400"/><path d="M12 19.300v.2"/>', 2.8), copy: svg('<path d="M8 8h12v12H8zM16 8V4H4v12h4"/>', 2.1), arrow: svg('<path d="M4 12h15M13 6l6 6-6 6"/>', 3), sound: svg('<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9c1.600 1.800 1.600 4.200 0 6M18.300 6.500c3 3.300 3 7.700 0 11"/>', 2.1),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.700 5.700l1.400 1.400M16.900 16.900l1.400 1.400M18.300 5.700l-1.400 1.400M7.100 16.900l-1.400 1.400"/>', 2.1),
};
export const E = {
  wave: svg(head(9, 13) + '<path d="M17 20v-6.500M15 9.500l2 4 2-4M20.500 4.500c1 .8 1.500 1.800 1.500 3"/>'),
  laugh: svg('<circle cx="12" cy="12" r="8"/><path d="M7.600 10.600l1.700-1.600 1.700 1.600M13 10.600l1.700-1.600 1.700 1.600M8 14h8c-.6 3-7.400 3-8 0z"/>'),
  nod: svg(head(9.500, 12, 6) + '<path d="M20 6v12M17.600 15.600L20 18l2.400-2.400"/>'),
  shrug: svg(head(12, 8, 4.800) + '<path d="M2.500 13.500l3 5.500h4M21.500 13.500l-3 5.500h-4M1.500 11l3 1M22.500 11l-3 1"/>'),
  facepalm: svg(head(12, 10.500, 7, false) + '<path d="M7 10h9M7 12.600h8.500M8 7.500h7M16 10.500l1.500 5.500-2 5"/>'),
  cheer: svg(head(12, 13, 5) + '<path d="M5 19l-1-8 2-5M19 19l1-8-2-5M12 2v3M8.500 3.200l.8 1.800M15.500 3.200l-.8 1.800"/>'),
  namaste: svg(head(12, 7, 4.600) + '<path d="M12 13v8.500M12 13c-2 2-2.800 4.500-2.600 7L4 21.500M12 13c2 2 2.800 4.500 2.600 7l5.400 1.500"/>'),
  point: svg(head(7.500, 9, 5) + '<path d="M7 18h13M16.500 14.500L20 18l-3.500 3.500"/>'),
  think: svg(head(10, 11, 6) + '<path d="M9 21l1-4 4 .500M18.500 8.500v.1M21 5v.1" /><path d="M18.500 8.500h.1M21 4.500h.1" stroke-width="3"/>'),
  dance: svg('<g transform="rotate(14 11 7)">' + head(11, 7, 4.400) + '</g><path d="M10 12l-1.500 5-4 2M8.500 17l4.500 1.500V22M10 13l5.500 1.500 2-3.500M20 3v6M20 3l2.500 1"/><circle cx="18.700" cy="9" r="1.200" fill="currentColor"/>'),
  clap: svg('<path d="M4 13l5-5.500 3.500 9L9 20.500c-2 1.500-5 0-5.500-2.500zM20 13l-5-5.500-1.800 4.500M20 13l.5 5c-.5 2.500-3.500 4-5.500 2.500l-2-2.500M12 1.500V4M7.500 2.500l1 2M16.500 2.500l-1 2"/>'),
};
/* faces for the second ring: brows, eyes, mouth */
const face = (brow, mouth, eyes = '<path d="M8.9 9.800v1.900M15.100 9.800v1.900"/>', more = '') => svg('<circle cx="12" cy="12" r="8.800"/>' + eyes + `<path d="${brow}M${mouth}"/>` + more), wink = '<path d="M7.500 11l1.500-1.300 1.500 1.300M13.500 11l1.500-1.300 1.500 1.300"/>';
Object.assign(E, {
  'face:smile': face('', '8.300 14.700c2 2.300 5.400 2.300 7.400 0'), 'face:laugh': face('', '7.800 13.800h8.400c-.6 3.600-7.800 3.600-8.400 0z', wink), 'face:excited': face('M7.200 7.600l2.600-.9M16.800 7.600l-2.600-.9', '8.300 14h7.400c-.6 3-6.800 3-7.400 0z'),
  'face:blush': face('', '9.600 15.300c1.400 1.200 3.400 1.200 4.800 0', '<path d="M7.600 10.300c.6.900 2 .9 2.600 0M13.800 10.300c.6.900 2 .9 2.600 0"/>', '<path d="M5.900 13.600l.9-1M7.700 13.600l.9-1M15.400 13.600l.9-1M17.200 13.600l.9-1"/>'), 'face:shock': face('M7.200 7.300l2.600-.6M16.800 7.300l-2.600-.6', '12 14a1.700 2 0 100 4 1.700 2 0 000-4z'),
  'face:worried': face('M7 8.300l2.800-1.300M17 8.300l-2.800-1.300', '8.800 16c1-1 2-.2 3.200-.7s2.200-1 3.200.2'), 'face:sad': face('M7 8.300l2.800-1.300M17 8.300l-2.800-1.300', '8.600 16.700c1.700-2 5.100-2 6.800 0'), 'face:angry': face('M7.200 7.300l3 1.500M16.800 7.300l-3 1.500', '8.800 16.300c1.700-1.400 4.700-1.400 6.400 0'),
  'face:smug': face('M13.900 7.400l2.900-.5', '9 15.400c2.200.6 4.600.2 6.400-1.600', '<path d="M7.600 10.500h2.600M13.800 10.500h2.600"/>'), 'face:thinking': face('M7.200 7.900h2.800M14 7.100l2.800-.5', '9.300 15.800h4.200'),
});
