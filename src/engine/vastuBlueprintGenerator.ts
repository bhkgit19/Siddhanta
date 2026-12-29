import type { VastuMarkerInput } from '../shared/types.ts';

// ============================================================================
// CUSTOM VASTU BLUEPRINT GENERATOR
//
// Generates crisp, geometrically bounded architectural room layouts and
// matching Vastu markers for:
//   - 1 to 6 bedrooms (1BHK–6BHK)
//   - 1 to 4 floors (Ground through 3rd Floor)
//   - 3 switchable layout styles (Classic Vastu, Open Courtyard, Linear Duplex)
//
// All coordinates are normalized [0..1] inside the calibrated floor-plan frame.
// ============================================================================

export type BlueprintLayoutId = 'classic_vastu' | 'open_courtyard' | 'linear_duplex';

export interface BlueprintLayoutMeta {
  id: BlueprintLayoutId;
  index: number;
  label: string;
  subtitle: string;
}

export const BLUEPRINT_LAYOUTS: BlueprintLayoutMeta[] = [
  {
    id: 'classic_vastu',
    index: 0,
    label: 'Classic Vastu',
    subtitle: 'NE Pooja/Living · SE Kitchen · SW Master · NW Guest',
  },
  {
    id: 'open_courtyard',
    index: 1,
    label: 'Open Courtyard',
    subtitle: 'Clear central Brahmasthana lobby · East dining & light',
  },
  {
    id: 'linear_duplex',
    index: 2,
    label: 'Linear Duplex',
    subtitle: 'Front reception strip · Rear private bedroom wing · Side utility',
  },
];

export interface BlueprintRoomRect {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: 'room' | 'wet' | 'open' | 'stair' | 'sacred';
  doorWall?: 'top' | 'bottom' | 'left' | 'right';
  windowWall?: 'top' | 'bottom' | 'left' | 'right';
}

export interface GeneratedFloorPlan {
  floorIndex: number; // 0 = Ground, 1 = 1st, 2 = 2nd, 3 = 3rd
  floorName: string;
  shortLabel: string;
  rooms: BlueprintRoomRect[];
  markers: VastuMarkerInput[];
}

export interface CustomBlueprintConfig {
  bedrooms: number; // 1..6
  floors: number; // 1..4
  layoutId: BlueprintLayoutId;
}

export function floorDisplayName(floorIndex: number): { name: string; short: string } {
  if (floorIndex === 0) return { name: 'Ground Floor', short: 'G' };
  if (floorIndex === 1) return { name: '1st Floor', short: '1F' };
  if (floorIndex === 2) return { name: '2nd Floor', short: '2F' };
  return { name: '3rd Floor', short: '3F' };
}

export function nextBlueprintLayoutId(current: BlueprintLayoutId): BlueprintLayoutId {
  const idx = BLUEPRINT_LAYOUTS.findIndex((l) => l.id === current);
  return BLUEPRINT_LAYOUTS[(idx + 1) % BLUEPRINT_LAYOUTS.length].id;
}

function clamp01(v: number): number {
  return Number(Math.max(0.04, Math.min(0.96, v)).toFixed(3));
}

/**
 * Distributes `totalBedrooms` across `totalFloors` floors cleanly:
 * Ground floor holds 1 bedroom minimum (usually Master or Guest suite on multi-floor),
 * remaining bedrooms spread evenly upward while preserving Master on Ground/1st.
 */
function allocateBedroomsPerFloor(totalBedrooms: number, totalFloors: number): number[] {
  const counts = Array.from({ length: totalFloors }, () => 0);
  if (totalFloors === 1) {
    counts[0] = totalBedrooms;
    return counts;
  }
  // Ensure at least 1 bedroom on Ground Floor when >= 2 bedrooms or 1 bedroom total
  let remaining = totalBedrooms;
  counts[0] = 1;
  remaining -= 1;

  // Fill upper floors round-robin (starting at 1st floor) so upper levels feel balanced
  let cursor = 1;
  while (remaining > 0) {
    counts[cursor] += 1;
    remaining -= 1;
    cursor = cursor + 1 >= totalFloors ? 0 : cursor + 1;
  }
  return counts;
}

/**
 * Builds crisp room rectangles and matching Vastu markers for one floor
 * according to the selected layout variant.
 */
function buildSingleFloorPlan(params: {
  floorIndex: number;
  totalFloors: number;
  bedroomsOnFloor: number;
  bedroomStartNumber: number;
  layoutId: BlueprintLayoutId;
}): GeneratedFloorPlan {
  const { floorIndex, totalFloors, bedroomsOnFloor, bedroomStartNumber, layoutId } = params;
  const isGround = floorIndex === 0;
  const isTop = floorIndex === totalFloors - 1;
  const isMultiFloor = totalFloors > 1;
  const { name: floorName, short: shortLabel } = floorDisplayName(floorIndex);

  const rooms: BlueprintRoomRect[] = [];
  const markers: VastuMarkerInput[] = [];
  const pfx = `cb_f${floorIndex}_${layoutId}`;

  const addMarker = (
    idSuffix: string,
    type: VastuMarkerInput['type'],
    label: string,
    x: number,
    y: number,
  ) => {
    markers.push({
      id: `${pfx}_${idSuffix}`,
      type,
      label,
      x: clamp01(x),
      y: clamp01(y),
    });
  };

  // Layout 1: CLASSIC VASTU FLOW
  if (layoutId === 'classic_vastu') {
    if (isGround) {
      // North strip: Guest/Entry/Living/Pooja
      rooms.push({
        id: `${pfx}_living`,
        label: 'LIVING & FOYER',
        x: 0.34,
        y: 0,
        w: 0.4,
        h: 0.36,
        kind: 'room',
        doorWall: 'top',
      });
      rooms.push({
        id: `${pfx}_pooja`,
        label: 'POOJA / MED',
        x: 0.74,
        y: 0,
        w: 0.26,
        h: 0.28,
        kind: 'sacred',
        windowWall: 'right',
      });
      rooms.push({
        id: `${pfx}_dining`,
        label: 'DINING / BALC',
        x: 0.66,
        y: 0.36,
        w: 0.34,
        h: 0.26,
        kind: 'open',
        windowWall: 'right',
      });
      rooms.push({
        id: `${pfx}_kitchen`,
        label: 'KITCHEN (SE)',
        x: 0.64,
        y: 0.62,
        w: 0.36,
        h: 0.38,
        kind: 'room',
        windowWall: 'bottom',
      });
      rooms.push({
        id: `${pfx}_bath`,
        label: 'BATH (WNW)',
        x: 0,
        y: 0.36,
        w: 0.26,
        h: 0.24,
        kind: 'wet',
        windowWall: 'left',
      });
      if (isMultiFloor) {
        rooms.push({
          id: `${pfx}_stair`,
          label: 'STAIR',
          x: 0.44,
          y: 0.72,
          w: 0.2,
          h: 0.28,
          kind: 'stair',
        });
        addMarker('stair', 'staircase', 'Staircase', 0.54, 0.86);
      }

      addMarker('ent', 'main_entrance', 'Main Door', 0.52, 0.08);
      addMarker('pooja', 'pooja_room', 'Pooja Room', 0.86, 0.14);
      addMarker('sump', 'water_underground', 'Sump / Bore', 0.88, 0.24);
      addMarker('liv', 'living_room', 'Living Hall', 0.54, 0.22);
      addMarker('din', 'dining_room', 'Dining Area', 0.82, 0.48);
      addMarker('kit', 'kitchen', 'Kitchen Stove', 0.82, 0.82);
      addMarker('wc', 'toilet_bath', 'Common Bath', 0.13, 0.48);
      addMarker('balc', 'balcony_window', 'East Balcony', 0.94, 0.46);
    } else {
      // Upper floor: airy lounge + study + staircase + overhead tank on top
      rooms.push({
        id: `${pfx}_lounge`,
        label: 'FAMILY LOUNGE',
        x: 0.34,
        y: 0,
        w: 0.4,
        h: 0.34,
        kind: 'room',
        windowWall: 'top',
      });
      rooms.push({
        id: `${pfx}_study`,
        label: 'STUDY / OFFICE',
        x: 0.74,
        y: 0,
        w: 0.26,
        h: 0.34,
        kind: 'room',
        windowWall: 'right',
      });
      rooms.push({
        id: `${pfx}_terrace`,
        label: isTop ? 'TERRACE / BALC' : 'EAST BALCONY',
        x: 0.66,
        y: 0.34,
        w: 0.34,
        h: 0.3,
        kind: 'open',
        windowWall: 'right',
      });
      rooms.push({
        id: `${pfx}_bath`,
        label: 'BATH (WNW)',
        x: 0,
        y: 0.36,
        w: 0.26,
        h: 0.24,
        kind: 'wet',
        windowWall: 'left',
      });
      rooms.push({
        id: `${pfx}_stair`,
        label: 'STAIR',
        x: 0.44,
        y: 0.72,
        w: 0.2,
        h: 0.28,
        kind: 'stair',
      });

      addMarker('lounge', 'living_room', 'Family Lounge', 0.54, 0.18);
      addMarker('desk', 'work_desk', 'Study / Desk', 0.86, 0.18);
      addMarker('balc', 'balcony_window', isTop ? 'Upper Terrace' : 'East Balcony', 0.92, 0.48);
      addMarker('wc', 'toilet_bath', 'Floor Bath', 0.13, 0.48);
      addMarker('stair', 'staircase', 'Staircase', 0.54, 0.86);
    }

    if (isTop && isMultiFloor) {
      addMarker('oht', 'water_overhead', 'Overhead Tank', 0.14, 0.84);
    }

    // Place bedrooms cleanly in classic slots (SW first = Master)
    const classicBedSlots: Array<{ x: number; y: number; w: number; h: number; label: string; isMaster?: boolean }> = [
      { x: 0, y: 0.6, w: 0.44, h: 0.4, label: 'MASTER BED (SW)', isMaster: true },
      { x: 0, y: 0, w: 0.34, h: 0.36, label: 'BEDROOM (NW)' },
      { x: 0.64, y: 0.64, w: 0.36, h: 0.36, label: 'BEDROOM (SE)' },
      { x: 0.34, y: 0.34, w: 0.32, h: 0.28, label: 'BEDROOM (MID)' },
      { x: 0.74, y: 0, w: 0.26, h: 0.34, label: 'BEDROOM (NE)' },
      { x: 0.26, y: 0.36, w: 0.32, h: 0.24, label: 'BEDROOM' },
    ];
    for (let i = 0; i < bedroomsOnFloor; i += 1) {
      const slotIdx = isGround && i === 2 ? 3 : i % classicBedSlots.length;
      const slot = classicBedSlots[slotIdx];
      const num = bedroomStartNumber + i;
      const isMaster = isGround && i === 0;
      const roomLabel = isMaster ? 'MASTER BEDROOM' : `BEDROOM ${num}`;
      rooms.push({
        id: `${pfx}_bed_${i}`,
        label: roomLabel,
        x: slot.x,
        y: slot.y,
        w: slot.w,
        h: slot.h,
        kind: 'room',
        windowWall: slot.x === 0 ? 'left' : slot.x + slot.w >= 0.99 ? 'right' : 'top',
      });
      addMarker(
        `bed_${i}`,
        isMaster ? 'master_bedroom' : 'guest_bedroom',
        roomLabel,
        slot.x + slot.w / 2,
        slot.y + slot.h / 2,
      );
    }
  } else if (layoutId === 'open_courtyard') {
    // Layout 2: OPEN COURTYARD (Clear Central Brahmasthana Lobby)
    rooms.push({
      id: `${pfx}_court`,
      label: isGround ? 'OPEN COURTYARD' : 'ATRIUM / LOBBY',
      x: 0.33,
      y: 0.33,
      w: 0.34,
      h: 0.34,
      kind: 'open',
    });

    if (isGround) {
      rooms.push({ id: `${pfx}_entry`, label: 'ENTRY & LIVING', x: 0.33, y: 0, w: 0.37, h: 0.33, kind: 'room', doorWall: 'top' });
      rooms.push({ id: `${pfx}_pooja`, label: 'MEDITATION', x: 0.7, y: 0, w: 0.3, h: 0.28, kind: 'sacred', windowWall: 'right' });
      rooms.push({ id: `${pfx}_dining`, label: 'EAST DINING', x: 0.67, y: 0.28, w: 0.33, h: 0.36, kind: 'room', windowWall: 'right' });
      rooms.push({ id: `${pfx}_kitchen`, label: 'KITCHEN', x: 0.67, y: 0.64, w: 0.33, h: 0.36, kind: 'room', windowWall: 'bottom' });
      rooms.push({ id: `${pfx}_bath`, label: 'BATH', x: 0, y: 0.33, w: 0.28, h: 0.28, kind: 'wet', windowWall: 'left' });
      if (isMultiFloor) {
        rooms.push({ id: `${pfx}_stair`, label: 'STAIR', x: 0.42, y: 0.67, w: 0.25, h: 0.33, kind: 'stair' });
        addMarker('stair', 'staircase', 'Staircase', 0.54, 0.84);
      }

      addMarker('ent', 'main_entrance', 'Main Door', 0.48, 0.08);
      addMarker('pooja', 'pooja_room', 'Meditation Room', 0.85, 0.14);
      addMarker('sump', 'water_underground', 'Sump / Bore', 0.82, 0.2);
      addMarker('liv', 'living_room', 'Courtyard Lounge', 0.5, 0.2);
      addMarker('din', 'dining_room', 'East Dining', 0.84, 0.46);
      addMarker('kit', 'kitchen', 'Kitchen Stove', 0.84, 0.84);
      addMarker('wc', 'toilet_bath', 'West Bath', 0.14, 0.46);
      addMarker('balc', 'balcony_window', 'East Vent', 0.94, 0.42);
    } else {
      rooms.push({ id: `${pfx}_lounge`, label: 'NORTH SIT-OUT', x: 0.33, y: 0, w: 0.37, h: 0.33, kind: 'open', windowWall: 'top' });
      rooms.push({ id: `${pfx}_office`, label: 'HOME OFFICE', x: 0.7, y: 0, w: 0.3, h: 0.33, kind: 'room', windowWall: 'right' });
      rooms.push({ id: `${pfx}_bath`, label: 'BATH', x: 0, y: 0.33, w: 0.28, h: 0.28, kind: 'wet', windowWall: 'left' });
      rooms.push({ id: `${pfx}_stair`, label: 'STAIR', x: 0.42, y: 0.67, w: 0.25, h: 0.33, kind: 'stair' });

      addMarker('balc', 'balcony_window', 'North Sit-Out', 0.5, 0.12);
      addMarker('desk', 'work_desk', 'Home Office', 0.85, 0.16);
      addMarker('wc', 'toilet_bath', 'Floor Bath', 0.14, 0.46);
      addMarker('stair', 'staircase', 'Staircase', 0.54, 0.84);
    }

    if (isTop && isMultiFloor) {
      addMarker('oht', 'water_overhead', 'Overhead Tank', 0.16, 0.86);
    }

    const courtBedSlots = [
      { x: 0, y: 0.61, w: 0.42, h: 0.39 },
      { x: 0, y: 0, w: 0.33, h: 0.33 },
      { x: 0.67, y: 0.33, w: 0.33, h: 0.34 },
      { x: 0.67, y: 0.67, w: 0.33, h: 0.33 },
      { x: 0.7, y: 0, w: 0.3, h: 0.33 },
      { x: 0.33, y: 0, w: 0.37, h: 0.33 },
    ];
    for (let i = 0; i < bedroomsOnFloor; i += 1) {
      const slot = courtBedSlots[i % courtBedSlots.length];
      const num = bedroomStartNumber + i;
      const isMaster = isGround && i === 0;
      const roomLabel = isMaster ? 'MASTER SUITE' : `BEDROOM ${num}`;
      rooms.push({
        id: `${pfx}_bed_${i}`,
        label: roomLabel,
        x: slot.x,
        y: slot.y,
        w: slot.w,
        h: slot.h,
        kind: 'room',
        windowWall: slot.x === 0 ? 'left' : 'right',
      });
      addMarker(
        `bed_${i}`,
        isMaster ? 'master_bedroom' : 'guest_bedroom',
        roomLabel,
        slot.x + slot.w / 2,
        slot.y + slot.h / 2,
      );
    }
  } else {
    // Layout 3: LINEAR DUPLEX (Front Reception Band · Mid Utility · Rear Private Wing)
    rooms.push({
      id: `${pfx}_front`,
      label: isGround ? 'LIVING & DINING HALL' : 'UPPER LOUNGE',
      x: 0.24,
      y: 0,
      w: 0.76,
      h: 0.34,
      kind: 'room',
      doorWall: isGround ? 'top' : undefined,
      windowWall: 'right',
    });
    rooms.push({
      id: `${pfx}_bath`,
      label: 'UTILITY / BATH',
      x: 0,
      y: 0.34,
      w: 0.24,
      h: 0.3,
      kind: 'wet',
      windowWall: 'left',
    });

    if (isGround) {
      rooms.push({ id: `${pfx}_kitchen`, label: 'KITCHEN & UTILITY', x: 0.68, y: 0.34, w: 0.32, h: 0.3, kind: 'room', windowWall: 'right' });
      rooms.push({ id: `${pfx}_pooja`, label: 'POOJA', x: 0.76, y: 0, w: 0.24, h: 0.18, kind: 'sacred' });
      if (isMultiFloor) {
        rooms.push({ id: `${pfx}_stair`, label: 'STAIR', x: 0, y: 0, w: 0.24, h: 0.34, kind: 'stair' });
        addMarker('stair', 'staircase', 'Side Stair', 0.12, 0.17);
      }

      addMarker('ent', 'main_entrance', 'East-North Entry', 0.66, 0.08);
      addMarker('liv', 'living_room', 'Living Hall', 0.56, 0.18);
      addMarker('pooja', 'pooja_room', 'NE Pooja', 0.88, 0.1);
      addMarker('din', 'dining_room', 'Dining Wing', 0.82, 0.26);
      addMarker('kit', 'kitchen', 'Kitchen Stove', 0.84, 0.5);
      addMarker('wc', 'toilet_bath', 'Utility Bath', 0.12, 0.49);
      addMarker('sump', 'water_underground', 'Sump / Water', 0.9, 0.14);
      addMarker('balc', 'balcony_window', 'East Window', 0.94, 0.2);
    } else {
      rooms.push({ id: `${pfx}_stair`, label: 'STAIR', x: 0, y: 0, w: 0.24, h: 0.34, kind: 'stair' });
      rooms.push({ id: `${pfx}_balc`, label: isTop ? 'ROOF DECK' : 'FRONT BALC', x: 0.68, y: 0.34, w: 0.32, h: 0.3, kind: 'open', windowWall: 'right' });
      addMarker('stair', 'staircase', 'Side Stair', 0.12, 0.17);
      addMarker('liv', 'living_room', 'Upper Lounge', 0.56, 0.18);
      addMarker('wc', 'toilet_bath', 'Floor Bath', 0.12, 0.49);
      addMarker('balc', 'balcony_window', isTop ? 'Roof Deck' : 'Front Balcony', 0.86, 0.48);
    }

    if (isTop && isMultiFloor) {
      addMarker('oht', 'water_overhead', 'Overhead Tank', 0.12, 0.86);
    }

    // Divide rear band (y: 0.64..1.0) evenly among up to 3 bedrooms; overflow spills into mid-band
    const rearCount = Math.min(3, bedroomsOnFloor);
    for (let i = 0; i < rearCount; i += 1) {
      const rw = 1 / Math.max(1, rearCount);
      const rx = i * rw;
      const num = bedroomStartNumber + i;
      const isMaster = isGround && i === 0;
      const roomLabel = isMaster ? 'MASTER BEDROOM' : `BEDROOM ${num}`;
      rooms.push({
        id: `${pfx}_rbed_${i}`,
        label: roomLabel,
        x: rx,
        y: 0.64,
        w: rw,
        h: 0.36,
        kind: 'room',
        windowWall: 'bottom',
      });
      addMarker(
        `bed_${i}`,
        isMaster ? 'master_bedroom' : 'guest_bedroom',
        roomLabel,
        rx + rw / 2,
        0.82,
      );
    }
    const extraCount = bedroomsOnFloor - rearCount;
    for (let j = 0; j < extraCount; j += 1) {
      const idx = rearCount + j;
      const num = bedroomStartNumber + idx;
      const rw = 0.44 / extraCount;
      const rx = 0.24 + j * rw;
      const roomLabel = `BEDROOM ${num}`;
      rooms.push({
        id: `${pfx}_mbed_${j}`,
        label: roomLabel,
        x: rx,
        y: 0.34,
        w: rw,
        h: 0.3,
        kind: 'room',
      });
      addMarker(`bed_${idx}`, 'guest_bedroom', roomLabel, rx + rw / 2, 0.49);
    }
  }

  return {
    floorIndex,
    floorName,
    shortLabel,
    rooms,
    markers,
  };
}

/**
 * Generates a complete multi-floor customized Vastu blueprint.
 */
export function generateCustomBlueprint(config: CustomBlueprintConfig): GeneratedFloorPlan[] {
  const bedrooms = Math.max(1, Math.min(6, Math.round(config.bedrooms)));
  const floors = Math.max(1, Math.min(4, Math.round(config.floors)));
  const perFloor = allocateBedroomsPerFloor(bedrooms, floors);

  const plans: GeneratedFloorPlan[] = [];
  let cursor = 1;
  for (let f = 0; f < floors; f += 1) {
    plans.push(
      buildSingleFloorPlan({
        floorIndex: f,
        totalFloors: floors,
        bedroomsOnFloor: perFloor[f],
        bedroomStartNumber: cursor,
        layoutId: config.layoutId,
      }),
    );
    cursor += perFloor[f];
  }
  return plans;
}
