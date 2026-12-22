// The three regions of the world. A level names one with "region", and takes its
// sky, light, ground, plants and backdrop from it. Creatures are named level by
// level, from the region's own.
export const REGIONS = {
  downs: {
    name: 'Clover Downs',
    sky: ['#8fcbe6', '#cfeaea', '#f8ead0'],
    sun: '#fff1c4', glow: '255,236,180', orb: { x: -0.3, y: -0.3 },
    cloud: 'rgba(255,250,240,0.85)',
    far: '#b7cbd4', mid: '#92b8ab', bush: '#7aa797',
    pine: ['#5f8a80', '#557c76'], crown: ['#6a968a', '#86ae9f'],
    soil: ['#7a534a', '#5b3f46', '#3a2b3b'],
    grass: ['#a3c462', '#4f6b3f', '#6f9a45'],
    pebble: ['#8b6a62', '#a78579'],
    litter: { kind: 'clover', colors: ['#c4dd7f', '#e9f2b8'] },
    plants: [['grass', 5], ['daisy', 2], ['bluebell', 2]],
    backdrop: 'downs',
    creatures: ['puffkin', 'gawp', 'trundle'],
  },
  ember: {
    name: 'Emberwood',
    sky: ['#8a5a7e', '#e58c62', '#ffd28a'],
    sun: '#ffe3a0', glow: '255,160,90', orb: { x: 0.28, y: -0.14 },
    cloud: 'rgba(255,196,160,0.6)',
    far: '#c07a68', mid: '#94545a', bush: '#7e4450',
    pine: ['#5e3446', '#512d40'], crown: ['#b35a3c', '#d98a42'],
    soil: ['#6b3a34', '#4c2a31', '#2c1b29'],
    grass: ['#d99a43', '#7a4330', '#a86a2e'],
    pebble: ['#7d4f48', '#a06c5c'],
    litter: { kind: 'leaves', colors: ['#c8482f', '#f0bb4c', '#9c3b35'] },
    plants: [['grass', 3], ['fern', 3], ['aster', 2], ['seedhead', 2]],
    backdrop: 'forest',
    creatures: ['nib', 'hoot', 'rollo'],
  },
  moon: {
    name: 'Moonfen',
    sky: ['#121a3c', '#28366a', '#4f6696'],
    sun: '#f2f0ff', glow: '190,205,255', orb: { x: 0.3, y: -0.33 },
    cloud: 'rgba(150,165,220,0.28)',
    far: '#44568a', mid: '#2f3f6e', bush: '#28375f',
    pine: ['#1f2c52', '#1a2546'], crown: ['#2c3d6c', '#3b5284'],
    soil: ['#323a5c', '#232844', '#12152a'],
    grass: ['#5fb3a8', '#1f4152', '#3d8486'],
    pebble: ['#4b557e', '#6d79a8'],
    litter: { kind: 'sparks', colors: ['#9ff0e0', '#d9c6ff'] },
    plants: [['grass', 3], ['lampbloom', 2], ['cattail', 2], ['frond', 2]],
    backdrop: 'crags',
    halo: '170,215,255', // the light a jelly carries at night
    creatures: ['glim', 'moth', 'bogle'],
  },
};

export const themeOf = (level) => REGIONS[level.region] ?? REGIONS.downs;
