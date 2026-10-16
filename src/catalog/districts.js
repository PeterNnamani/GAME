/** Eight metropolitan districts — design catalogue for Open World / Operations. */

export const DISTRICTS = [
  {
    id: 'meridian-downtown',
    name: 'Meridian Downtown',
    visual: 'Skyscrapers, offices, hotels, financial district.',
    activities: ['VIP missions', 'investigations', 'pursuits', 'urban combat'],
    status: 'planned',
  },
  {
    id: 'old-quarter',
    name: 'Old Quarter',
    visual: 'Dense streets, markets, narrow alleys, apartments.',
    activities: ['search missions', 'suspect encounters', 'street-level operations'],
    status: 'playable',
    note: 'First playable district for the vertical slice.',
  },
  {
    id: 'ironworks',
    name: 'Ironworks Industrial Zone',
    visual: 'Factories, warehouses, freight yards.',
    activities: ['compound raids', 'contraband investigations', 'industrial combat'],
    status: 'scaffold',
  },
  {
    id: 'blackwater-port',
    name: 'Blackwater Port',
    visual: 'Docks, container yards, cargo terminals.',
    activities: ['convoy interception', 'intelligence recovery', 'port operations'],
    status: 'scaffold',
  },
  {
    id: 'crown-heights',
    name: 'Crown Heights',
    visual: 'Residential streets, luxury homes, gated estates.',
    activities: ['suspect investigations', 'protection missions', 'property searches'],
    status: 'planned',
  },
  {
    id: 'redline',
    name: 'Redline District',
    visual: 'Garages, vehicle shops, highways, service stations.',
    activities: ['vehicle missions', 'driving challenges', 'pursuits'],
    status: 'planned',
  },
  {
    id: 'frontier',
    name: 'Frontier Outskirts',
    visual: 'Highways, farmland, rural settlements, hills.',
    activities: ['convoy protection', 'rescue operations', 'long-distance missions'],
    status: 'planned',
  },
  {
    id: 'sentinel-base',
    name: 'Sentinel Military Base',
    visual: 'Hangars, barracks, training grounds, vehicle depots.',
    activities: ['training', 'equipment selection', 'campaign briefings', 'military operations'],
    status: 'planned',
  },
];

export function getDistrict(id) {
  return DISTRICTS.find((d) => d.id === id) || null;
}
