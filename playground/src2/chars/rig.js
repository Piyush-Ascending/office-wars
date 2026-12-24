/* The one skeleton every character shares. Metres, y up, facing +z, so the character's own left is +x.
   Every bone rests with no rotation: its axes are the world's axes. */
export const BONES = [ /* name, parent, x, y, z in character space at rest */
  ['root', null, 0, 0, 0],
  ['hips', 'root', 0, .50, 0],
  ['spine', 'hips', 0, .62, 0],
  ['chest', 'spine', 0, .77, 0],
  ['neck', 'chest', 0, .95, 0],
  ['head', 'neck', 0, 1.00, 0],
  ['armL', 'chest', .175, .915, 0], ['foreL', 'armL', .295, .755, 0], ['handL', 'foreL', .405, .605, .012],
  ['armR', 'chest', -.175, .915, 0], ['foreR', 'armR', -.295, .755, 0], ['handR', 'foreR', -.405, .605, .012],
  ['thighL', 'hips', .095, .475, 0], ['shinL', 'thighL', .100, .275, .008], ['footL', 'shinL', .102, .075, -.012], ['toeL', 'footL', .104, .030, .085],
  ['thighR', 'hips', -.095, .475, 0], ['shinR', 'thighR', -.100, .275, .008], ['footR', 'shinR', -.102, .075, -.012], ['toeR', 'footR', -.104, .030, .085],
];
export const HEAD = { center: [0, 1.27, 0], radius: [.235, .26, .235], eyeY: 1.245, eyeX: .082, top: 1.58 };
/* the twelve on the sheet; h scales the whole character */
export const CAST = [
  { id: 'fresher', name: 'The Fresher', tag: 'New joiner', h: 1 }, { id: 'gamer', name: 'The Gamer', tag: 'Sleeps at work', h: 1 },
  { id: 'achiever', name: 'The Overachiever', tag: 'Too smart', h: 1 }, { id: 'fashionista', name: 'The Fashionista', tag: 'Always slaying', h: .97 },
  { id: 'corporate', name: 'The Corporate Girl', tag: 'Career focused', h: .98 }, { id: 'traditional', name: 'The Traditional', tag: 'Classic and classy', h: .97 },
  { id: 'uncle', name: 'The Cool Uncle', tag: 'Office legend', h: 1.03 }, { id: 'lazy', name: 'The Lazy Pro', tag: 'Works (almost)', h: 1 },
  { id: 'hr', name: 'The HR', tag: 'HR police', h: 1 }, { id: 'survivor', name: 'The 9-to-5 Survivor', tag: 'Running on coffee', h: 1.02 },
  { id: 'intern', name: 'The Intern', tag: 'Trying their best', h: .95 }, { id: 'bro', name: 'The Bro', tag: 'Chill dude', h: 1.04 },
];
