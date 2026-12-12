import type { Msg } from './types';

export type Gender = 'men' | 'women';
export type TeeColor = 'white' | 'yellow' | 'blue' | 'red' | 'black' | 'green' | 'orange' | 'gold' | 'other';
export const TEE_COLORS: TeeColor[] = ['black', 'gold', 'white', 'yellow', 'blue', 'green', 'red', 'orange', 'other'];

/** Course Rating and Slope Rating of one tee for one gender. */
export interface Rating {
  gender: Gender;
  cr: number;
  sr: number;
}

export interface Tee {
  id: string;
  color: TeeColor;
  ratings: Rating[];
  /** Length of each hole in metres, in hole order */
  lengths: number[];
}

export interface CourseHole {
  par: number;
  /** Stroke index (handicap hole number), 1 = hardest */
  si: number;
}

export interface Course {
  id: string;
  name: string;
  holes: CourseHole[];
  tees: Tee[];
  /** Shipped with the app, so it cannot be deleted */
  builtin?: boolean;
  /** Where the course data comes from, shown to the player */
  source?: string;
}

export const coursePar = (c: Pick<Course, 'holes'>) => c.holes.reduce((a, h) => a + h.par, 0);
export const teeLength = (t: Tee) => t.lengths.reduce((a, b) => a + b, 0);
export const ratingFor = (t: Tee, g: Gender): Rating | undefined => t.ratings.find((r) => r.gender === g);

/** WHS course handicap (estimate): index x slope / 113 + (CR - par), rounded. Half the index on a 9-hole course. */
export function courseHandicap(index: number, r: Rating, par: number, holes = 18): number {
  const idx = holes === 9 ? index / 2 : index;
  return Math.round((idx * r.sr) / 113 + (r.cr - par));
}

const err = (k: string, p?: Msg['p']): Msg => ({ k, p });

/** Checks a course before it is saved. An empty list means it is valid. */
export function validateCourse(c: Course): Msg[] {
  const out: Msg[] = [];
  if (!c.name.trim()) out.push(err('course.err.name'));
  const n = c.holes.length;
  if (n !== 9 && n !== 18) out.push(err('course.err.holes'));
  c.holes.forEach((h, i) => {
    if (![3, 4, 5, 6].includes(h.par)) out.push(err('course.err.par', { n: i + 1 }));
  });
  const si = c.holes.map((h) => h.si).sort((a, b) => a - b);
  // A 9-hole course may number its holes 1-9, or use half of the 1-18 scale (e.g. only odd numbers).
  const siOk = n === 9
    ? si.every((v, i) => Number.isInteger(v) && v >= 1 && v <= 18 && (i === 0 || v > si[i - 1]))
    : si.every((v, i) => v === i + 1);
  if (!siOk) out.push(err('course.err.si', { max: n === 9 ? 18 : n }));
  if (!c.tees.length) out.push(err('course.err.noTee'));
  for (const t of c.tees) {
    if (t.lengths.length !== n || t.lengths.some((l) => !(l >= 20 && l <= 700))) out.push(err('course.err.lengths', { tee: { k: `tee.${t.color}` } }));
    if (!t.ratings.length) out.push(err('course.err.noRating', { tee: { k: `tee.${t.color}` } }));
    for (const r of t.ratings) {
      if (!(r.sr >= 55 && r.sr <= 155)) out.push(err('course.err.sr', { tee: { k: `tee.${t.color}` } }));
      const [crLo, crHi] = n === 9 ? [25, 45] : [50, 90];
      if (!(r.cr >= crLo && r.cr <= crHi)) out.push(err('course.err.cr', { tee: { k: `tee.${t.color}` } }));
    }
  }
  return out;
}

/* Built-in course. Ratings, stroke indexes and lengths as published by the club. */

const hencse = (id: string, color: TeeColor, ratings: Rating[], lengths: number[]): Tee => ({ id, color, ratings, lengths });

export const HENCSE: Course = {
  id: 'hencse-national',
  name: 'Hencse National Golf & Country Club',
  builtin: true,
  holes: [
    [5, 9], [4, 5], [4, 7], [4, 1], [3, 11], [5, 17], [4, 13], [4, 3], [3, 15],
    [4, 10], [4, 18], [3, 12], [4, 4], [5, 8], [4, 2], [5, 14], [3, 16], [4, 6],
  ].map(([par, si]) => ({ par, si })),
  tees: [
    hencse('white', 'white', [{ gender: 'men', cr: 73.5, sr: 136 }],
      [484, 308, 346, 371, 192, 469, 342, 384, 178, 406, 324, 178, 372, 504, 347, 443, 128, 430]),
    hencse('yellow', 'yellow', [{ gender: 'men', cr: 72.4, sr: 131 }],
      [473, 298, 334, 365, 157, 449, 334, 369, 167, 377, 314, 171, 355, 477, 337, 396, 105, 397]),
    hencse('blue', 'blue', [{ gender: 'men', cr: 71.2, sr: 128 }, { gender: 'women', cr: 76.7, sr: 130 }],
      [462, 288, 326, 358, 140, 443, 325, 362, 155, 369, 305, 164, 336, 472, 333, 356, 80, 390]),
    hencse('red', 'red', [{ gender: 'men', cr: 67.3, sr: 121 }, { gender: 'women', cr: 72.7, sr: 120 }],
      [407, 277, 295, 316, 135, 380, 287, 322, 134, 313, 282, 135, 312, 403, 268, 296, 73, 339]),
  ],
};

/** Balaton Golf Club. Data from the Hungarian Golf Federation's published course pages (Golfigo). */
export const BALATON: Course = {
  id: 'balaton-golf-club',
  name: 'Balaton Golf Club',
  builtin: true,
  source: 'Magyar Golf Sz\u00f6vets\u00e9g (Golfigo)',
  holes: [
    [5, 8], [4, 18], [5, 14], [3, 16], [4, 4], [4, 10], [4, 12], [4, 6], [3, 2],
    [4, 1], [4, 11], [5, 7], [4, 3], [4, 15], [3, 13], [5, 17], [3, 9], [4, 5],
  ].map(([par, si]) => ({ par, si })),
  tees: [
    hencse('white', 'white', [{ gender: 'men', cr: 73.6, sr: 132 }],
      [511, 314, 483, 171, 377, 331, 363, 357, 184, 413, 344, 483, 366, 344, 155, 481, 174, 373]),
    hencse('yellow', 'yellow', [{ gender: 'men', cr: 71.1, sr: 133 }, { gender: 'women', cr: 78.1, sr: 130 }],
      [495, 294, 473, 146, 355, 298, 345, 334, 162, 402, 332, 457, 336, 264, 131, 462, 164, 339]),
    hencse('blue', 'blue', [{ gender: 'men', cr: 69.4, sr: 126 }, { gender: 'women', cr: 75.8, sr: 133 }],
      [480, 277, 455, 135, 325, 275, 321, 326, 135, 379, 314, 432, 326, 262, 120, 437, 153, 323]),
    hencse('red', 'red', [{ gender: 'men', cr: 67.1, sr: 120 }, { gender: 'women', cr: 72.9, sr: 131 }],
      [463, 242, 418, 123, 298, 241, 299, 297, 135, 338, 296, 391, 319, 253, 94, 410, 119, 300]),
  ],
};

/** Birdland Golf & Country Club (B\u00fck). Data from the Hungarian Golf Federation's published course pages (Golfigo). */
export const BIRDLAND: Course = {
  id: 'birdland-golf-country-club',
  name: 'Birdland Golf & Country Club',
  builtin: true,
  source: 'Magyar Golf Sz\u00f6vets\u00e9g (Golfigo)',
  holes: [
    [4, 15], [3, 11], [4, 1], [5, 9], [4, 5], [5, 13], [3, 7], [4, 3], [4, 17],
    [4, 8], [3, 18], [5, 4], [4, 10], [4, 6], [3, 14], [4, 2], [5, 12], [4, 16],
  ].map(([par, si]) => ({ par, si })),
  tees: [
    hencse('black', 'black', [{ gender: 'men', cr: 74.7, sr: 152 }],
      [376, 150, 378, 492, 343, 504, 152, 404, 397, 396, 159, 548, 408, 424, 131, 356, 501, 349]),
    hencse('white', 'white', [{ gender: 'men', cr: 72.6, sr: 145 }],
      [351, 141, 354, 464, 323, 492, 136, 374, 380, 369, 148, 521, 390, 407, 115, 327, 482, 335]),
    hencse('yellow', 'yellow', [{ gender: 'men', cr: 71.2, sr: 136 }, { gender: 'women', cr: 76.9, sr: 142 }],
      [337, 133, 333, 434, 301, 466, 124, 362, 358, 351, 141, 484, 366, 376, 106, 308, 468, 316]),
    hencse('blue', 'blue', [{ gender: 'men', cr: 69.5, sr: 127 }, { gender: 'women', cr: 74.7, sr: 132 }],
      [310, 123, 333, 403, 278, 428, 111, 326, 338, 325, 139, 467, 339, 351, 92, 283, 423, 295]),
    hencse('red', 'red', [{ gender: 'men', cr: 68, sr: 122 }, { gender: 'women', cr: 73.1, sr: 134 }],
      [288, 114, 314, 370, 272, 398, 82, 304, 319, 315, 128, 445, 332, 342, 92, 271, 392, 277]),
  ],
};

/** Forest Hills Hotel & Golf. Data from the Hungarian Golf Federation's published course pages (Golfigo). */
export const FOREST_HILLS: Course = {
  id: 'forest-hills-hotel-golf',
  name: 'Forest Hills Hotel & Golf',
  builtin: true,
  source: 'Magyar Golf Sz\u00f6vets\u00e9g (Golfigo)',
  holes: [
    [5, 9], [4, 13], [4, 5], [4, 11], [3, 15], [4, 3], [5, 7], [3, 17], [4, 1],
    [4, 12], [4, 16], [5, 2], [4, 8], [3, 14], [4, 10], [4, 4], [3, 18], [5, 6],
  ].map(([par, si]) => ({ par, si })),
  tees: [
    hencse('white', 'white', [{ gender: 'men', cr: 73.6, sr: 143 }],
      [488, 303, 416, 370, 177, 335, 527, 190, 398, 425, 345, 512, 301, 175, 344, 396, 168, 510]),
    hencse('yellow', 'yellow', [{ gender: 'men', cr: 71.7, sr: 133 }],
      [459, 274, 389, 342, 165, 311, 499, 162, 381, 395, 304, 493, 278, 152, 321, 369, 150, 476]),
    hencse('blue', 'blue', [{ gender: 'men', cr: 69.2, sr: 129 }, { gender: 'women', cr: 74.2, sr: 128 }],
      [439, 245, 360, 321, 140, 286, 462, 133, 351, 359, 261, 471, 261, 133, 290, 327, 135, 441]),
    hencse('red', 'red', [{ gender: 'men', cr: 67.2, sr: 127 }, { gender: 'women', cr: 71.7, sr: 123 }],
      [413, 225, 331, 297, 124, 270, 433, 100, 323, 336, 247, 442, 241, 113, 268, 300, 121, 425]),
  ],
};

/** Budapest Highland Golf Club. Data from the Hungarian Golf Federation's published course pages (Golfigo). */
export const BUDAPEST_HIGHLAND: Course = {
  id: 'budapest-highland-golf-club',
  name: 'Budapest Highland Golf Club',
  builtin: true,
  source: 'Magyar Golf Sz\u00f6vets\u00e9g (Golfigo)',
  holes: [
    [5, 3], [4, 13], [4, 9], [4, 11], [4, 7], [3, 17], [4, 5], [5, 1], [3, 15],
  ].map(([par, si]) => ({ par, si })),
  tees: [
    hencse('white', 'white', [{ gender: 'men', cr: 35.4, sr: 125 }],
      [444, 254, 303, 307, 302, 147, 325, 497, 170]),
    hencse('yellow', 'yellow', [{ gender: 'men', cr: 35.2, sr: 124 }],
      [444, 250, 297, 300, 295, 141, 320, 490, 164]),
    hencse('blue', 'blue', [{ gender: 'men', cr: 34.9, sr: 122 }, { gender: 'women', cr: 37.1, sr: 129 }],
      [437, 245, 292, 294, 287, 136, 315, 468, 159]),
    hencse('red', 'red', [{ gender: 'men', cr: 34.7, sr: 117 }, { gender: 'women', cr: 36.6, sr: 126 }],
      [422, 239, 288, 288, 276, 132, 309, 462, 153]),
  ],
};

/** Zala Springs Golf Resort. Data from the Hungarian Golf Federation's published course pages (Golfigo). */
export const ZALA_SPRINGS: Course = {
  id: 'zala-springs-golf-resort',
  name: 'Zala Springs Golf Resort',
  builtin: true,
  source: 'Magyar Golf Sz\u00f6vets\u00e9g (Golfigo)',
  holes: [
    [5, 11], [3, 15], [5, 1], [4, 13], [3, 9], [4, 5], [4, 7], [3, 17], [5, 3],
    [4, 12], [5, 16], [3, 2], [4, 18], [4, 4], [4, 8], [3, 14], [4, 10], [5, 6],
  ].map(([par, si]) => ({ par, si })),
  tees: [
    hencse('white', 'white', [{ gender: 'men', cr: 73.4, sr: 135 }],
      [547, 173, 567, 318, 140, 301, 378, 161, 525, 418, 512, 164, 321, 398, 373, 176, 365, 558]),
    hencse('yellow', 'yellow', [{ gender: 'men', cr: 71.4, sr: 126 }, { gender: 'women', cr: 77.7, sr: 145 }],
      [522, 150, 545, 286, 124, 287, 377, 134, 496, 393, 491, 165, 297, 371, 348, 159, 342, 504]),
    hencse('blue', 'blue', [{ gender: 'men', cr: 69.6, sr: 126 }, { gender: 'women', cr: 75.6, sr: 141 }],
      [497, 124, 518, 274, 112, 277, 359, 122, 474, 367, 458, 168, 277, 353, 322, 132, 316, 478]),
    hencse('red', 'red', [{ gender: 'men', cr: 67.7, sr: 123 }, { gender: 'women', cr: 72.4, sr: 130 }],
      [467, 114, 496, 244, 92, 253, 344, 107, 454, 347, 425, 126, 230, 341, 293, 118, 282, 454]),
  ],
};

/** Old Lake Golf Club. Data from the Hungarian Golf Federation's published course pages (Golfigo). */
export const OLD_LAKE: Course = {
  id: 'old-lake-golf-club',
  name: 'Old Lake Golf Club',
  builtin: true,
  source: 'Magyar Golf Sz\u00f6vets\u00e9g (Golfigo)',
  holes: [
    [4, 9], [3, 7], [4, 13], [4, 3], [5, 1], [4, 5], [4, 17], [3, 15], [4, 11],
    [3, 16], [4, 10], [4, 8], [5, 12], [4, 18], [4, 4], [3, 6], [4, 14], [4, 2],
  ].map(([par, si]) => ({ par, si })),
  tees: [
    hencse('yellow', 'yellow', [{ gender: 'men', cr: 69.4, sr: 121 }],
      [265, 187, 290, 299, 473, 319, 286, 146, 386, 143, 350, 359, 503, 299, 419, 206, 335, 364]),
    hencse('blue', 'blue', [{ gender: 'men', cr: 68.2, sr: 118 }, { gender: 'women', cr: 74, sr: 131 }],
      [238, 172, 275, 279, 453, 304, 273, 138, 373, 133, 330, 344, 483, 284, 401, 196, 322, 352]),
    hencse('red', 'red', [{ gender: 'men', cr: 66.5, sr: 114 }, { gender: 'women', cr: 72.2, sr: 128 }],
      [222, 156, 259, 259, 435, 285, 260, 130, 342, 123, 307, 323, 460, 270, 367, 161, 318, 339]),
  ],
};

/** Botaniq M\u00e1riav\u00f6lgyi Golf Klub. Data from the Hungarian Golf Federation's published course pages (Golfigo). */
export const BOTANIQ: Course = {
  id: 'botaniq-mariavolgyi-golf-klub',
  name: 'Botaniq M\u00e1riav\u00f6lgyi Golf Klub',
  builtin: true,
  source: 'Magyar Golf Sz\u00f6vets\u00e9g (Golfigo)',
  holes: [
    [4, 11], [4, 13], [3, 17], [4, 7], [5, 15], [4, 5], [4, 3], [3, 9], [5, 1],
    [4, 6], [3, 10], [4, 8], [4, 18], [5, 4], [4, 12], [5, 16], [3, 14], [4, 2],
  ].map(([par, si]) => ({ par, si })),
  tees: [
    hencse('gold', 'gold', [{ gender: 'men', cr: 73.5, sr: 132 }],
      [373, 313, 209, 418, 529, 358, 388, 143, 513, 368, 159, 397, 333, 502, 369, 538, 131, 370]),
    hencse('white', 'white', [{ gender: 'men', cr: 72.2, sr: 136 }],
      [373, 313, 172, 383, 467, 358, 388, 143, 513, 368, 159, 397, 333, 502, 329, 487, 131, 370]),
    hencse('yellow', 'yellow', [{ gender: 'men', cr: 70.9, sr: 133 }, { gender: 'women', cr: 77.3, sr: 143 }],
      [360, 297, 158, 370, 448, 337, 375, 135, 497, 358, 149, 380, 321, 485, 314, 476, 129, 359]),
    hencse('blue', 'blue', [{ gender: 'men', cr: 69.6, sr: 127 }, { gender: 'women', cr: 75.7, sr: 138 }],
      [345, 276, 148, 352, 426, 318, 356, 125, 476, 336, 148, 348, 313, 467, 296, 466, 123, 347]),
    hencse('red', 'red', [{ gender: 'men', cr: 68.2, sr: 123 }, { gender: 'women', cr: 74, sr: 133 }],
      [308, 250, 134, 339, 394, 311, 304, 115, 423, 330, 129, 327, 266, 459, 283, 446, 119, 339]),
    hencse('orange', 'orange', [{ gender: 'men', cr: 65.9, sr: 119 }, { gender: 'women', cr: 70.9, sr: 129 }],
      [287, 225, 123, 306, 382, 274, 295, 115, 423, 315, 120, 307, 255, 414, 276, 421, 97, 320]),
  ],
};

/** Magyar Golf Club. Data from the Hungarian Golf Federation's published course pages (Golfigo). */
export const MAGYAR_GOLF_CLUB: Course = {
  id: 'magyar-golf-club',
  name: 'Magyar Golf Club',
  builtin: true,
  source: 'Magyar Golf Sz\u00f6vets\u00e9g (Golfigo)',
  holes: [
    [4, 9], [4, 15], [5, 13], [4, 1], [5, 7], [3, 5], [3, 3], [4, 17], [4, 11],
    [4, 12], [4, 16], [5, 6], [4, 10], [3, 18], [4, 8], [4, 14], [3, 2], [5, 4],
  ].map(([par, si]) => ({ par, si })),
  tees: [
    hencse('white', 'white', [{ gender: 'men', cr: 73.6, sr: 127 }],
      [255, 330, 463, 433, 463, 184, 180, 283, 329, 379, 275, 513, 373, 88, 379, 379, 212, 467]),
    hencse('yellow', 'yellow', [{ gender: 'men', cr: 72.3, sr: 129 }],
      [247, 307, 443, 396, 440, 168, 167, 273, 319, 365, 260, 496, 352, 88, 365, 365, 182, 446]),
    hencse('blue', 'blue', [{ gender: 'men', cr: 70.8, sr: 129 }, { gender: 'women', cr: 76.5, sr: 129 }],
      [236, 293, 434, 373, 396, 145, 160, 258, 287, 352, 254, 487, 336, 78, 350, 350, 174, 425]),
    hencse('red', 'red', [{ gender: 'men', cr: 67.8, sr: 126 }, { gender: 'women', cr: 73.5, sr: 121 }],
      [227, 284, 390, 344, 390, 128, 150, 230, 276, 337, 247, 427, 306, 78, 330, 330, 155, 400]),
  ],
};

export const BUILTIN_COURSES: Course[] = [BALATON, BIRDLAND, BOTANIQ, BUDAPEST_HIGHLAND, FOREST_HILLS, HENCSE, MAGYAR_GOLF_CLUB, OLD_LAKE, ZALA_SPRINGS];
