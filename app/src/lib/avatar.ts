import type { AvatarCategory } from './api';
import type { StringKey } from './i18n';

/** Ordinea categoriilor în ecranele de avatar și magazin. */
export const AVATAR_CATEGORIES: { id: AvatarCategory; label: StringKey }[] = [
  { id: 'fur', label: 'categoryFur' },
  { id: 'expression', label: 'categoryExpression' },
  { id: 'outfit', label: 'categoryOutfit' },
  { id: 'shoes', label: 'categoryShoes' },
  { id: 'hat', label: 'categoryHat' },
  { id: 'glasses', label: 'categoryGlasses' },
  { id: 'accessory', label: 'categoryAccessory' },
];

/** Categoriile care nu pot rămâne goale: cangurul are mereu o blană și o expresie. */
export const REQUIRED_CATEGORIES: AvatarCategory[] = ['fur', 'expression'];
