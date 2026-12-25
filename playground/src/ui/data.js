/* What is printed on the employee cards, and the names of things. stats: 0..10 slots each. */
export const STATS = ['Coffee', 'Gossip', 'Deadlines'];
export const CARD = {
  fresher: { s: [3, 2, 9], skill: 'Says yes before the question ends' },
  gamer: { s: [6, 1, 2], skill: 'Alt+Tab in 0.04 seconds' },
  achiever: { s: [5, 3, 10], skill: 'Replies all. On Sunday.' },
  fashionista: { s: [7, 9, 5], skill: 'Turns the corridor into a ramp' },
  corporate: { s: [8, 4, 9], skill: 'Can circle back in one breath' },
  traditional: { s: [2, 7, 8], skill: 'Tiffin that stops all meetings' },
  uncle: { s: [10, 10, 3], skill: 'Knows someone in every department' },
  lazy: { s: [4, 5, 1], skill: 'Looks busy from any angle' },
  hr: { s: [6, 10, 7], skill: 'Hears "quick chat" from two floors up' },
  survivor: { s: [10, 4, 6], skill: 'Has died in three stand-ups' },
  intern: { s: [5, 6, 8], skill: 'Makes 40 slides, gets thanked for one' },
  bro: { s: [7, 6, 2], skill: 'Fixes everything with "chill, bro"' },
};
export const FACE = ['fresher', 'gamer', 'achiever', 'fashionista', 'corporate', 'traditional', 'uncle', 'lazy', 'hr', 'survivor', 'intern', 'bro'];
export const EMOTES = [['wave', 'Wave'], ['laugh', 'Laugh'], ['nod', 'Nod'], ['shrug', 'Shrug'], ['facepalm', 'Facepalm'], ['cheer', 'Cheer'], ['namaste', 'Namaste'], ['point', 'Point'], ['think', 'Think'], ['dance', 'Dance'], ['clap', 'Clap']];
export const FACES = [['smile', 'Smile'], ['laugh', 'Laugh'], ['excited', 'Excited'], ['blush', 'Blush'], ['cool', 'Cool'], ['smug', 'Smug'], ['thinking', 'Hmm'], ['shock', 'Shock'], ['sad', 'Sad'], ['sleepy', 'Sleepy'], ['angry', 'Angry'], ['furious', 'Furious']];
export const TIMES = [['day', 'Day'], ['golden', 'Golden'], ['dusk', 'Dusk'], ['night', 'Night']];
export const SHIFT = { day: 'Day shift', golden: 'Almost home time', dusk: 'Dusk shift', night: 'Unpaid overtime' };
export const LOADING = ['Finding your ID card', 'Waiting for the lift', 'Chairs are being adjusted', 'Someone took the good mug', 'Asking who booked the room', 'Unmuting', 'Ready'];
export const REMARK = { Burnout: ['The tyres have resigned', 'Smoke break approved', 'Facilities will send the bill', 'Going nowhere, very fast'], Drift: ['HR has been informed', 'The tyres are on notice period', 'Not covered by company policy', 'Parking team is in tears'], Wheelie: ['One wheel, zero approvals', 'Insurance would like a word', 'Add it to your appraisal', 'Work-life balance'] };
export const words = s => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, c => c.toUpperCase());
