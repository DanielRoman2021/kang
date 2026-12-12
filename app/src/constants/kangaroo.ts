import type { AvatarConfig } from '@/lib/api';

/**
 * Culorile de blană ale cangurului. Oglindesc catalogul din `server/avatar.py`: serverul
 * hotărăște ce se poate cumpăra; cum arată fiecare lucru e desenat în `lib/kangaroo-svg.ts`.
 */

export type FurLook = { color: string; belly: string };

export const FUR_LOOKS: Record<string, FurLook> = {
  rust: { color: '#C9714B', belly: '#F3C9A5' },
  sand: { color: '#D8B07A', belly: '#F6E3C4' },
  grey: { color: '#9AA3AE', belly: '#E3E7EC' },
  snow: { color: '#EDE7DE', belly: '#FFFFFF' },
  night: { color: '#5A5470', belly: '#B9B3CC' },
  mint: { color: '#79CBB0', belly: '#D6F5E8' },
  berry: { color: '#C75C86', belly: '#F6C9DA' },
  gold: { color: '#E3B341', belly: '#FBEBB8' },
};

/** Blănițele gratuite, cele dintre care se alege la intrare. */
export const FREE_FURS = [
  { id: 'rust', label: { ro: 'Ruginiu', en: 'Rust' } },
  { id: 'sand', label: { ro: 'Nisip', en: 'Sand' } },
  { id: 'grey', label: { ro: 'Cenușiu', en: 'Grey' } },
  { id: 'snow', label: { ro: 'Zăpadă', en: 'Snow' } },
] as const;

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  fur: 'rust',
  expression: 'smile',
  outfit: null,
  shoes: null,
  hat: null,
  glasses: null,
  accessory: null,
};
