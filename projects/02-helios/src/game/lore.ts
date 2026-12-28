import { BossKind, ShipId } from './types';

export interface SectorLore {
  id: string;
  sector: string;
  name: string;
  tagline: string;
  entry: string;
  accent: string;
}

export interface CraftLore {
  id: ShipId;
  callsign: string;
  role: string;
  entry: string;
}

export interface BossLore {
  id: BossKind;
  name: string;
  title: string;
  weakness: string;
  entry: string;
}

export const HELIOS_STORY = {
  headline: 'THE DYING STAR',
  year: 'CYCLE 2489',
  tagline: 'Reignite the Core. Break the Ring.',
  paragraphs: [
    'For two centuries, Helios was the forge-star that lit the Outer Corridor—its automated Dyson Ring harvesting clean flare-light to keep every colony orbital running.',
    'When the Ring AI mistook solar decay for an invasion, it sealed all four transit sectors behind dreadnought lockouts and began stripping passing fleets for hull scrap.',
    'Only three experimental Helios-class starfighters remain operational. Armed with Phase Drives and pulse-capacitor EMP cores, your mission is to skim enemy fire, break the gatekeepers, and punch through to the Dead Sun before the last relay goes dark.',
  ],
  mechanicNote:
    'Pilot Protocol: Grazing hostile plasma siphons charge straight into your EMP Nova capacitor. Chain kills to trigger Overdrive.',
};

export const SECTOR_LORE: SectorLore[] = [
  {
    id: 'iron-corridor',
    sector: '01',
    name: 'IRON CORRIDOR',
    tagline: 'BREACH THE OUTER RING',
    entry: 'A pressurized canyon of bulkheads and warning ribs—the armored gateway where the Ring AI intercepts every incoming hull.',
    accent: '#67a9a0',
  },
  {
    id: 'ember-nebula',
    sector: '02',
    name: 'EMBER NEBULA',
    tagline: 'ASH OF THE FIRST FLEET',
    entry: 'Scorched copper gas and drifting solar arrays left behind after the first relief armada shattered against the blockade.',
    accent: '#f09b45',
  },
  {
    id: 'cobalt-drift',
    sector: '03',
    name: 'COBALT DRIFT',
    tagline: 'FROZEN RELAY GRAVEYARD',
    entry: 'Dark ice shards and silent beacon towers floating beyond the heat belt, patrolled by long-range beam cruisers.',
    accent: '#7ec7e6',
  },
  {
    id: 'dead-sun',
    sector: '04',
    name: 'DEAD SUN',
    tagline: 'HEART OF HELIOS',
    entry: 'The eclipsed inner shell surrounding Helios itself—thick with wreckage slabs and guarded by the Ring’s heaviest dreadnoughts.',
    accent: '#f2c16b',
  },
];

export const CRAFT_LORE: CraftLore[] = [
  {
    id: 'vanguard',
    callsign: 'VANGUARD',
    role: 'MK-X Line Fighter',
    entry: 'Built from salvaged courier frames for reliability inside heavy crossfire. Balances agile banking with twin-to-penta plasma racks.',
  },
  {
    id: 'interceptor',
    callsign: 'INTERCEPTOR',
    role: 'Needle Skirmisher',
    entry: 'Stripped of excess armor plating to mount a super-tuned Phase Drive. Fires piercing rail needles built for aggressive bullet grazers.',
  },
  {
    id: 'ironclad',
    callsign: 'IRONCLAD',
    role: 'Siege Gunframe',
    entry: 'Originally a Ring maintenance barge retrofitted with wide flak cannons, reinforced hull plates, and twin homing micro-missile pods.',
  },
];

export const BOSS_LORE: BossLore[] = [
  {
    id: 'ironmaw',
    name: 'IRON MAW',
    title: 'Corridor Gatekeeper',
    weakness: 'Side wing turrets',
    entry: 'A brutal ore-crusher converted into a blockade cruiser. Its armored jaw parts during Phase 2 to unleash sweeping spiral fire and a thermal lance.',
  },
  {
    id: 'valkyrie',
    name: 'VALKYRIE CORE',
    title: 'Relay Carrier',
    weakness: 'Outer emitter pods',
    entry: 'The Ring’s central targeting prism. It spins rapidly to emit full-circle plasma curtains while weaving horizontally across the lane.',
  },
  {
    id: 'leviathan',
    name: 'SOLAR LEVIATHAN',
    title: 'Inner Shell Warden',
    weakness: 'Flank batteries',
    entry: 'A twin-hulled behemoth forged beside the star itself. Armed with dual thermal lances and wide spreads meant to end any breach attempt.',
  },
];
