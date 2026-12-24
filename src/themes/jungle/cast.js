// Jungle: the cast. Plain data with no graphics, so the server can use it too.
// ability: what fills its meter fires, see ABILITY_* in src/core/config.js and src/shared/abilities.js.
// theme: sky top/bottom, sun, far and near scenery, ground, leaves, board frame, board inside.
export const PLAYABLE = [
  { id: 'dozer', ability: 'nap', name: 'Dozer', animal: 'Sloth', shout: 'Yaaawn!', bio: 'Slow to start. Slower to panic.', line: 'Wake me when you are losing.',
    key: -3, theme: { kind: 'vines', sky: ['#7f73b8', '#f3d9e6'], sun: '#fff0f4', far: '#b3a1cc', near: '#7f9a72', ground: '#5d7a55', leaf: ['#5c7d4e', '#43613a'], frame: ['#d1b182', '#76582f'], well: ['#231f33', '#2d2842'] } },
  { id: 'pip', ability: 'sticky', name: 'Pip', animal: 'Tree frog', shout: 'Ribbit!', bio: 'Small frog. Enormous confidence.', line: 'Hop to it! I am already ahead.',
    key: 0, theme: { kind: 'pond', sky: ['#1aa6a4', '#a5e3c4'], sun: '#fff3c9', far: '#6cc9a8', near: '#3aa787', ground: '#2f9fb0', leaf: ['#0f7a5c', '#0a5e49'], frame: ['#7ddb55', '#2f7d22'], well: ['#0b2b33', '#10363f'] } },
  { id: 'zuzu', ability: 'tricky', name: 'Zuzu', animal: 'Lemur', shout: 'Hee-hee!', bio: 'Cannot sit still. Will not try.', line: 'Catch me! You cannot. Nobody can!',
    key: 2, theme: { kind: 'baobab', sky: ['#df5f2c', '#ffe28a'], sun: '#fff4c0', far: '#e0953f', near: '#a3562a', ground: '#8a5a24', leaf: ['#8a7a1f', '#655812'], frame: ['#f7d648', '#a07a10'], well: ['#2a1a12', '#352218'] } },
  { id: 'tango', ability: 'flap', name: 'Tango', animal: 'Toucan', shout: 'Krraw!', bio: 'All beak, and it backs it up.', line: 'Front row seats for my big finish!',
    key: 5, theme: { kind: 'canopy', sky: ['#2b8fe0', '#c8eeff'], sun: '#fff7c8', far: '#79c4b4', near: '#3f9a5a', ground: '#2a7746', leaf: ['#1f7d3f', '#145c2e'], frame: ['#ff8a3c', '#b3450c'], well: ['#0d2238', '#12304b'] } },
  { id: 'boomer', ability: 'forget', name: 'Boomer', animal: 'Elephant', shout: 'Barooo!', bio: 'Never forgets a chain.', line: 'Mind your toes. I am coming through.',
    key: -5, theme: { kind: 'falls', sky: ['#2f6fb0', '#d3f0ee'], sun: '#ffffff', far: '#7fa9c4', near: '#4a7d94', ground: '#3b8fb5', leaf: ['#2a7a6a', '#1c5a50'], frame: ['#a9c8ea', '#4a6a94'], well: ['#101f38', '#172a4a'] } },
  { id: 'prisma', ability: 'chameleon', name: 'Prisma', animal: 'Chameleon', shout: 'Thwip!', bio: 'You never see the combo coming.', line: 'Look closely. Too late.',
    key: 3, theme: { kind: 'flowers', sky: ['#5a2a9c', '#ff8fc8'], sun: '#ffd9f0', far: '#9a4fc0', near: '#6a2f98', ground: '#45206e', leaf: ['#c2387f', '#8c2266'], frame: ['#f07ad2', '#8c2a78'], well: ['#1f1033', '#291643'] } },
  { id: 'snaps', ability: 'roll', name: 'Snaps', animal: 'Crocodile', shout: 'Chomp!', bio: 'Patient. Then very much not.', line: 'Come a little closer to the water.',
    key: -2, theme: { kind: 'swamp', sky: ['#16352f', '#93b04e'], sun: '#eef4b8', far: '#3f6340', near: '#27452f', ground: '#37542a', leaf: ['#2f5a2a', '#1d3d1d'], frame: ['#a8b84a', '#4f5a18'], well: ['#101c14', '#17281c'] } },
  { id: 'jinx', ability: 'roar', name: 'Jinx', animal: 'Jaguar', shout: 'Rrraow!', bio: 'Undefeated, and happy to say so.', line: 'You made it this far? Cute.',
    key: -4, theme: { kind: 'temple', sky: ['#7a2048', '#ff9a4a'], sun: '#ffe08a', far: '#b8434e', near: '#7c2a4a', ground: '#4a1c3a', leaf: ['#5c1f45', '#3d1433'], frame: ['#ffb83d', '#a35a12'], well: ['#2a1026', '#351631'] } },
];
export const BOSS = { id: 'mossgrin', name: 'Mossgrin', animal: 'Stone idol', shout: 'CRUMBLE!', bio: 'The stones were his all along.', line: 'EVERY STONE YOU BROKE WAS MINE.',
  key: -4, theme: { kind: 'idol', sky: ['#0c0a14', '#4a2440'], sun: '#ff5a3a', far: '#2e2540', near: '#1c1728', ground: '#120f1c', leaf: ['#2c4a34', '#1b3022'], frame: ['#98a1ae', '#434954'], well: ['#0d0b13', '#15121e'] } };

