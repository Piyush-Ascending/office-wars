'use strict';
/* Office Wars HUD: the icon buttons, the slim top strip, speech bubbles and full screen. The CSS and the elements are in index.html. */
/* most shapes are Material Design Icons by Pictogrammers (Apache 2.0); jump and the two throws are drawn here */
const ICON = {
  punch: 'M19,16V6H22V16H19M12,4C8,4 7,4 7,4C7,4 2,4 2,8V14C2,15.77 3,16.76 4.07,17.31C4.4,15.43 6.03,14 8,14H11V16H8A2,2 0 0,0 6,18C6,19.11 6.9,20 8,20H13C17,20 17,16 17,16V6C17,6 16,4 12,4Z',
  dance: 'M17 17H15V23H13V17H10.88L9.34 18.93L11.71 21.29L10.29 22.71L7.93 20.34C7.58 20 7.38 19.53 7.35 19.04C7.32 18.55 7.47 18.06 7.78 17.68L8.32 17H7L9 13V10C8.38 10.47 7.88 11.07 7.53 11.76C7.18 12.46 7 13.22 7 14H5C5 12.14 5.74 10.36 7.05 9.05C8.36 7.74 10.14 7 12 7C13.33 7 14.6 6.47 15.54 5.54C16.47 4.6 17 3.33 17 2H19C19 3.32 18.62 4.62 17.91 5.73C17.2 6.85 16.2 7.74 15 8.31V13L17 17M14 4C14 4.4 13.88 4.78 13.66 5.11C13.44 5.44 13.13 5.7 12.77 5.85C12.4 6 12 6.04 11.61 5.96C11.22 5.88 10.87 5.69 10.59 5.41C10.31 5.13 10.12 4.78 10.04 4.39C9.96 4 10 3.6 10.15 3.24C10.3 2.87 10.56 2.56 10.89 2.34C11.22 2.12 11.6 2 12 2C12.53 2 13.04 2.21 13.41 2.59C13.79 2.96 14 3.47 14 4Z',
  dodge: 'M16.5,5.5A2,2 0 0,0 18.5,3.5A2,2 0 0,0 16.5,1.5A2,2 0 0,0 14.5,3.5A2,2 0 0,0 16.5,5.5M12.9,19.4L13.9,15L16,17V23H18V15.5L15.9,13.5L16.5,10.5C17.89,12.09 19.89,13 22,13V11C20.24,11.03 18.6,10.11 17.7,8.6L16.7,7C16.34,6.4 15.7,6 15,6C14.7,6 14.5,6.1 14.2,6.1L9,8.3V13H11V9.6L12.8,8.9L11.2,17L6.3,16L5.9,18L12.9,19.4M4,9A1,1 0 0,1 3,8A1,1 0 0,1 4,7H7V9H4M5,5A1,1 0 0,1 4,4A1,1 0 0,1 5,3H10V5H5M3,13A1,1 0 0,1 2,12A1,1 0 0,1 3,11H7V13H3Z',
  left: 'M3,9H13L11.31,5.8L11.28,5.58C11.28,5.29 11.4,5.03 11.6,4.84L12.37,4.1L16.57,9C16.84,9.26 17,9.61 17,10V16.5C17,17.27 16.3,18 15.5,18H11.14C10.53,18 10,17.65 9.8,17.15L7.6,12.21L7.47,11H3A1,1 0 0,1 2,10A1,1 0 0,1 3,9M19,18V10H22V18H19Z',
  right: 'M21,9A1,1 0 0,1 22,10A1,1 0 0,1 21,11H16.53L16.4,12.21L14.2,17.15C14,17.65 13.47,18 12.86,18H8.5C7.7,18 7,17.27 7,16.5V10C7,9.61 7.16,9.26 7.43,9L11.63,4.1L12.4,4.84C12.6,5.03 12.72,5.29 12.72,5.58L12.69,5.8L11,9H21M2,18V10H5V18H2Z',
  hand: 'M20 13C20.6 13 21.1 13.2 21.5 13.6C21.8 14 22 14.5 22 15L14 18L7 16V7H8.9L16.2 9.7C16.7 9.9 17 10.3 17 10.8C17 11.1 16.9 11.4 16.7 11.6S16.1 12 15.8 12H13L11.2 11.3L10.9 12.2L13 13H20M1 7H5V18H1V7Z',
  talk: 'M12,3C17.5,3 22,6.58 22,11C22,15.42 17.5,19 12,19C10.76,19 9.57,18.82 8.47,18.5C5.55,21 2,21 2,21C4.33,18.67 4.7,17.1 4.75,16.5C3.05,15.07 2,13.13 2,11C2,6.58 6.5,3 12,3Z',
  seat: 'M22 10V13H19V10H22M2 13H5V10H2V13M17 5C17 3.9 16.1 3 15 3H9C7.9 3 7 3.9 7 5V13H17V5M7 15H6V17H11V18L7 22H9.8L12 19.8L14.2 22H17L13 18V17H18V15H7Z',
  pc: 'M21,16H3V4H21M21,2H3C1.89,2 1,2.89 1,4V16A2,2 0 0,0 3,18H10V20H8V22H16V20H14V18H21A2,2 0 0,0 23,16V4C23,2.89 22.1,2 21,2Z',
  lock: 'M12,17A2,2 0 0,0 14,15C14,13.89 13.1,13 12,13A2,2 0 0,0 10,15A2,2 0 0,0 12,17M18,8A2,2 0 0,1 20,10V20A2,2 0 0,1 18,22H6A2,2 0 0,1 4,20V10C4,8.89 4.9,8 6,8H7V6A5,5 0 0,1 12,1A5,5 0 0,1 17,6V8H18M12,3A3,3 0 0,0 9,6V8H15V6A3,3 0 0,0 12,3Z',
  open: 'M18 1C15.24 1 13 3.24 13 6V8H4C2.9 8 2 8.89 2 10V20C2 21.11 2.9 22 4 22H16C17.11 22 18 21.11 18 20V10C18 8.9 17.11 8 16 8H15V6C15 4.34 16.34 3 18 3C19.66 3 21 4.34 21 6V8H23V6C23 3.24 20.76 1 18 1M10 13C11.1 13 12 13.89 12 15C12 16.11 11.11 17 10 17C8.9 17 8 16.11 8 15C8 13.9 8.9 13 10 13Z',
  cup: 'M2,21H20V19H2M20,8H18V5H20M20,3H4V13A4,4 0 0,0 8,17H14A4,4 0 0,0 18,13V10H20A2,2 0 0,0 22,8V5C22,3.89 21.1,3 20,3Z',
  water: 'M12,20A6,6 0 0,1 6,14C6,10 12,3.25 12,3.25C12,3.25 18,10 18,14A6,6 0 0,1 12,20Z',
  screw: 'M18,1.83C17.5,1.83 17,2 16.59,2.41C13.72,5.28 8,11 8,11L9.5,12.5L6,16H4L2,20L4,22L8,20V18L11.5,14.5L13,16C13,16 18.72,10.28 21.59,7.41C22.21,6.5 22.37,5.37 21.59,4.59L19.41,2.41C19,2 18.5,1.83 18,1.83M18,4L20,6L13,13L11,11L18,4Z',
  gift: 'M9.06,1.93C7.17,1.92 5.33,3.74 6.17,6H3A2,2 0 0,0 1,8V10A1,1 0 0,0 2,11H11V8H13V11H22A1,1 0 0,0 23,10V8A2,2 0 0,0 21,6H17.83C19,2.73 14.6,0.42 12.57,3.24L12,4L11.43,3.22C10.8,2.33 9.93,1.94 9.06,1.93M9,4C9.89,4 10.34,5.08 9.71,5.71C9.08,6.34 8,5.89 8,5A1,1 0 0,1 9,4M15,4C15.89,4 16.34,5.08 15.71,5.71C15.08,6.34 14,5.89 14,5A1,1 0 0,1 15,4M2,12V20A2,2 0 0,0 4,22H20A2,2 0 0,0 22,20V12H13V20H11V12H2Z',
  exit: 'M13.34,8.17C12.41,8.17 11.65,7.4 11.65,6.47A1.69,1.69 0 0,1 13.34,4.78C14.28,4.78 15.04,5.54 15.04,6.47C15.04,7.4 14.28,8.17 13.34,8.17M10.3,19.93L4.37,18.75L4.71,17.05L8.86,17.9L10.21,11.04L8.69,11.64V14.5H7V10.54L11.4,8.67L12.07,8.59C12.67,8.59 13.17,8.93 13.5,9.44L14.36,10.79C15.04,12 16.39,12.82 18,12.82V14.5C16.14,14.5 14.44,13.67 13.34,12.4L12.84,14.94L14.61,16.63V23H12.92V17.9L11.14,16.21L10.3,19.93M21,23H19V3H6V16.11L4,15.69V1H21V23M6,23H4V19.78L6,20.2V23Z',
  lift: 'M7,2L11,6H8V10H6V6H3L7,2M17,10L13,6H16V2H18V6H21L17,10M7,12H17A2,2 0 0,1 19,14V20A2,2 0 0,1 17,22H7A2,2 0 0,1 5,20V14A2,2 0 0,1 7,12M7,14V20H17V14H7Z',
  mic: 'M12,2A3,3 0 0,1 15,5V11A3,3 0 0,1 12,14A3,3 0 0,1 9,11V5A3,3 0 0,1 12,2M19,11C19,14.53 16.39,17.44 13,17.93V21H11V17.93C7.61,17.44 5,14.53 5,11H7A5,5 0 0,0 12,16A5,5 0 0,0 17,11H19Z',
  alarm: 'M6,6.9L3.87,4.78L5.28,3.37L7.4,5.5L6,6.9M13,1V4H11V1H13M20.13,4.78L18,6.9L16.6,5.5L18.72,3.37L20.13,4.78M4.5,10.5V12.5H1.5V10.5H4.5M19.5,10.5H22.5V12.5H19.5V10.5M6,20H18A2,2 0 0,1 20,22H4A2,2 0 0,1 6,20M12,5A6,6 0 0,1 18,11V19H6V11A6,6 0 0,1 12,5Z',
  fridge: 'M7,2H17A2,2 0 0,1 19,4V9H5V4A2,2 0 0,1 7,2M19,19A2,2 0 0,1 17,21V22H15V21H9V22H7V21A2,2 0 0,1 5,19V10H19V19M8,5V7H10V5H8M8,12V15H10V12H8Z',
  eat: 'M20,10C22,13 17,22 15,22C13,22 13,21 12,21C11,21 11,22 9,22C7,22 2,13 4,10C6,7 9,7 11,8V5C5.38,8.07 4.11,3.78 4.11,3.78C4.11,3.78 6.77,0.19 11,5V3H13V8C15,7 18,7 20,10Z',
  box: 'M5.26 11H18.74L18.07 20H5.93L5.26 11M9 4H14.97L19 7.38L20.59 5.79L22 7.21L19.21 10H4.79L2 7.21L3.41 5.8L5 7.38L9 4Z',
  chips: 'M12,3A9,9 0 0,0 3,12A9,9 0 0,0 12,21A9,9 0 0,0 21,12C21,11.5 20.96,11 20.87,10.5C20.6,10 20,10 20,10H18V9C18,8 17,8 17,8H15V7C15,6 14,6 14,6H13V4C13,3 12,3 12,3M9.5,6A1.5,1.5 0 0,1 11,7.5A1.5,1.5 0 0,1 9.5,9A1.5,1.5 0 0,1 8,7.5A1.5,1.5 0 0,1 9.5,6M6.5,10A1.5,1.5 0 0,1 8,11.5A1.5,1.5 0 0,1 6.5,13A1.5,1.5 0 0,1 5,11.5A1.5,1.5 0 0,1 6.5,10M11.5,11A1.5,1.5 0 0,1 13,12.5A1.5,1.5 0 0,1 11.5,14A1.5,1.5 0 0,1 10,12.5A1.5,1.5 0 0,1 11.5,11M16.5,13A1.5,1.5 0 0,1 18,14.5A1.5,1.5 0 0,1 16.5,16H16.5A1.5,1.5 0 0,1 15,14.5H15A1.5,1.5 0 0,1 16.5,13M11,16A1.5,1.5 0 0,1 12.5,17.5A1.5,1.5 0 0,1 11,19A1.5,1.5 0 0,1 9.5,17.5A1.5,1.5 0 0,1 11,16Z',
  sleep: 'M23,12H17V10L20.39,6H17V4H23V6L19.62,10H23V12M15,16H9V14L12.39,10H9V8H15V10L11.62,14H15V16M7,20H1V18L4.39,14H1V12H7V14L3.62,18H7V20Z',
  bulb: 'M12,2A7,7 0 0,0 5,9C5,11.38 6.19,13.47 8,14.74V17A1,1 0 0,0 9,18H15A1,1 0 0,0 16,17V14.74C17.81,13.47 19,11.38 19,9A7,7 0 0,0 12,2M9,21A1,1 0 0,0 10,22H14A1,1 0 0,0 15,21V20H9V21Z',
  toilet: 'M9,22H17V19.5C19.41,17.87 21,15.12 21,12V4A2,2 0 0,0 19,2H15C13.89,2 13,2.9 13,4V12H3C3,15.09 5,18 9,19.5V22M5.29,14H18.71C18.14,15.91 16.77,17.5 15,18.33V20H11V18.33C9,18 5.86,15.91 5.29,14M15,4H19V12H15V4M16,5V8H18V5H16Z',
  mirror: 'M12 1C16.69 1 20.5 5.93 20.5 12C20.5 18.08 16.69 23 12 23C7.31 23 3.5 18.08 3.5 12C3.5 5.93 7.31 1 12 1M12 3C8.41 3 5.5 7.03 5.5 12C5.5 16.97 8.41 21 12 21C15.59 21 18.5 16.97 18.5 12C18.5 7.03 15.59 3 12 3M8.29 10.28L11.53 7.03L12.59 8.09L9.35 11.34L8.29 10.28M8.7 14.61L14.36 8.95L15.42 10L9.76 15.67L8.7 14.61Z',
  kick: 'M10.74,11.72C11.21,12.95 11.16,14.23 9.75,14.74C6.85,15.81 6.2,13 6.16,12.86L10.74,11.72M5.71,10.91L10.03,9.84C9.84,8.79 10.13,7.74 10.13,6.5C10.13,4.82 8.8,1.53 6.68,2.06C4.26,2.66 3.91,5.35 4,6.65C4.12,7.95 5.64,10.73 5.71,10.91M17.85,19.85C17.82,20 17.16,22.8 14.26,21.74C12.86,21.22 12.8,19.94 13.27,18.71L17.85,19.85M20,13.65C20.1,12.35 19.76,9.65 17.33,9.05C15.22,8.5 13.89,11.81 13.89,13.5C13.89,14.73 14.17,15.78 14,16.83L18.3,17.9C18.38,17.72 19.89,14.94 20,13.65Z',
  print: 'M18,3H6V7H18M19,12A1,1 0 0,1 18,11A1,1 0 0,1 19,10A1,1 0 0,1 20,11A1,1 0 0,1 19,12M16,19H8V14H16M19,8H5A3,3 0 0,0 2,11V17H6V21H18V17H22V11A3,3 0 0,0 19,8Z',
  camera: 'M4,4H7L9,2H15L17,4H20A2,2 0 0,1 22,6V18A2,2 0 0,1 20,20H4A2,2 0 0,1 2,18V6A2,2 0 0,1 4,4M12,7A5,5 0 0,0 7,12A5,5 0 0,0 12,17A5,5 0 0,0 17,12A5,5 0 0,0 12,7M12,9A3,3 0 0,1 15,12A3,3 0 0,1 12,15A3,3 0 0,1 9,12A3,3 0 0,1 12,9Z',
  letter: 'M20,8L12,13L4,8V6L12,11L20,6M20,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V6C22,4.89 21.1,4 20,4Z',
  paperdoc: 'M13,9H18.5L13,3.5V9M6,2H14L20,8V20A2,2 0 0,1 18,22H6C4.89,22 4,21.1 4,20V4C4,2.89 4.89,2 6,2M15,18V16H6V18H15M18,14V12H6V14H18Z',
  drop: 'M2 12H4V17H20V12H22V17C22 18.11 21.11 19 20 19H4C2.9 19 2 18.11 2 17V12M12 15L17.55 9.54L16.13 8.13L13 11.25V2H11V11.25L7.88 8.13L6.46 9.55L12 15Z',
  pocket: 'M4 3H20V17.63L12 22.25L4 17.63V3M18 9H6V16.5L12 19.94L18 16.5V9M18 5H6V7H18V5Z',
  gas: 'M4,10A1,1 0 0,1 3,9A1,1 0 0,1 4,8H12A2,2 0 0,0 14,6A2,2 0 0,0 12,4C11.45,4 10.95,4.22 10.59,4.59C10.2,5 9.56,5 9.17,4.59C8.78,4.2 8.78,3.56 9.17,3.17C9.9,2.45 10.9,2 12,2A4,4 0 0,1 16,6A4,4 0 0,1 12,10H4M19,12A1,1 0 0,0 20,11A1,1 0 0,0 19,10C18.72,10 18.47,10.11 18.29,10.29C17.9,10.68 17.27,10.68 16.88,10.29C16.5,9.9 16.5,9.27 16.88,8.88C17.42,8.34 18.17,8 19,8A3,3 0 0,1 22,11A3,3 0 0,1 19,14H5A1,1 0 0,1 4,13A1,1 0 0,1 5,12H19M18,18H4A1,1 0 0,1 3,17A1,1 0 0,1 4,16H18A3,3 0 0,1 21,19A3,3 0 0,1 18,22C17.17,22 16.42,21.66 15.88,21.12C15.5,20.73 15.5,20.1 15.88,19.71C16.27,19.32 16.9,19.32 17.29,19.71C17.47,19.89 17.72,20 18,20A1,1 0 0,0 19,19A1,1 0 0,0 18,18Z',
  menu: 'M3,6H21V8H3V6M3,11H21V13H3V11M3,16H21V18H3V16Z',
  me: 'M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,14C16.42,14 20,15.79 20,18V20H4V18C4,15.79 7.58,14 12,14Z',
  office: 'M5,3V21H11V17.5H13V21H19V3H5M7,5H9V7H7V5M11,5H13V7H11V5M15,5H17V7H15V5M7,9H9V11H7V9M11,9H13V11H11V9M15,9H17V11H15V9M7,13H9V15H7V13M11,13H13V15H11V13M15,13H17V15H15V13M7,17H9V19H7V17M15,17H17V19H15V17Z',
  locker: 'M8,2H16A2,2 0 0,1 18,4V20A2,2 0 0,1 16,22H8A2,2 0 0,1 6,20V4A2,2 0 0,1 8,2M8,4V20H16V4H8M10,13H12V17H10V13M10,6H14V7.5H10V6M10,9H14V10.5H10V9Z',
  rat: 'M21.33 17.39C22.73 18.66 21.8 21 19.92 21H11.06C8.25 21 6 18.75 6 15.94V15.89C3.7 15.42 2 13.41 2 11C2 8.25 4.22 6 7 6H9.5C9.8 6 10 5.77 10 5.5S9.8 5 9.5 5H7V3H9.5C10.88 3 12 4.13 12 5.5C12 6.89 10.88 8 9.5 8H7C5.34 8 4 9.33 4 11C4 12.37 4.92 13.5 6.14 13.87C6.7 11.67 8.67 10 11.06 10C11.86 10 12.66 10.22 13.36 10.55C11.95 11.34 11 12.8 11 14.5C11 15.75 11.5 16.87 12.33 17.67L13.03 16.97C12.38 16.36 12 15.47 12 14.5C12 11.91 14.34 11 15.5 11C17.58 11 19.45 12.89 18.94 15.23L21.33 17.39M18 19C18.56 19 19 18.56 19 18S18.56 17 18 17 17 17.44 17 18 17.44 19 18 19Z',
  cctv: 'M6.03 12.03L8.03 15.5L5.5 18.68L2 12.62L6.03 12.03M17 18V15.29C17.88 14.9 18.5 14.03 18.5 13C18.5 12.43 18.3 11.9 17.97 11.5L19.94 10.35C20.95 9.76 21.3 8.47 20.71 7.46L19.33 5.06C18.74 4.05 17.45 3.7 16.44 4.28L8.31 9C7.36 9.53 7.03 10.75 7.58 11.71L9.08 14.31C9.63 15.26 10.86 15.59 11.81 15.04L13.69 13.96C13.94 14.55 14.41 15.03 15 15.29V18C15 19.1 15.9 20 17 20H22V18H17Z',
  jump: '<circle cx="12" cy="3.6" r="2.5"/><path d="M4.4 5.2l7.4 4 7.6-4M11.9 9.2l-.4 4.6-5.3.9-1.4 4M11.5 13.8l4.6 2.2 3.9-1.8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.5 21h9v2h-9z"/>',
  stand: '<g transform="translate(-1.6 3.6) scale(.84)"><path d="M22 10V13H19V10H22M2 13H5V10H2V13M17 5C17 3.9 16.1 3 15 3H9C7.9 3 7 3.9 7 5V13H17V5M7 15H6V17H11V18L7 22H9.8L12 19.8L14.2 22H17L13 18V17H18V15H7Z"/></g><path d="M19.4 2l4.2 4.8h-2.8v6.4h-2.8V6.8h-2.8z"/>',
  paper: '<path d="M12 3.2l2.7-1.8 2.5 1.7 3.2-.7.8 3.2 2.1 2.6-1.6 2.7-.2 3.3-3.6.5-2.6 1.7-2.8-1.9-3.4-.6.7-3.5-1.4-3 2.4-1.8z"/><path d="M14.7 1.8l1.1 4.4 5-.7M15.8 6.2l-3.6 2.6-2.2 1.4M12.2 8.8l3.8 2.6 5.3-.5M16 11.4l-.7 4.6" fill="none" stroke="var(--cut,#1b2127)" stroke-width="1"/><path d="M1.4 12.6h4.8v2H1.4zM3 16.4h6v2H3zM7.6 20.2h5.4v2H7.6z"/>',
  item: '<path d="M9 3.6l6.4-2.4L22 3.7v8.4l-6.6 2.7L9 12.3z"/><path d="M9 3.8l6.5 2.4L22 3.8M15.5 6.2v8.4" fill="none" stroke="var(--cut,#1b2127)" stroke-width="1.2"/><path d="M1.6 12.6h4.6v2H1.6zM3.2 16.4h6v2h-6zM8 20h5v2H8z"/>',
};
const svg = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k][0] === '<' ? ICON[k] : `<path d="${ICON[k]}"/>`}</svg>`;
for (const e of document.querySelectorAll('i[data-i]')) e.outerHTML = svg(e.dataset.i);
/* the big button: [what the label looks like, icon, the one word on a phone]. A target may bring its own as t.icon and t.word */
const VERBS = [
  [/^Talk to/, 'talk', 'Talk'], [/^Give/, 'cup', 'Give'], [/unlocked\)$/, 'open', 'Use PC'], [/^Try .* PC$/, 'lock', 'Unlock'], [/PC/, 'pc', 'Use PC'], [/^(Steal|Snatch)/, 'hand', 'Steal'], [/^Pick up/, 'hand', 'Take'],
  [/^Put the fart/, 'gas', 'Plant'], [/^Sit/, 'seat', 'Sit'], [/coffee$/, 'cup', 'Coffee'], [/^Collect/, 'paperdoc', 'Collect'], [/^Leave it/, 'paperdoc', 'Leave'], [/water$/, 'water', 'Drink'], [/^Clock out/, 'exit', 'Go home'],
  [/^Buy chips/, 'chips', 'Buy'], [/^Pack/, 'box', 'Pack'], [/gift$/, 'gift', 'Open'], [/^Loosen/, 'screw', 'Loosen'], [/^Eat/, 'eat', 'Eat'], [/^Feed/, 'rat', 'Feed'], [/so jao/, 'sleep', 'So jao'], [/^Lift/, 'lift', 'Lift'],
  [/CCTV is off/, 'cctv', 'Off'], [/CCTV/, 'cctv', 'Cut it'], [/^Flush/, 'toilet', 'Flush'], [/mirror$/, 'mirror', 'Look'], [/^Kick/, 'kick', 'Kick'], [/^Photocopy/, 'print', 'Copy'], [/suggestion/, 'letter', 'Suggest'], [/^Open locker/, 'locker', 'Open'],
  [/alarm$/, 'alarm', 'Press'], [/lights$/, 'bulb', 'Lights'], [/PA mic/, 'mic', 'Speak'], [/fridge$/, 'fridge', 'Raid'], [/^Open/, 'hand', 'Open'],
];
const verb = t => { const v = VERBS.find(v => v[0].test(t.label)); return [t.icon || v?.[1] || 'hand', t.word || v?.[2] || (t.label.split(' ')[0].length < 8 ? t.label.split(' ')[0] : 'Use')]; };
const setAct = (b, t) => { b.hidden = !t; if (!t || b.dataset.l === t.label) return; b.dataset.l = t.label; const [i, w] = verb(t); b.firstElementChild.outerHTML = svg(i); b.querySelector('.sl').textContent = w; b.querySelector('[id^=lab]').textContent = t.label; };
const setIcon = (id, k, lab, text) => { const b = $(id); if (b.dataset.i !== k) { b.dataset.i = k; b.querySelector('.ic').outerHTML = svg(k); } if ($(lab).textContent !== text) $(lab).textContent = text; };

/* ---------- full screen: a phone browser's own bars take a third of a phone held sideways ---------- */
const canFull = touch && !!document.fullscreenEnabled; O.full = true;
const goFull = () => { if (canFull && !document.fullscreenElement) try { document.documentElement.requestFullscreen({ navigationUI: 'hide' })?.catch?.(() => { }); } catch { } };
document.addEventListener('click', e => { const b = e.target.closest?.('#go,#cont,#again,#o-full'); if (!b || !canFull) return; if (b.id === 'o-full' && !O.full) { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); } else if (O.full && (b.id === 'o-full' || S.phase !== 'title')) goFull(); });

/* ---------- where the HUD is right now, looked up a few times a second ---------- */
const bubs = Array.from({ length: 6 }, () => { const e = el('div', 'bub'); e.hidden = true; $('bubs').append(e); return e; });
let hudWas = '', hudAt = 0, hudBox = [], edge = { l: 8, r: 8, t: 8, b: 8 };
addEventListener('resize', () => { for (const e of bubs) { e.w = 0; e.at = null; } });
cv.addEventListener('pointerdown', () => { if (touch && $('tasks').open) { $('tasks').open = false; hudAt = 0; } });
for (const k of ['boom', 'combo', 'secret']) $(k).addEventListener('animationend', e => { e.target.className = ''; });
function fitHud() {
  hudAt = 12; hudBox = []; const q = S.cine ? '#boom.on,#toast.on' : S.panel === 'talk' ? '#talk,#toast.on' : S.panel ? '' : '#radar,#clock,#tasks,#score,#warnbox,#bM,#br button,#fight,#toast.on,#secret.on,#combo.on'; if (!q || S.phase !== 'play') return;
  const css = getComputedStyle(document.documentElement), safe = k => 8 + (parseFloat(css.getPropertyValue(k)) || 0), W2 = innerWidth, H2 = innerHeight; edge = { l: safe('--sl'), r: safe('--sr'), t: safe('--st'), b: safe('--sb') };
  if (S.cine) hudBox.push([0, 0, W2, H2 * .09], [0, H2 * .91, W2, H2]); else placeToast(W2, H2);
  for (const e of document.querySelectorAll(q)) { const r = e.getBoundingClientRect(); if (!r.width) continue; const moving = e.id === 'toast' && !S.cine, x = moving ? e.offsetLeft : (r.left + r.right) / 2, y = moving ? e.offsetTop + r.height / 2 : (r.top + r.bottom) / 2, w = e.id === 'boom' ? e.offsetWidth : r.width, h = e.id === 'boom' ? e.offsetHeight * 1.25 : r.height; hudBox.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]); }
}
/* messages go between the two halves of the strip where there is room, and under it on an upright phone */
function placeToast(W2, H2) {
  const st = $('toast').style, put = (x, y, w) => { st.setProperty('--tx', x + 'px'); st.setProperty('--ty', y + 'px'); st.setProperty('--tw', Math.min(w, 460) + 'px'); };
  if (S.panel === 'talk') { const l = $('talk').offsetLeft; return W2 > H2 * 1.2 ? put((edge.l + l) / 2, edge.t, l - edge.l - 24) : put(W2 / 2, edge.t, W2 - 24); }
  const a = $('tl').getBoundingClientRect(), z = $('tr').getBoundingClientRect(), k = $('tasks').getBoundingClientRect(); let right = k.right || $('clock').getBoundingClientRect().right, y = edge.t;
  if (S.fight) y = $('fight').getBoundingClientRect().bottom + 8; else if (z.left - right < 200) y = Math.min(Math.max($('tasks').open ? k.bottom : 0, W2 <= 560 ? a.bottom : $('clock').getBoundingClientRect().bottom) + 8, H2 * .62);
  if (y > edge.t) put(W2 / 2, y, Math.min(W2 - 24, W2 <= 560 ? 999 : W2 - 2 * a.left - 2 * 90)); else put((right + z.left) / 2, y, z.left - right - 20);
}
/* the nearest free place for a w by h label whose bottom middle wants to be at x, y; null when that is further than max away */
function clear(x, y, w, h, box, max) {
  const W2 = innerWidth, H2 = innerHeight, g = 5, X = v => clamp(v, w / 2 + edge.l, Math.max(w / 2 + edge.l, W2 - w / 2 - edge.r)), Y = v => clamp(v, h + edge.t, H2 - edge.b), hit = (a, b) => box.find(r => a + w / 2 + g > r[0] && a - w / 2 - g < r[2] && b + g > r[1] && b - h - g < r[3]); const x0 = X(x), y0 = Y(y); if (!hit(x0, y0)) return [x0, y0];
  let best = null, bd = max; const go = (a, b) => { const p = X(a), q = Y(b), d = Math.hypot(p - x0, (q - y0) * (q > y0 ? 1.3 : 1)); if (d < bd && !hit(p, q)) { bd = d; best = [p, q]; } };
  for (const r of box) for (const [a, b] of [[x0, r[3] + h + g + 1], [x0, r[1] - g - 1], [r[0] - w / 2 - g - 1, y0], [r[2] + w / 2 + g + 1, y0], [r[0] - w / 2 - g - 1, r[3] + h + g + 1], [r[2] + w / 2 + g + 1, r[3] + h + g + 1]]) go(a, b);
  if (!best) for (let b = h + edge.t; b < H2; b += 26) for (let a = w / 2 + edge.l; a < W2; a += 26) go(a, b); return best;
}

/* ---------- every frame ---------- */
function overlay() {
  const now = S.phase + S.panel + !!S.cine + $('boom').className + P.mode + !P.held + S.pocket.length + $('act').hidden + $('act2').hidden + $('tasks').open + $('zone').textContent + $('now').textContent; if (now !== hudWas) { hudWas = now; hudAt = 0; } if (--hudAt < 0) fitHud(); const play = S.phase === 'play' && !S.panel, box = hudBox.slice();
  if (S.panel === 'talk' && talk?.eye) { const f = faceBox(talk); if (f) box.push(f); }
  drawMark(play, box); if (S.dotAt) box.push(S.dotAt); if (play && P.mode === 'sit') box.push([innerWidth / 2 - 10, innerHeight / 2 - 10, innerWidth / 2 + 10, innerHeight / 2 + 10]); drawBubs(box); drawButtons(play);
  const k = $('stick'); k.hidden = stick.id === null || P.mode === 'sit' || !!S.cine; if (stick.id !== null) { k.style.transform = `translate(${stick.ox}px,${stick.oy}px)`; k.firstElementChild.style.transform = `translate(${stick.x * 44}px,${-stick.y * 44}px)`; k.className = Math.hypot(stick.x, stick.y) > 1.05 ? 'run' : ''; }
}
const faceBox = n => { const a = R.project(n.eye); if (a.z < .1) return null; const h = Math.abs(R.project(vAdd(n.eye, [0, .24, 0])).y - a.y); return [a.x - h, a.y - h * 1.2, a.x + h, a.y + h]; };
/* the red tag that shows where the task is */
function drawMark(play, box) {
  const W2 = innerWidth, H2 = innerHeight, c = play && !S.cine && current(), m = $('mark'), w = c && c.where(), d = w ? Math.hypot(w[0] - P.x, w[2] - P.z) : 0; m.hidden = d <= 2.6; if (m.hidden) return;
  const p = R.project([w[0], w[1] + .5, w[2]]); if (p.z < 0) { p.x = p.x < W2 / 2 ? 9e3 : -9e3; p.y = H2 * .45; } const q = clear(p.x, p.y, 56, 32, box, 1e9) || [clamp(p.x, 34, W2 - 34), clamp(p.y, 40, H2 - 40)]; m.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; box.push([q[0] - 28, q[1] - 30, q[0] + 28, q[1] + 4]); $('dist').textContent = Math.round(d) + ' m';
}
/* as narrow as its balanced lines */
const span = document.createRange(), fitBub = e => { e.style.width = ''; span.selectNodeContents(e); e.style.width = Math.max(Math.ceil(span.getBoundingClientRect().width) + 25, e.dataset.who ? e.dataset.who.length * 8 + 24 : 0) + 'px'; e.w = e.offsetWidth; e.h = e.offsetHeight + 7; };
/* somebody who is after you, or looks at you while speaking close by, talks to you */
const toMe = n => S.fight?.n === n || n.hunt || n.q[0]?.chase || (n.lookUntil > S.time && dist(n, P) < 5);
/* the few people worth hearing: who speaks to you first, then leads and bosses, then the nearest. Each keeps one bubble, as near to the head as the HUD, the red tag, faces and other bubbles allow */
function drawBubs(box) {
  const W2 = innerWidth, H2 = innerHeight, used = new Set(), said = new Set();
  if (S.phase === 'play' && (!S.panel || S.panel === 'talk')) {
    const live = []; for (const n of npcs) { if (!n.bub || !n.top || n === talk) continue; if (n.bub.until < S.time) { n.bub = null; continue; } const d = vLen(vSub(n.top, cam.eye)); if (d > (n.bub.far ? 30 : 9)) continue; const me = !S.cine && toMe(n), p = R.project(n.top), out = p.z < .2 || p.x < -20 || p.x > W2 + 20 || p.y < -60 || p.y > H2 + 40; if (out && !(me && !S.panel && dist(n, P) < 6)) continue; live.push({ n, p, out, r: d - (me ? 6 : 0) - (S.fight?.n === n || S.cine && (n === S.cine.a || n === S.cine.b) ? 20 : 0) - (AUTH[n.rel] ? 2 : 0) - (n.bub.far ? 3 : 0) - (bubs.some(b => b.n === n && !b.hidden) ? 1.5 : 0) }); }
    live.sort((a, b) => a.r - b.r); const list = live.filter(l => !said.has(l.n.bub.text) && said.add(l.n.bub.text)).slice(0, W2 > 1000 && H2 > 460 ? 5 : 3); for (const l of list) if (!l.out && l.n.eye) { l.f = faceBox(l.n); if (l.f) box.push(l.f); }
    for (const { n, p, out } of list) {
      const e = bubs.find(b => b.n === n) || bubs.find(b => !used.has(b) && !list.some(l => l.n === b.n)); if (!e) continue; if (e.n !== n) { e.n = n; e.at = e.off = null; } if (e.textContent !== n.bub.text) { e.textContent = n.bub.text; e.w = 0; } e.hidden = false;
      /* out of view: at the side they stand on, with a name instead of a tail */
      if (e.out !== out) { e.out = out; e.at = e.off = null; e.w = 0; e.classList.toggle('off', out); } let x = p.x, y = p.y; if (out) { x = (n.x - P.x) * -Math.cos(cam.yaw) + (n.z - P.z) * Math.sin(cam.yaw) > 0 ? W2 : 0; y = H2 * .42; }
      const far = !out && e.off && Math.hypot(...e.off) > 60; if (e.far !== far || e.w === 0) { e.far = far; if (out || far) e.dataset.who = n.name; else delete e.dataset.who; e.w = 0; } if (!e.w) fitBub(e);
      /* a place that still works is kept, so that bubbles do not hop about */
      let q = clear(x, y, e.w, e.h, box, 1); if (!q && e.off) q = clear(x + e.off[0], y + e.off[1], e.w, e.h, box, 24); q = q || clear(x, y, e.w, e.h, box, toMe(n) || out ? 1e9 : 260); if (!q) { e.hidden = true; e.at = e.off = null; continue; } used.add(e); e.off = [q[0] - x, q[1] - y];
      let a = e.at && Math.hypot(e.at[0] - q[0], e.at[1] - q[1]) < 90 ? vLerp([...e.at, 0], [...q, 0], .35) : q; if (a !== q && !clear(a[0], a[1], e.w, e.h, box, .01)) a = q; e.at = [a[0], a[1]]; box.push([a[0] - e.w / 2, a[1] - e.h, a[0] + e.w / 2, a[1]]);
      e.style.transform = `translate(${a[0]}px,${a[1] - 6}px) translate(-50%,-100%)`; e.classList.toggle('up', !out && a[1] - e.h > y - 6); const tail = clamp(p.x - a[0], 18 - e.w / 2, e.w / 2 - 18); if (Math.abs(tail - (e.tail || 0)) > 1) { e.tail = tail; e.style.setProperty('--t', tail + 'px'); }
    }
  }
  for (const e of bubs) if (!used.has(e)) { e.hidden = true; e.at = e.off = null; }
}
function drawButtons(play) {
  const t = play && choose(), dot = $('dot'), h = P.held, small = h && SMALL.has(h.type) && S.pocket.length < 4; setAct($('act'), t); setAct($('act2'), t && S.alt);
  if (t) { const p = R.project(t.pos); dot.hidden = p.z < .1; dot.style.transform = `translate(${p.x}px,${p.y}px)`; S.dotAt = [p.x - 9, p.y - 9, p.x + 9, p.y + 9]; } else { dot.hidden = true; S.dotAt = null; }
  document.body.classList.toggle('fight', !!S.fight); document.body.dataset.mode = P.mode === 'sit' ? 'sit' : 'walk'; $('bD').hidden = !h; $('bC').hidden = !(S.pocket.length || (h && SMALL.has(h.type))) || !!S.fight; const n = S.pocket.length ? String(S.pocket.length) : ''; if ($('pkn').textContent !== n) $('pkn').textContent = n;
  setIcon('bT', h ? 'item' : 'paper', 'thr', h ? 'Throw ' + NAME[h.type] : 'Throw paper'); setIcon('bJ', S.fight ? 'dodge' : P.mode === 'sit' ? 'stand' : 'jump', 'jmp', S.fight ? 'Dodge' : P.mode === 'sit' ? 'Stand up' : 'Jump'); setIcon('bP', 'punch', 'psh', S.fight ? 'Punch' : 'Push'); setIcon('bC', 'pocket', 'pkt', small ? 'Pocket it' : 'Pocket (' + S.pocket.length + ')');
}
