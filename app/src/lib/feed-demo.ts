import type { AvatarConfig } from './api';
import type { Lang } from './i18n';

/**
 * Feed-ul demonstrativ: aceiași trei prieteni și aceleași postări pentru orice profil.
 * Pe lângă cele șapte postări ale prietenilor sunt două postări anonime, fără nicio
 * legătură către un prieten. Patru postări (două ale prietenilor și cele două anonime) au
 * clipul făcut din comentariul lor: clipurile pregătite stau pe server, în `server/static/clips/`.
 * Celelalte sunt doar text.
 */

export type FeedFriend = {
  id: string;
  name: string;
  /** Cangurul desenat local, ca la profil. */
  avatar: AvatarConfig;
};

export type FeedPost = {
  id: string;
  /** Prietenul care a scris; `null` înseamnă postare anonimă. */
  friendId: string | null;
  /** Clipul făcut din comentariu: numele fișierului din `server/static/clips/`, fără extensie. */
  clip?: string;
  /** Comentariul, în ambele limbi. */
  text: Record<Lang, string>;
  /** Cât de veche e postarea, ca text scurt. */
  when: Record<Lang, string>;
};

export const FEED_FRIENDS: FeedFriend[] = [
  {
    id: 'ana',
    name: 'Ana',
    avatar: {
      fur: 'berry',
      expression: 'laugh',
      outfit: 'tee',
      shoes: 'sneak_white',
      hat: 'flowers',
      glasses: null,
      accessory: null,
    },
  },
  {
    id: 'mihai',
    name: 'Mihai',
    avatar: {
      fur: 'night',
      expression: 'cool',
      outfit: 'hoodie',
      shoes: 'sneak_neon',
      hat: 'cap',
      glasses: 'sunglasses',
      accessory: null,
    },
  },
  {
    id: 'daria',
    name: 'Daria',
    avatar: {
      fur: 'mint',
      expression: 'wink',
      outfit: 'overalls',
      shoes: 'sneak_violet',
      hat: null,
      glasses: 'nerd',
      accessory: 'scarf',
    },
  },
];

export const FEED_POSTS: FeedPost[] = [
  {
    id: 'ana-1',
    friendId: 'ana',
    clip: '01-ana-scena-de-film',
    text: {
      ro: 'Când intră refrenul mă simt ca în scena aia de film cu supereroi în care totul zboară prin aer cu încetinitorul, iar el trece liniștit, cu căștile în urechi, și zâmbește',
      en: 'When the chorus kicks in I feel like that superhero movie scene where everything flies through the air in slow motion, and he just walks by, headphones on, smiling',
    },
    when: { ro: 'acum 2 h', en: '2 h ago' },
  },
  {
    id: 'mihai-1',
    friendId: 'mihai',
    clip: '02-mihai-autobuzul-336',
    text: {
      ro: 'O ascultam în 336 când mă întorceam de la ea, cu ultimul autobuz. Ne-am despărțit, piesa a rămas',
      en: 'I used to play it on the 336, riding the last bus back from her place. We broke up, the song stayed',
    },
    when: { ro: 'acum 4 h', en: '4 h ago' },
  },
  {
    id: 'anon-1',
    friendId: null,
    clip: '03-ioana-tata-la-gara',
    text: {
      ro: 'O ascultam cu tata în mașină când mă ducea la gară duminica seara. Acum, de câte ori plouă, o caut singură',
      en: 'I used to listen to it with dad in the car when he drove me to the station on Sunday evenings. Now, whenever it rains, I look for it on my own',
    },
    when: { ro: 'acum 3 h', en: '3 h ago' },
  },
  {
    id: 'daria-1',
    friendId: 'daria',
    text: {
      ro: 'Refrenul din „Circles” mi-a rămas în cap de dimineață. Nu mă plâng, dau vina pe Josh Woodward.',
      en: 'The chorus of “Circles” has been stuck in my head since morning. Not complaining, I blame Josh Woodward.',
    },
    when: { ro: 'ieri', en: 'yesterday' },
  },
  {
    id: 'ana-2',
    friendId: 'ana',
    text: {
      ro: 'Cea mai bună limonadă e la standul de lângă scena mare. Am zis. Nu mai zic nimic.',
      en: 'The best lemonade is at the stand next to the main stage. That’s all I’m saying.',
    },
    when: { ro: 'acum 30 min', en: '30 min ago' },
  },
  {
    id: 'mihai-2',
    friendId: 'mihai',
    text: {
      ro: 'Cine mai merge azi pe la harta orașului? Vreau să prind toate punctele aprinse până la apus.',
      en: 'Anyone else heading to the city map today? I want to see all the points lit before sunset.',
    },
    when: { ro: 'acum 1 h', en: '1 h ago' },
  },
  {
    id: 'daria-2',
    friendId: 'daria',
    text: {
      ro: 'Am scanat codul, am primit punctele și am plecat să aprind încă un punct pe hartă. Seria continuă.',
      en: 'Scanned the code, got the points, and went off to light another point on the map. The streak continues.',
    },
    when: { ro: 'azi dimineață', en: 'this morning' },
  },
  {
    id: 'anon-2',
    friendId: null,
    clip: '07-v-copilaria',
    text: {
      ro: 'Îmi amintește de copilărie',
      en: 'It reminds me of my childhood',
    },
    when: { ro: 'acum 45 min', en: '45 min ago' },
  },
  {
    id: 'ana-3',
    friendId: 'ana',
    text: {
      ro: 'Aseară orașul părea desenat cu lumină. Fiecare punct aprins avea ceva de spus.',
      en: 'Last night the city looked drawn with light. Every lit point had something to say.',
    },
    when: { ro: 'acum 5 h', en: '5 h ago' },
  },
];
