// Jungle: the four blocks as 16 x 16 pixel art. Order matters: it is the color number used by the engine.
// face: 14 x 12 letters, looked up in key ('.' shows the block's own color).
// scared and happy only list the rows that change: { row: 'letters' }.
export const PALETTE = [
  { base: '#e5473f', dark: '#a92530', light: '#ff8272' }, // red, gorilla
  { base: '#2f86e8', dark: '#1a55ae', light: '#79bbff' }, // blue, bird
  { base: '#f7c52b', dark: '#c98a10', light: '#ffe788' }, // yellow, snake
  { base: '#3fae49', dark: '#22742f', light: '#8adf7d' }, // green, frog
];

export const FACES = [
  { // gorilla
    key: { k: '#3b2534', s: '#dcae98', w: '#ffffff', b: '#1c1420', m: '#7a2432' },
    face: ['....kkkkkk....', '..kkkkkkkkkk..', '..kkkkkkkkkk..', '.kkssskkssskk.', 'skkswbsswbskks', 'skkswbsswbskks', '.kksssssssskk.', '.kksskssksskk.', '.kssssssssssk.', '.kskssssssksk.', '..kskkkkkksk..', '...kkkkkkkk...'],
    scared: { 3: '.kkwwwsswwwkk.', 4: 'skkwbwsswbwkks', 5: 'skkwwwsswwwkks', 9: '.kssskkkksssk.', 10: '..kskmmmmksk..' },
    happy: { 4: 'skksbssssbskks', 5: 'skkbsbssbsbkks', 9: '.kswwwwwwwwsk.', 10: '..ksmmmmmmsk..' },
  },
  { // bird
    key: { w: '#eef7ff', b: '#1c1420', o: '#f59a2c', p: '#b9590c', k: '#ffb3a8', m: '#8a2438' },
    face: ['......ww.w....', '.....wwww.....', '...wwwwwwww...', '..wwwwwwwwww..', '.wwbbwwwwbbww.', '.wwbbwwwwbbww.', '.wwwwwoowwwww.', '.wkwwoooowwkw.', '.wkwoooooowkw.', '..wwwppppwww..', '..wwwwppwwww..', '...wwwwwwww...'],
    scared: { 3: '..wwbbwwbbww..', 4: '.wwbwwbbwwbww.', 5: '.wwbwwbbwwbww.', 6: '.wwwbboobbwww.', 9: '..wwpmmmmpww..', 10: '..wwwppppwww..' },
    happy: { 4: '.wwwbwwwwbwww.', 5: '.wwbwbwwbwbww.', 9: '..wwpmmmmpww..', 10: '..wwwppppwww..' },
  },
  { // snake
    key: { u: '#7a4a9c', v: '#b98ad6', y: '#fff3a3', b: '#1c1420', n: '#3e2057', r: '#d62f45' },
    face: ['....uuuuuu....', '..uuuuvvuuuu..', '.uuvuuvvuuvuu.', '.uuuuuuuuuuuu.', '.uybyuuuuybyu.', '.uybyuuuuybyu.', '.uybyuuuuybyu.', '.uuuuuuuuuuuu.', '..uuunuunuuu..', '...unuuuunu...', '....unnnnu....', '......rr......'],
    scared: { 3: '.uyyyuuuuyyyu.', 4: '.uyyyuuuuyyyu.', 5: '.uybyuuuuybyu.', 6: '.uyyyuuuuyyyu.', 9: '...uunnnnuu...', 10: '....unrrnu....' },
    happy: { 4: '.uuyuuuuuuyuu.', 5: '.uyuyuuuuyuyu.', 6: '.uuuuuuuuuuuu.', 9: '...unnnnnnu...', 10: '....unrrnu....' },
  },
  { // frog
    key: { g: '#c4f2a0', w: '#ffffff', b: '#1c1420', n: '#1d6429', p: '#f7a7a0', m: '#a83248' },
    face: ['..www....www..', '.gwwwg..gwwwg.', '.gwbbg..gwbbg.', '.gwbbg..gwbbg.', '.gggggggggggg.', '.ggggnggngggg.', '.gggggggggggg.', 'gppggggggggppg', 'ggnggggggggngg', 'gggnnggggnnggg', '.ggggnnnngggg.', '...gggggggg...'],
    scared: { 2: '.gwbwg..gwbwg.', 3: '.gwwwg..gwwwg.', 8: 'ggggnnnnnngggg', 9: 'gggnmmmmmmnggg', 10: '.gggnnnnnnggg.' },
    happy: { 0: '..ggg....ggg..', 1: '.ggggg..ggggg.', 2: '.ggbgg..ggbgg.', 3: '.gbgbg..gbgbg.', 8: 'ggnnnnnnnnnngg', 9: 'gggnmmmmmmnggg', 10: '.gggnnnnnnggg.' },
  },
];

// Stone: base, shade, light, crack.
export const STONE = ['#98a1ae', '#59616e', '#c3cad4', '#6b7381'];
