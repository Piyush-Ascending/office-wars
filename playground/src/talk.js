/* What everyone says. Each person has a start; a choice goes to another part, or ends the talk.
   say: { text, me (the player speaks), mood, act }   choices: { text, go, toast } */
export const TALK = {
  fresher: {
    start: { say: [{ text: 'Sir! Ma’am! Hello! First day. Is this the queue for the laptop?', mood: 'excited', act: 'wave' }, { text: 'It’s a queue for hope.', me: true, mood: 'sad' }], choices: [{ text: 'Give real advice', go: 'real' }, { text: 'Give terrible advice', go: 'bad' }] },
    real: { say: [{ text: 'Never reply “done” before lunch. They’ll send more.', me: true, act: 'point' }, { text: 'I already replied to fourteen mails...', mood: 'shock' }] },
    bad: { say: [{ text: 'Call the boss “bro”. They love it.', me: true, mood: 'smug' }, { text: 'Noted, bro. I mean... noted.', mood: 'blush', act: 'nod' }] },
  },
  gamer: {
    start: { say: [{ text: 'Shh. I’m in a very important meeting.', mood: 'flat' }, { text: 'There’s a dragon on your screen.', me: true, mood: 'smug' }, { text: 'That’s the client.', mood: 'annoyed' }], choices: [{ text: 'Can I play too?', go: 'play' }, { text: 'I’m telling HR', go: 'hr' }] },
    play: { say: [{ text: 'Second controller is in the drawer marked “Tax documents”.', mood: 'excited' }] },
    hr: { say: [{ text: 'HR is on my team, yaar. She’s our healer.', mood: 'smug' }] },
  },
  achiever: {
    start: { say: [{ text: 'I finished today’s work. Also tomorrow’s. Also yours.', mood: 'smile' }, { text: 'Mine? Why?', me: true, mood: 'thinking' }, { text: 'It was sitting there. Alone.', mood: 'sad' }], choices: [{ text: 'Go home, please', go: 'home' }, { text: 'Do next week’s too', go: 'more' }] },
    home: { say: [{ text: 'Home? Is that a new conference room?', mood: 'thinking', act: 'think' }] },
    more: { say: [{ text: 'Already in your inbox. With a pivot table.', mood: 'cool', act: 'nod' }], choices: [{ text: 'You scare me', toast: 'Pivot table received' }] },
  },
  fashionista: {
    start: { say: [{ text: 'Be honest. Does this jacket say “promotion”?', mood: 'smile' }], choices: [{ text: 'It says “CEO”', go: 'ceo' }, { text: 'It says “machine wash”', go: 'wash' }] },
    ceo: { say: [{ text: 'Finally, someone here with eyes!', mood: 'blush', act: 'laugh' }, { text: 'I need a raise to afford looking like I got a raise.', mood: 'smug' }] },
    wash: { say: [{ text: 'And your shirt says “free with detergent”.', mood: 'furious' }, { text: 'Fair.', me: true, mood: 'sad', act: 'shrug' }] },
  },
  corporate: {
    start: { say: [{ text: 'Let’s circle back, align offline and take it to the next level.', mood: 'flat' }, { text: 'What does that mean?', me: true, mood: 'thinking' }, { text: 'No idea. I’ve been on this call since Tuesday.', mood: 'sad' }], choices: [{ text: 'Just hang up', go: 'hang' }, { text: 'Synergy!', go: 'syn' }] },
    hang: { say: [{ text: 'If I hang up, I become the action item.', mood: 'shock' }] },
    syn: { say: [{ text: 'Ooh, that’s good. I’m stealing that.', mood: 'excited', act: 'point' }] },
  },
  traditional: {
    start: { say: [{ text: 'You’ve become so thin! Did you eat?', mood: 'sad', act: 'namaste' }], choices: [{ text: 'I had coffee', go: 'coffee' }, { text: 'What’s in the tiffin?', go: 'tiffin' }] },
    coffee: { say: [{ text: 'Coffee is not food, beta. Sit. Two parathas, minimum.', mood: 'angry', act: 'point' }, { text: 'Yes, ma’am.', me: true, mood: 'smile' }] },
    tiffin: { say: [{ text: 'Aloo paratha. Last week it ended a merger dispute.', mood: 'smug' }, { text: 'One bite and both sides signed.', mood: 'smile' }], choices: [{ text: 'Take a paratha', toast: 'Paratha acquired. Work can wait.' }] },
  },
  uncle: {
    start: { say: [{ text: 'In my time, there was no email. We just shouted.', mood: 'smug' }], choices: [{ text: 'Did it work?', go: 'work' }, { text: 'Any career advice?', go: 'adv' }] },
    work: { say: [{ text: 'Same results. Better lungs.', mood: 'laugh', act: 'laugh' }] },
    adv: { say: [{ text: 'Always carry a file and walk fast. Twenty-six years, nobody has asked.', mood: 'smug' }, { text: 'What’s in the file?', me: true, mood: 'shock' }, { text: 'Cricket scores. 1998.', mood: 'smile' }] },
  },
  lazy: {
    start: { say: [{ text: 'I’m not sleeping. I’m buffering.', mood: 'sleepy' }], choices: [{ text: 'The boss is coming!', go: 'boss' }, { text: 'Teach me', go: 'teach' }] },
    boss: { say: [{ text: 'Relax. The boss is in the next chair.', mood: 'smug' }] },
    teach: { say: [{ text: 'Step one: sigh loudly at the screen. Step two is optional.', mood: 'sleepy' }, { text: 'What’s step two?', me: true }, { text: 'Work.', mood: 'shock' }] },
  },
  hr: {
    start: { say: [{ text: 'Do you have two minutes? It’s nothing serious.', mood: 'smile' }, { text: 'That’s the most serious sentence in this building.', me: true, mood: 'shock' }], choices: [{ text: 'I did nothing', go: 'no' }, { text: 'It was the gamer', go: 'snitch' }] },
    no: { say: [{ text: 'Exactly. We’ve noticed.', mood: 'smug' }] },
    snitch: { say: [{ text: 'I know. We cleared level nine together.', mood: 'smug' }, { text: 'This conversation never happened. Please fill the feedback form.', mood: 'flat', act: 'point' }], choices: [{ text: 'Five stars', toast: 'Form submitted. HR is pleased.' }, { text: 'One star', toast: 'HR has scheduled a quick chat' }] },
  },
  survivor: {
    start: { say: [{ text: 'What day is it?', mood: 'sleepy' }], choices: [{ text: 'Friday', go: 'fri' }, { text: 'Monday', go: 'mon' }] },
    fri: { say: [{ text: 'Friday...! We made it! WE MADE IT!', mood: 'laugh', act: 'cheer' }, { text: 'Friday the deadline, I mean.', me: true, mood: 'smug' }, { text: 'I need another coffee.', mood: 'sad', act: 'facepalm' }] },
    mon: { say: [{ text: 'Again? We had one last week.', mood: 'shock' }] },
  },
  intern: {
    start: { say: [{ text: 'I made the whole forty-slide deck for the client!', mood: 'smile' }, { text: 'And who presented it?', me: true }, { text: 'Four managers. One slide each. Mine was “Thank you”.', mood: 'sad' }], choices: [{ text: 'I’ll put in a word', go: 'word' }, { text: 'Welcome to corporate', go: 'corp' }] },
    word: { say: [{ text: 'Really? You’re the best! I’ll make you a deck about it.', mood: 'laugh', act: 'clap' }] },
    corp: { say: [{ text: 'Is there a slide for crying?', mood: 'sad' }, { text: 'Slide 41. Always hidden.', me: true, mood: 'smug' }] },
  },
  bro: {
    start: { say: [{ text: 'Bro. Look at that Pulsar. Now look at me. Same energy.', mood: 'smug' }], choices: [{ text: 'Can I ride it?', go: 'ride' }, { text: 'You came by metro', go: 'metro' }] },
    ride: { say: [{ text: 'Take it, bro. Hold Wheelie on the straight. If you fall, we never met.', mood: 'smile', act: 'point' }], choices: [{ text: 'Deal', toast: 'Pick any bike in the bays' }] },
    metro: { say: [{ text: 'Bro. Parking was full. Emotionally.', mood: 'sad', act: 'shrug' }] },
  },
};
