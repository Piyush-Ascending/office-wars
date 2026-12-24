/* Own line icons on a 24 grid. The gesture icons share one small head with the cast's two tall eyes. */
const svg = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const head = (x, y, r = 5.4, eyes = true) => `<circle cx="${x}" cy="${y}" r="${r}"/>` + (eyes ? `<path d="M${x - 1.7} ${y - .9}v1.6M${x + 1.9} ${y - .9}v1.6"/>` : '');
export const I = {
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
  smile: svg('<circle cx="12" cy="12" r="8.600"/><path d="M9 9v2M15 9v2M8.500 14.500c1.800 2 5.200 2 7 0"/>'),
  excited: svg('<circle cx="12" cy="12" r="8.600"/><path d="M9 8v3M15 8v3M8 13.500h8c-.4 4.400-7.600 4.400-8 0zM12 1v1M4.500 2.500l1 1.400M19.500 2.500l-1 1.400"/>'),
  blush: svg('<circle cx="12" cy="12" r="8.600"/><path d="M7.500 10.600l1.600-1.500 1.600 1.500M13.300 10.600l1.600-1.500 1.600 1.500M10 15.200c1.200 1 2.800 1 4 0"/><path d="M6.800 13.400h.8M16.400 13.400h.8" stroke-width="3"/>'),
  cool: svg('<circle cx="12" cy="12" r="8.600"/><path d="M4 9h16M6.500 9c0 4 4.500 4 5 .300M12.500 9.300c.5 3.700 5 3.700 5-.300M9.500 16c2 .800 4 .400 5.500-1"/><path d="M8.500 10.300h1.500M14 10.300h1.500" stroke-width="3"/>'),
  smug: svg('<circle cx="12" cy="12" r="8.600"/><path d="M7.500 9.500h3M13.500 9.500h3M9.500 15.500c2 .600 4 0 5.500-1.700"/>'),
  thinking: svg('<circle cx="12" cy="12" r="8.600"/><path d="M7.500 7.600l3-1M14 7.400h2.500M9 10v1M15 10v1M10 16l4.500-1"/>'),
  shock: svg('<circle cx="12" cy="12" r="8.600"/><path d="M9 7.800v2.600M15 7.800v2.600"/><ellipse cx="12" cy="15.500" rx="1.700" ry="2.200"/>'),
  sad: svg('<circle cx="12" cy="12" r="8.600"/><path d="M9 9.500v1.500M15 9.500v1.500M7.300 8.300l2.500-1.300M16.700 8.300L14.200 7M9 16.300c1.600-1.800 4.400-1.800 6 0"/>'),
  sleepy: svg('<circle cx="12" cy="12" r="8.600"/><path d="M7.500 11h3M13.500 11h3M11 15.500h2M18 1.500h4l-4 4h4"/>'),
  angry: svg('<circle cx="12" cy="12" r="8.600"/><path d="M7.300 8l3 1.600M16.700 8l-3 1.600M9.300 11.600v.4M14.700 11.600v.4M8.500 16.500v-2h7v2zM12 14.500v2"/>'),
  furious: svg('<circle cx="12" cy="12" r="8.600"/><path d="M7.300 8.600l3 1.600M16.700 8.600l-3 1.600M8 16.800v-3h8v3zM10.700 13.800v3M13.300 13.800v3M2.500 8c-2-1 0-3-1.500-4.500M21.500 8c2-1 0-3 1.500-4.500"/>'),
};
