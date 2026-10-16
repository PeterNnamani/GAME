/** Vehicle categories and starter handling profiles for the vertical slice. */

export const VEHICLE_CATEGORY_DEFS = [
  { id: 'civilian', label: 'Civilian Cars', purpose: 'General transportation and city exploration.' },
  { id: 'performance', label: 'Performance Cars', purpose: 'High-speed driving and vehicle challenges.' },
  { id: 'suv', label: 'SUVs', purpose: 'Urban travel and rough terrain.' },
  { id: 'military', label: 'Military Transport', purpose: 'Squad movement and military missions.' },
  { id: 'utility', label: 'Utility Vehicles', purpose: 'Transport, delivery, and mission objectives.' },
  { id: 'motorcycle', label: 'Motorcycles', purpose: 'Agile transportation.' },
  { id: 'helicopter', label: 'Helicopters', purpose: 'Selected missions and advanced traversal.' },
  { id: 'heavy', label: 'Heavy Vehicles', purpose: 'Specialised operations and convoy missions.' },
];

/** Starter pair: one civilian sedan + one military transport with distinct handling. */
export const STARTER_VEHICLES = {
  civic_sedan: {
    id: 'civic_sedan',
    name: 'MERIDIAN SEDAN',
    className: 'Sedan',
    category: 'civilian',
    grade: 'C',
    unlock: 1,
    slice: true,
    speed: 68,
    armor: 48,
    handling: 72,
    accel: 62,
    braking: 70,
    speedStat: 6.5,
    accelStat: 6.0,
    handlingStat: 7.0,
    brakingStat: 6.8,
    durabilityStat: 6.5,
    seats: '4 Seater',
    engine: 'I4 – 2.0L',
    topSpeed: '190 km/h',
    tagline: 'Quiet. Reliable. Everywhere.',
    color: '#3a4048',
    accent: '#c8d0d8',
    blurb: 'Everyday civilian sedan for Old Quarter patrols and street exploration. Soft suspension, predictable understeer.',
    handlingProfile: {
      maxSpeed: 18,
      accel: 9.5,
      brake: 14,
      turnRate: 1.55,
      drag: 1.8,
      handbrakeGrip: 0.55,
    },
  },
  sentinel_carrier: {
    id: 'sentinel_carrier',
    name: 'SENTINEL CARRIER',
    className: 'Military Transport',
    category: 'military',
    grade: 'A',
    unlock: 1,
    slice: true,
    speed: 52,
    armor: 94,
    handling: 42,
    accel: 48,
    braking: 58,
    speedStat: 5.0,
    accelStat: 4.6,
    handlingStat: 4.2,
    brakingStat: 5.6,
    durabilityStat: 9.4,
    seats: '6 Seater',
    engine: 'Diesel Twin-Turbo – 6.7L',
    topSpeed: '140 km/h',
    tagline: 'Armor. Squad. Mission.',
    color: '#2a3328',
    accent: '#6b8f5e',
    blurb: 'Armoured troop carrier for operations and convoy escorts. Heavy braking, slow turn-in, shrugs light fire.',
    handlingProfile: {
      maxSpeed: 13,
      accel: 6.2,
      brake: 11,
      turnRate: 0.95,
      drag: 2.4,
      handbrakeGrip: 0.35,
    },
  },
};

export function getStarterHandling(vehicleId) {
  const v = STARTER_VEHICLES[vehicleId];
  return v?.handlingProfile || null;
}
