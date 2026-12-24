/* What everyone says. Each person has a start; a choice goes to another part, or ends the talk.
   say: { text, me (the player speaks), mood, act }   choices: { text, go, toast } */
export const TALK = {
  fresher: {
    start: { say: [{ text: 'Morning. First day. They said my laptop arrives “by end of day”.', mood: 'smile', act: 'wave' }, { text: 'Did they say which day?', me: true, mood: 'smug' }], choices: [{ text: 'Give honest advice', go: 'real' }, { text: 'Give popular advice', go: 'bad' }] },
    real: { say: [{ text: 'Never reply “done” before lunch. There is always a second attachment.', me: true, act: 'point' }, { text: 'I’ve already replied to fourteen mails.', mood: 'shock' }] },
    bad: { say: [{ text: 'Say “noted” to everything. Decide later what you noted.', me: true, mood: 'smug' }, { text: 'Noted.', mood: 'smile', act: 'nod' }] },
  },
  gamer: {
    start: { say: [{ text: 'Can’t talk. I’m in a very important meeting.', mood: 'flat' }, { text: 'Your meeting has a health bar.', me: true, mood: 'smug' }, { text: 'So does the project. Mine is in better shape.', mood: 'flat' }], choices: [{ text: 'Any space on the team?', go: 'play' }, { text: 'HR might ask about this', go: 'hr' }] },
    play: { say: [{ text: 'After seven. Second controller is in the drawer marked “Tax proofs”. Nobody opens it before March.', mood: 'smile' }] },
    hr: { say: [{ text: 'HR plays support. Very good at letting people go.', mood: 'smug' }] },
  },
  achiever: {
    start: { say: [{ text: 'I’ve closed my tickets for the week. Yours too. I hope that’s fine.', mood: 'smile' }, { text: 'Mine? Why?', me: true, mood: 'shock' }, { text: 'Appraisals are in six weeks, and I sleep badly.', mood: 'sad' }], choices: [{ text: 'Go home on time today', go: 'home' }, { text: 'Next week’s are open too', go: 'more' }] },
    home: { say: [{ text: 'I tried it once. The house was full of people. Apparently I’m married to one of them.', mood: 'shock', act: 'think' }] },
    more: { say: [{ text: 'Already in your inbox, with a pivot table. The rating will still be “meets expectations”.', mood: 'smug', act: 'nod' }], choices: [{ text: 'You worry me', toast: 'Pivot table received' }] },
  },
  fashionista: {
    start: { say: [{ text: 'Honest opinion. Does this jacket say “promotion”?', mood: 'smile' }], choices: [{ text: 'It says “director”', go: 'ceo' }, { text: 'It says “twelve instalments”', go: 'wash' }] },
    ceo: { say: [{ text: 'Good. Dress for the job you want.', mood: 'laugh', act: 'laugh' }, { text: 'On the salary of the job I have, that’s an EMI.', mood: 'smug' }] },
    wash: { say: [{ text: 'Nine. I negotiated. That’s more than I managed at the salary review.', mood: 'smug' }, { text: 'Same here. Without the jacket.', me: true, mood: 'sad', act: 'shrug' }] },
  },
  corporate: {
    start: { say: [{ text: 'Let’s take this offline, align, and circle back with next steps.', mood: 'flat' }, { text: 'Next steps for what?', me: true, mood: 'shock' }, { text: 'Nobody knows. The call began on Tuesday and people keep adding value.', mood: 'sad' }], choices: [{ text: 'Just drop off the call', go: 'hang' }, { text: 'Ask for the minutes', go: 'syn' }] },
    hang: { say: [{ text: 'Whoever leaves first gets the action items. We’re all waiting.', mood: 'shock' }] },
    syn: { say: [{ text: 'I did. Now I’m writing them.', mood: 'smug', act: 'facepalm' }] },
  },
  traditional: {
    start: { say: [{ text: 'You’ve skipped lunch again. It shows in your emails.', mood: 'sad', act: 'namaste' }], choices: [{ text: 'I had chai', go: 'coffee' }, { text: 'What’s in the tiffin?', go: 'tiffin' }] },
    coffee: { say: [{ text: 'Chai is a break, not a meal. Sit. The deadline has moved twice, it can move again.', mood: 'angry', act: 'point' }, { text: 'Yes, ma’am.', me: true, mood: 'smile' }] },
    tiffin: { say: [{ text: 'Aloo paratha. Last quarter it settled a budget dispute.', mood: 'smug' }, { text: 'Finance came to object and stayed for pickle. Approved by two o’clock.', mood: 'smile' }], choices: [{ text: 'Take a paratha', toast: 'Paratha accepted. The report can wait.' }] },
  },
  uncle: {
    start: { say: [{ text: 'Twenty-six years here. Five logos, three owners, same chai.', mood: 'smug' }], choices: [{ text: 'What changed?', go: 'work' }, { text: 'Any career advice?', go: 'adv' }] },
    work: { say: [{ text: 'Earlier we wasted time in cabins. Now we do it on video.', mood: 'laugh', act: 'laugh' }] },
    adv: { say: [{ text: 'Carry a file and walk fast. Nobody has ever stopped me.', mood: 'smug' }, { text: 'What’s in the file?', me: true, mood: 'shock' }, { text: 'My resignation. Dated 2004. The home loan had other plans.', mood: 'smile' }] },
  },
  lazy: {
    start: { say: [{ text: 'I’m serving my notice period.', mood: 'sleepy' }, { text: 'You resigned?', me: true, mood: 'shock' }, { text: 'No. But I’ve started the attitude early.', mood: 'smug' }], choices: [{ text: 'The manager is coming', go: 'boss' }, { text: 'How do you get away with it?', go: 'teach' }] },
    boss: { say: [{ text: 'He’s two chairs down, doing the same thing with a bigger monitor.', mood: 'smug' }] },
    teach: { say: [{ text: 'Block the calendar. Call it “deep work”. Look tired by four.', mood: 'sleepy' }, { text: 'And the actual work?', me: true }, { text: 'It gets reprioritised. Everything does, if you wait.', mood: 'smile' }] },
  },
  hr: {
    start: { say: [{ text: 'Do you have two minutes? Nothing serious.', mood: 'smile' }, { text: 'That’s the most serious sentence in this building.', me: true, mood: 'shock' }], choices: [{ text: 'Is this about my appraisal?', go: 'no' }, { text: 'Is this about the gaming?', go: 'snitch' }] },
    no: { say: [{ text: 'The budget is four percent and a certificate. I’d frame the certificate.', mood: 'smug' }] },
    snitch: { say: [{ text: 'I know about the gaming. We’re ranked third in the city.', mood: 'smug' }, { text: 'This conversation was confidential. The feedback form is not.', mood: 'flat', act: 'point' }], choices: [{ text: 'Rate it five stars', toast: 'Form submitted. HR is pleased.' }, { text: 'Rate it honestly', toast: 'HR has scheduled a quick chat' }] },
  },
  survivor: {
    start: { say: [{ text: 'Be gentle. What day is it?', mood: 'sleepy' }], choices: [{ text: 'Friday', go: 'fri' }, { text: 'Monday', go: 'mon' }] },
    fri: { say: [{ text: 'Friday. We made it.', mood: 'laugh', act: 'cheer' }, { text: 'The client just wrote. “Small change, needed by Monday.”', me: true, mood: 'smug' }, { text: 'I’ll put the coffee on.', mood: 'sad', act: 'facepalm' }] },
    mon: { say: [{ text: 'Then the salary came yesterday, and the EMI left this morning. We never even met.', mood: 'shock' }] },
  },
  intern: {
    start: { say: [{ text: 'I built the whole client deck. Forty slides, two nights.', mood: 'smile' }, { text: 'And who presented it?', me: true }, { text: 'Four managers. I was asked to share my screen and mute myself.', mood: 'sad' }], choices: [{ text: 'I’ll mention your name', go: 'word' }, { text: 'Welcome to corporate', go: 'corp' }] },
    word: { say: [{ text: 'You’d be the first. My badge still says “Visitor”.', mood: 'laugh', act: 'clap' }] },
    corp: { say: [{ text: 'They offered me a full-time role. Same work, more slides.', mood: 'smug' }, { text: 'Read the notice period first. Then the salary.', me: true, mood: 'flat', act: 'point' }] },
  },
  bro: {
    start: { say: [{ text: 'That bike in the bay? Thirty-six EMIs. Best decision I can’t afford.', mood: 'smug' }], choices: [{ text: 'Can I ride it?', go: 'ride' }, { text: 'Didn’t you come by metro?', go: 'metro' }] },
    ride: { say: [{ text: 'Go ahead. Hold Wheelie on the straight. If it falls, you’ve bought the remaining thirty-one.', mood: 'smile', act: 'point' }], choices: [{ text: 'Fair terms', toast: 'Pick any bike in the bays' }] },
    metro: { say: [{ text: 'Petrol is for weekends. On weekdays I just come down and look at it.', mood: 'sad', act: 'shrug' }] },
  },
};
