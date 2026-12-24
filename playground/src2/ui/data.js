/* What is printed on the employee cards, and the names of things. stats: 0..10 slots each. */
export const STATS = ['Coffee', 'Gossip', 'Deadlines'];
export const CARD = {
  fresher: { tag: 'New joiner', s: [3, 2, 9], skill: 'Says yes before the question ends' },
  gamer: { tag: 'Night shift by choice', s: [6, 1, 2], skill: 'Alt+Tab in 0.04 seconds' },
  achiever: { tag: 'Exceeds expectations', s: [5, 3, 10], skill: 'Replies all. On Sunday.' },
  fashionista: { tag: 'Dressed for the next role', s: [7, 9, 5], skill: 'Is never on camera by accident' },
  corporate: { tag: 'Career focused', s: [8, 4, 9], skill: 'Can circle back in one breath' },
  traditional: { tag: 'Keeps the place running', s: [2, 7, 8], skill: 'A tiffin that ends any meeting' },
  uncle: { tag: 'Twenty-six years in', s: [10, 10, 3], skill: 'Knows someone in every department' },
  lazy: { tag: 'Works, occasionally', s: [4, 5, 1], skill: 'Looks busy from any angle' },
  hr: { tag: 'People and policy', s: [6, 10, 7], skill: 'Hears "quick chat" from two floors up' },
  survivor: { tag: 'Running on coffee', s: [10, 4, 6], skill: 'Has outlasted four reorganisations' },
  intern: { tag: 'Stipend pending', s: [5, 6, 8], skill: 'Makes 40 slides, gets thanked for one' },
  bro: { tag: 'Parking lot regular', s: [7, 6, 2], skill: 'Knows every shortcut home' },
};
export const FACE = ['fresher', 'gamer', 'achiever', 'fashionista', 'corporate', 'traditional', 'uncle', 'lazy', 'hr', 'survivor', 'intern', 'bro'];
export const EMOTES = [['wave', 'Wave'], ['laugh', 'Laugh'], ['nod', 'Nod'], ['shrug', 'Shrug'], ['facepalm', 'Facepalm'], ['cheer', 'Cheer'], ['namaste', 'Namaste'], ['point', 'Point'], ['think', 'Think'], ['dance', 'Dance'], ['clap', 'Clap']];
export const FACES = [['smile', 'Smile'], ['laugh', 'Laugh'], ['excited', 'Excited'], ['blush', 'Shy'], ['shock', 'Shocked'], ['worried', 'Worried'], ['sad', 'Sad'], ['angry', 'Angry'], ['smug', 'Smug'], ['thinking', 'Thinking']];
export const TIMES = [['day', 'Day'], ['golden', 'Golden'], ['dusk', 'Dusk'], ['night', 'Night']];
export const SHIFT = { day: 'Day shift', golden: 'Almost home time', dusk: 'Dusk shift', night: 'Unpaid overtime' };
export const LOADING = ['Finding your access card', 'Waiting for the lift', 'Asking who booked the room', 'Chai is on the way', 'Seating the team', 'Opening the doors', 'Ready'];
export const REMARK = { Drift: ['Admin has been informed', 'The tyres are on notice period', 'Not covered by company policy', 'Please expense the rubber'], Wheelie: ['One wheel, zero approvals', 'Insurance would like a word', 'Add it to your appraisal', 'Work-life balance'] };
export const words = s => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, c => c.toUpperCase());
