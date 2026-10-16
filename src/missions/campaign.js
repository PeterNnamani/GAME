/** Campaign: The Fall of Black Meridian — chapter catalogue with unlock order. */

export const CAMPAIGN_TITLE = 'The Fall of Black Meridian';
export const CAMPAIGN_TAGLINE =
  'A joint task force hunts a criminal network that has infiltrated the city’s transport, security, and commerce.';

export const CAMPAIGN_CHAPTERS = [
  {
    id: 'ch1-first-contact',
    chapter: 1,
    title: 'First Contact',
    story: 'The player arrives in a city experiencing escalating violence.',
    gameplay: 'Tutorial, shooting, movement, and first mission.',
    district: 'sentinel-base',
    unlocksAt: 1,
    status: 'playable',
    rewards: { xp: 520, cash: 1800, cp: 30 },
    lesson: 'Move, aim, and clear the first contact drill before the streets open.',
  },
  {
    id: 'ch2-broken-streets',
    chapter: 2,
    title: 'Broken Streets',
    story: 'A neighbourhood falls under cartel influence.',
    gameplay: 'Urban combat and civilian evacuation.',
    district: 'old-quarter',
    unlocksAt: 2,
    status: 'scaffold',
    rewards: { xp: 600, cash: 2200, cp: 36 },
  },
  {
    id: 'ch3-missing-evidence',
    chapter: 3,
    title: 'Missing Evidence',
    story: 'An intelligence officer disappears.',
    gameplay: 'Investigation and evidence collection.',
    district: 'old-quarter',
    unlocksAt: 3,
    status: 'planned',
    rewards: { xp: 640, cash: 2400, cp: 40 },
  },
  {
    id: 'ch4-safehouse',
    chapter: 4,
    title: 'The Safehouse',
    story: 'The task force identifies a hidden cartel location.',
    gameplay: 'Infiltration and close-quarters combat.',
    district: 'crown-heights',
    unlocksAt: 4,
    status: 'planned',
    rewards: { xp: 700, cash: 2800, cp: 44 },
  },
  {
    id: 'ch5-black-convoy',
    chapter: 5,
    title: 'Black Convoy',
    story: 'A convoy carrying mission-critical information moves through the city.',
    gameplay: 'Driving, interception, and pursuit.',
    district: 'redline',
    unlocksAt: 5,
    status: 'planned',
    rewards: { xp: 760, cash: 3000, cp: 48 },
  },
  {
    id: 'ch6-informant',
    chapter: 6,
    title: 'The Informant',
    story: 'A source offers information but is in danger.',
    gameplay: 'Rescue and escort mission.',
    district: 'meridian-downtown',
    unlocksAt: 6,
    status: 'planned',
    rewards: { xp: 800, cash: 3200, cp: 50 },
  },
  {
    id: 'ch7-inside-network',
    chapter: 7,
    title: 'Inside the Network',
    story: 'The player uncovers connections between rival factions.',
    gameplay: 'Stealth, investigation, and tactical combat.',
    district: 'blackwater-port',
    unlocksAt: 7,
    status: 'planned',
    rewards: { xp: 860, cash: 3400, cp: 54 },
  },
  {
    id: 'ch8-city-siege',
    chapter: 8,
    title: 'City Under Siege',
    story: 'Multiple districts become contested.',
    gameplay: 'Large-scale urban operation.',
    district: 'meridian-downtown',
    unlocksAt: 8,
    status: 'planned',
    rewards: { xp: 920, cash: 3800, cp: 58 },
  },
  {
    id: 'ch9-betrayal',
    chapter: 9,
    title: 'The Betrayal',
    story: 'A trusted character’s loyalties come into question.',
    gameplay: 'Story choices and branching objectives.',
    district: 'ironworks',
    unlocksAt: 9,
    status: 'planned',
    rewards: { xp: 980, cash: 4000, cp: 62 },
  },
  {
    id: 'ch10-underworld',
    chapter: 10,
    title: 'Underworld',
    story: 'The player confronts the organisation’s leadership.',
    gameplay: 'Multi-stage finale with consequences from earlier missions.',
    district: 'blackwater-port',
    unlocksAt: 10,
    status: 'planned',
    rewards: { xp: 1200, cash: 5000, cp: 80 },
  },
];

export function getChapter(id) {
  return CAMPAIGN_CHAPTERS.find((c) => c.id === id) || null;
}

export function chapterUnlocked(chapter, campaignProgress = 1) {
  return chapter.unlocksAt <= campaignProgress;
}
