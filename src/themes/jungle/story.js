// Jungle: what everyone says. Plain text with no graphics. The scenes are staged by src/client/cutscene.js, with the
// props in props.js. Nobody uses contractions, and Mossgrin only shouts.
//
// A scene is { place: whose home, cast: { id: x }, lines }. x: from the middle of the picture, in the characters' own pixels.
// A line is { who, say, mood, act }; without who it is narration. act is one of
//   stone   a stone crashes down on the prop       quake   the ground shakes
//   hop     the speaker jumps                      in      the speaker walks on
//   eyes    two eyes open in the dark              dark    the lights go out
const open = (id, lines, x = -44) => ({ place: id, cast: { [id]: x }, props: id, lines });

export const OPENINGS = {
  dozer: open('dozer', [
    { say: 'Early afternoon, in Dozer’s clearing. Nap number four.' },
    { who: 'dozer', mood: 'blink', say: 'Zzz… just five more hours…' },
    { act: 'stone', say: 'CRASH!' },
    { who: 'dozer', mood: 'worried', say: 'That was my good hammock.' },
    { who: 'dozer', say: 'Somebody up on that hill is dropping rocks. I suppose I have to go and ask him to stop.' },
    { who: 'dozer', mood: 'blink', say: 'Right after this nap.' },
  ]),
  pip: open('pip', [
    { say: 'Evening at the pond. A very important concert is about to begin.' },
    { who: 'pip', mood: 'happy', act: 'hop', say: 'Thank you, thank you! This one is called “Ribbit”. It goes like this…' },
    { act: 'stone', say: 'SPLASH!' },
    { who: 'pip', mood: 'worried', say: 'My stage! My pond! My BIG FINISH!' },
    { who: 'pip', say: 'Nobody interrupts Pip. Nobody! I do not care how big he is.' },
    { who: 'pip', mood: 'happy', act: 'hop', say: 'Hey, you up on the hill! Small frog, coming up!' },
  ]),
  zuzu: open('zuzu', [
    { say: 'Zuzu’s tree. She has been juggling since breakfast. Yesterday’s breakfast.' },
    { who: 'zuzu', mood: 'happy', say: 'Four! Can I do five? Somebody throw me a fifth one!' },
    { act: 'stone', say: 'THUD!' },
    { who: 'zuzu', mood: 'worried', say: 'Too heavy! Too heavy! And it landed on my lunch.' },
    { who: 'zuzu', mood: 'happy', act: 'hop', say: 'Wait. Somebody up there is throwing things. That means somebody up there wants to PLAY!' },
    { who: 'zuzu', say: 'Last one to the top is a banana!' },
  ]),
  tango: open('tango', [
    { say: 'Opening night at the Canopy Theater. Every branch is sold out.' },
    { who: 'tango', mood: 'happy', say: 'And now, the moment you have all been waiting for. Me.' },
    { act: 'stone', say: 'CLANG!' },
    { who: 'tango', act: 'dark', mood: 'worried', say: 'Who turned off my spotlight?' },
    { who: 'tango', say: 'A stone. From the hill. So, there is a rival act in this jungle.' },
    { who: 'tango', mood: 'happy', act: 'hop', say: 'Then I shall go up there and steal his show.' },
  ]),
  boomer: open('boomer', [
    { say: 'By the waterfall, Boomer is counting his stones. He does this every day.' },
    { who: 'boomer', say: 'Three hundred and nine. Three hundred and ten. Three hundred and eleven. All here.' },
    { act: 'stone', say: 'BOOM!' },
    { who: 'boomer', mood: 'worried', say: 'Three hundred and twelve?' },
    { who: 'boomer', say: 'I remember every stone in this valley, and that one is not ours. Somebody must be missing it.' },
    { who: 'boomer', mood: 'happy', say: 'I will carry it back to him. It is only polite.' },
  ]),
  prisma: open('prisma', [
    { say: 'Prisma’s studio. The paint on her new masterpiece is still wet.' },
    { who: 'prisma', say: 'It is called “Me, Hiding”. Can you find me in it? No? Then it is perfect.' },
    { act: 'stone', say: 'CRUNCH!' },
    { who: 'prisma', mood: 'worried', say: 'Three weeks of work. Flat.' },
    { who: 'prisma', say: 'I saw where that came from. I see everything. He will not see me.' },
    { who: 'prisma', mood: 'happy', say: 'My next portrait will be of him. Losing.' },
  ]),
  snaps: open('snaps', [
    { say: 'The swamp is very quiet. Something in it is waiting.' },
    { who: 'snaps', say: 'Patience. Lunch always comes to those who wait… and here it is now…' },
    { act: 'stone', say: 'CHOMP! …CRACK!' },
    { who: 'snaps', mood: 'worried', say: 'That was not lunch. That was a rock. I think I chipped a tooth.' },
    { who: 'snaps', say: 'Somebody up the hill is serving stones.' },
    { who: 'snaps', mood: 'happy', say: 'I would like a word with the chef.' },
  ]),
  jinx: open('jinx', [
    { say: 'The old temple at sunset. Jinx is polishing her trophy. Again.' },
    { who: 'jinx', mood: 'happy', say: 'Still undefeated. Still gorgeous. It must be so hard to be anybody else.' },
    { act: 'stone', say: 'SMASH!' },
    { who: 'jinx', mood: 'worried', say: 'My. Trophy.' },
    { who: 'jinx', say: 'So there is somebody on that hill who thinks he can throw things at me and keep his winning record.' },
    { who: 'jinx', mood: 'happy', act: 'hop', say: 'Cute.' },
  ]),
  mossgrin: open('mossgrin', [
    { say: 'The top of the hill. It has been nine thousand years since anybody came to visit.' },
    { who: 'mossgrin', say: 'I STACK. THE STONES FALL DOWN THE HILL. I STACK AGAIN.' },
    { act: 'quake', say: 'Far below, small voices are shouting. They are arguing about who is winning.' },
    { who: 'mossgrin', say: 'THEY FOUND MY STONES. THEY MADE A GAME.' },
    { who: 'mossgrin', mood: 'happy', say: 'IT SOUNDS… FUN.' },
    { who: 'mossgrin', say: 'I WILL GO DOWN. I WILL ASK IF I MAY PLAY.' },
  ], 0),
};

// Halfway up, the hill talks back.
const halfway = (id, first, then) => ({ place: 'mossgrin', cast: { [id]: -44 }, props: 'eyes', lines: [
  { act: 'quake', say: 'Halfway up the hill, the ground begins to move.' },
  { who: 'mossgrin', act: 'eyes', hidden: true, say: 'WHO BREAKS MY STONES?' },
  { who: id, ...first }, { who: 'mossgrin', hidden: true, say: then[0] }, { who: id, ...then[1] },
] });
export const HALFWAY = {
  dozer: halfway('dozer', { say: 'Me. Hello. You are very loud.' }, ['I HAVE NOT SLEPT IN NINE THOUSAND YEARS.', { mood: 'worried', say: 'Oh, you poor thing.' }]),
  pip: halfway('pip', { mood: 'happy', act: 'hop', say: 'Pip does! P, I, P. Write it down, you will need it.' }, ['YOU ARE VERY SMALL.', { say: 'And you are very far away. For now.' }]),
  zuzu: halfway('zuzu', { mood: 'happy', act: 'hop', say: 'Me! And I juggled some of them. Do you have more?' }, ['I HAVE ALL OF THEM.', { mood: 'happy', say: 'Best. Hill. EVER!' }]),
  tango: halfway('tango', { say: 'Ah, a voice from the back row. Please hold your questions until after the show.' }, ['WHAT IS A SHOW?', { mood: 'worried', say: 'You… have never seen a show? Oh, this changes everything.' }]),
  boomer: halfway('boomer', { say: 'I am bringing one back, actually. Number three hundred and twelve.' }, ['NOBODY EVER BROUGHT ONE BACK.', { mood: 'happy', say: 'Well, I never forget to return things.' }]),
  prisma: halfway('prisma', { say: 'Nobody. There is nobody here. You are talking to a bush.' }, ['THE BUSH IS PINK.', { mood: 'worried', say: 'Hm. He is good.' }]),
  snaps: halfway('snaps', { say: 'I bit one. It was dry. It needed sauce.' }, ['YOU EAT STONES?', { mood: 'happy', say: 'I will try anything once.' }]),
  jinx: halfway('jinx', { say: 'I do. So far I have broken all of them, and four rivals.' }, ['I HAVE NEVER LOST.', { mood: 'happy', say: 'What a coincidence. Only one of us is about to change that.' }]),
  mossgrin: { place: 'jinx', cast: { mossgrin: 0 }, props: null, lines: [
    { say: 'Halfway down the hill, the birds have stopped running away.' },
    { who: 'mossgrin', say: 'THEY SAY I AM TOO BIG TO PLAY. THEN THEY PLAY.' },
    { who: 'mossgrin', mood: 'happy', say: 'ONE OF THEM WAVED.' },
  ] },
};

// At the top, before the last battle.
const top = (id, ...lines) => ({ place: 'mossgrin', cast: { [id]: -62, mossgrin: 44 }, props: 'summit', lines });
export const FACEOFF = {
  dozer: top('dozer', { act: 'quake', who: 'mossgrin', say: 'YOU CLIMBED ALL THIS WAY.' }, { who: 'dozer', say: 'It took a while. I stopped nineteen times.' }, { who: 'dozer', say: 'You broke my hammock. I came to ask for a new one.' }, { who: 'mossgrin', say: 'WIN, AND YOU MAY SLEEP ON ME.' }, { who: 'dozer', mood: 'happy', say: 'That is the nicest thing anybody has ever said to me.' }),
  pip: top('pip', { act: 'quake', who: 'mossgrin', say: 'WHERE ARE YOU? I CANNOT SEE YOU.' }, { who: 'pip', act: 'hop', say: 'Down here! No, further down!' }, { who: 'mossgrin', say: 'YOU ARE THE ONE WHO SHOUTED.' }, { who: 'pip', mood: 'happy', act: 'hop', say: 'And you are the one who is about to hear my song. The WHOLE song.' }),
  zuzu: top('zuzu', { act: 'quake', who: 'mossgrin', say: 'STAND STILL.' }, { who: 'zuzu', mood: 'happy', act: 'hop', say: 'No! Never! What is your name? Are you all one rock? Can I climb you?' }, { who: 'mossgrin', say: 'NOBODY HAS EVER ASKED ME A QUESTION.' }, { who: 'zuzu', mood: 'happy', act: 'hop', say: 'I have a hundred more! Beat me and I will stop!' }),
  tango: top('tango', { act: 'quake', who: 'mossgrin', say: 'IS THIS THE SHOW?' }, { who: 'tango', say: 'This is the finale, darling. You are my co-star.' }, { who: 'mossgrin', say: 'WHAT DO I DO?' }, { who: 'tango', mood: 'happy', act: 'hop', say: 'Try your best, lose beautifully, and bow when I bow.' }),
  boomer: top('boomer', { act: 'quake', who: 'mossgrin', say: 'YOU CARRIED IT ALL THE WAY.' }, { who: 'boomer', say: 'You dropped it. Also three more on the path. I made a list.' }, { who: 'mossgrin', say: 'KEEP THEM. PLAY.' }, { who: 'boomer', mood: 'happy', say: 'Now that is an offer I will not forget.' }),
  prisma: top('prisma', { act: 'quake', who: 'mossgrin', say: 'I SEE YOU.' }, { who: 'prisma', mood: 'worried', say: 'Nobody sees me. Unless…' }, { who: 'prisma', say: 'Unless you have been looking down at us for a very long time.' }, { who: 'mossgrin', say: 'NINE THOUSAND YEARS.' }, { who: 'prisma', mood: 'happy', say: 'Then hold still. I have never painted anybody who was paying attention.' }),
  snaps: top('snaps', { act: 'quake', who: 'mossgrin', say: 'ARE YOU HERE TO EAT ME?' }, { who: 'snaps', say: 'I considered it. You would take weeks.' }, { who: 'mossgrin', say: 'I HAVE WEEKS.' }, { who: 'snaps', mood: 'happy', say: 'I like you. I will still win. Then we are having dinner.' }),
  jinx: top('jinx', { act: 'quake', who: 'mossgrin', say: 'EVERY STONE YOU BROKE WAS MINE.' }, { who: 'jinx', say: 'And that trophy was mine. So we both know how it feels.' }, { who: 'mossgrin', say: 'NOBODY HAS EVER BEATEN ME.' }, { who: 'jinx', say: 'Has anybody ever tried?' }, { who: 'mossgrin', mood: 'worried', say: '…NO.' }, { who: 'jinx', mood: 'happy', say: 'Then today is your lucky day. You get to lose to the best.' }),
  mossgrin: { place: 'mossgrin', cast: { mossgrin: -52 }, twin: 52, props: 'summit', lines: [
    { act: 'quake', say: 'Back at the top, somebody is already waiting. He looks familiar.' },
    { who: 'mossgrin', say: 'IT IS ME. FROM WHEN I ONLY STACKED ALONE.' },
    { who: 'mossgrin', mood: 'happy', say: 'I HAVE FRIENDS TO GET BACK TO. LET US BE QUICK.' },
  ] },
};

// After a battle with them: [when they lost to you, when they beat you].
export const LAST_WORDS = {
  dozer: ['Finally. I can lie down.', 'Did I win? I had my eyes closed.'],
  pip: ['I let you win! From up close!', 'RIBBIT! That means “told you”!'],
  zuzu: ['Again! Again! Best of a hundred!', 'I won! Wait, what were we doing?'],
  tango: ['A tragic ending. The crowd will love it.', 'Please, no flowers. Fine, a few flowers.'],
  boomer: ['Well played. I will remember this one.', 'I have seen that move before. In March.'],
  prisma: ['How did you even see me?', 'You were looking the wrong way.'],
  snaps: ['I can wait for a rematch. I am good at waiting.', 'Delicious.'],
  jinx: ['That did not count. I was posing.', 'Undefeated. Say it with me.'],
  mossgrin: ['…AGAIN?', 'STAY. PLAY MORE.'],
};
