import sleeves from './sleeves.json';

const artRoot = import.meta.env.BASE_URL + 'artwork/';

export const roomImage = artRoot + 'room.webp';

const releases = [
  {
    title: 'Glorious',
    artist: 'Arjan Dhillon',
    year: 2024,
    youtube: 'hGia1sD2lCI',
    catalogId: '1728064932',
    artistId: 1426451834,
    apple: 'https://embed.music.apple.com/in/album/glorious/1728064915?i=1728064932',
    color: '#1f4f45',
    genre: 'Punjabi Hip-Hop',
    mood: 'Confident',
  },
  {
    title: 'Brats',
    artist: 'Arjan Dhillon',
    year: 2024,
    catalogId: '1778860778',
    artistId: 1426451834,
    apple: 'https://embed.music.apple.com/in/album/brats/1778860540?i=1778860778',
    color: '#5a3f2a',
    genre: 'Punjabi Hip-Hop',
    mood: 'Bold',
  },
  {
    title: 'Trump',
    artist: 'Cheema Y & Gur Sidhu',
    year: 2024,
    youtube: 'nSstUsPpRUk',
    catalogId: '1760237984',
    artistId: 1533522190,
    apple: 'https://embed.music.apple.com/in/album/trump/1760237976?i=1760237984',
    color: '#2b4c7e',
    genre: 'Punjabi Hip-Hop',
    mood: 'Energetic',
  },
  {
    title: 'Snap',
    artist: 'Cheema Y, Gurlez Akhtar & Gur Sidhu',
    year: 2024,
    youtube: 'm-lwVG1Kax8',
    catalogId: '1741721509',
    artistId: 1533522190,
    apple: 'https://embed.music.apple.com/in/album/snap-feat-gurlez-akhtar/1741721033?i=1741721509',
    color: '#7a4a6a',
    genre: 'Punjabi Pop',
    mood: 'Groovy',
  },
  {
    title: 'Deewane',
    artist: 'Navaan Sandhu & Bir',
    year: 2025,
    youtube: 'B-2BCSxnyHA',
    catalogId: '1839416338',
    artistId: 1417482282,
    apple: 'https://embed.music.apple.com/in/album/deewane-feat-bir/1839416070?i=1839416338',
    color: '#3b3f46',
    genre: 'Punjabi Pop',
    mood: 'Romantic',
  },
  {
    title: 'Hood Famous',
    artist: 'Navaan Sandhu',
    year: 2023,
    catalogId: '1838169602',
    artistId: 1417482282,
    apple: 'https://embed.music.apple.com/in/album/hood-famous/1838169601?i=1838169602',
    color: '#8b5e34',
    genre: 'Punjabi Hip-Hop',
    mood: 'Bold',
  },
  {
    title: 'Two Reasons',
    artist: 'Amber & prodGK',
    year: 2025,
    youtube: 'NKqbRasvp7M',
    catalogId: '1855521584',
    artistId: 1707257260,
    apple: 'https://embed.music.apple.com/in/album/two-reasons/1855521583?i=1855521584',
    color: '#e26d9b',
    genre: 'Punjabi Pop',
    mood: 'Chill',
  },
  {
    title: 'Majhail',
    artist: 'Prem Dhillon & Rass',
    year: 2024,
    catalogId: '1784984575',
    artistId: 1362328913,
    apple: 'https://embed.music.apple.com/in/album/majhail/1784984522?i=1784984575',
    color: '#2f5d62',
    genre: 'Punjabi Hip-Hop',
    mood: 'Confident',
  },
  {
    title: 'Busy Doin Nothin',
    artist: 'Prem Dhillon',
    year: 2024,
    catalogId: '1741651719',
    artistId: 1362328913,
    apple: 'https://embed.music.apple.com/in/album/busy-doin-nothin/1741651713?i=1741651719',
    color: '#6b4f3a',
    genre: 'Punjabi Hip-Hop',
    mood: 'Chill',
  },
  {
    title: 'Akhiyan',
    artist: 'Harkirat Sangha & Starboy X',
    year: 2024,
    youtube: 'bUv-Rwoot6U',
    catalogId: '1747138635',
    artistId: 1577721933,
    apple: 'https://embed.music.apple.com/in/album/akhiyan/1747138632?i=1747138635',
    color: '#2c3e50',
    genre: 'Punjabi Pop',
    mood: 'Romantic',
  },
  {
    title: 'Midnight Call',
    artist: 'Harkirat Sangha & Starboy X',
    year: 2025,
    youtube: 'Dl_n2_ekfN4',
    catalogId: '1846285672',
    artistId: 1577721933,
    apple: 'https://embed.music.apple.com/in/album/midnight-call/1846285369?i=1846285672',
    color: '#1b263b',
    genre: 'Punjabi Hip-Hop',
    mood: 'Chill',
  },
  {
    title: 'For A Reason',
    artist: 'Karan Aujla & Ikky',
    year: 2025,
    youtube: 'nkfXm1kpIZk',
    catalogId: '1829591983',
    artistId: 914892130,
    apple: 'https://embed.music.apple.com/in/album/for-a-reason/1829591921?i=1829591983',
    color: '#7b2d26',
    genre: 'Punjabi Pop',
    mood: 'Energetic',
  },
  {
    title: 'Tauba Tauba',
    artist: 'Karan Aujla',
    year: 2024,
    youtube: 'LK7-_dgAVQE',
    catalogId: '1754562159',
    artistId: 914892130,
    apple: 'https://embed.music.apple.com/in/album/tauba-tauba-from-bad-newz/1754562143?i=1754562159',
    color: '#b85c38',
    genre: 'Punjabi Pop',
    mood: 'Energetic',
  },
];

export const covers = releases.map((release, index) => ({ ...release, id: 'cover-' + index }));

export const wallFacets = {
  Genre: ['Punjabi Pop', 'Punjabi Hip-Hop'],
  Mood: ['Energetic', 'Chill', 'Romantic', 'Confident', 'Bold', 'Groovy'],
};

export const shelf = [];
let sleeveIndex = 0;
for (const [index, record] of covers.entries()) {
  shelf.push(record);
  const sleeveCount = (index + 1) % 3 === 0 ? 2 : 3;
  for (let offset = 0; offset < sleeveCount; offset += 1) {
    const sleeve = sleeves[sleeveIndex % sleeves.length];
    const title = sleeve.title ?? sleeve[0];
    const artist = sleeve.artist ?? sleeve[1];
    const color = sleeve.color ?? sleeve[2] ?? '#534b64';
    const youtube = sleeve.youtube;
    shelf.push({
      id: `sleeve-${sleeveIndex}`,
      title,
      artist,
      color,
      year: sleeve.year ?? 1998 + (sleeveIndex * 5) % 28,
      pattern: sleeveIndex % 5,
      genre: sleeve.genre,
      mood: sleeve.mood,
      youtube,
      image: sleeve.coverImgUrl?.trim() || sleeve.image?.trim() || undefined,
    });
    sleeveIndex += 1;
  }
}

export function recordInk(color) {
  const rgb = Number.parseInt(color.slice(1), 16);
  const luminance = ((rgb >> 16) * 299 + ((rgb >> 8) & 255) * 587 + (rgb & 255) * 114) / 1000;
  return luminance < 150 ? '#f6f3ec' : '#17181c';
}

const catalogColors = [
  '#28549e', '#a83d68', '#25715b', '#a74e28', '#67459b', '#196782',
  '#a63d48', '#825a1d', '#426929', '#913b79', '#355d9c', '#a94a3d',
  '#1f696c', '#74427b', '#596622', '#8e4c28', '#433b99',
];

export function catalogRecordColor(trackId) {
  const suffix = String(trackId).slice(-8);
  if (/^\d+$/.test(suffix)) return catalogColors[Number(suffix) % catalogColors.length];
  let value = 0;
  for (const character of suffix) value = (value * 31 + character.charCodeAt(0)) >>> 0;
  return catalogColors[value % catalogColors.length];
}

export function isYouTubeTrack(record) {
  return typeof record?.id === 'string' && record.id.startsWith('yt-');
}

export const youtubeVideoIdPattern = /^[A-Za-z0-9_-]{11}$/;

export function isPublicYouTubeTrack(record) {
  return record?.publicYouTube === true && youtubeVideoIdPattern.test(record.youtube ?? '') && record.id === `yt-${record.youtube}`;
}

export function canSaveTrack(record) {
  return Boolean(record) && (!isYouTubeTrack(record) || isPublicYouTubeTrack(record));
}
