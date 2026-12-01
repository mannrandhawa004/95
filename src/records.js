import sleeves from './sleeves.json';

const artRoot = import.meta.env.BASE_URL + 'artwork/';

export const roomImage = artRoot + 'room.webp';
export const avatarImage = artRoot + 'avatar.webp';

const releases = [
  {
    title: 'Glorious',
    artist: 'Arjan Dhillon',
    year: 2024,
    youtube: 'hGia1sD2lCI',
    image: artRoot + 'cover-1.jpg',
    color: '#1f4f45',
    genre: 'Punjabi Hip-Hop',
    mood: 'Confident',
  },
  {
    title: 'Brats',
    artist: 'Arjan Dhillon',
    year: 2024,
    image: artRoot + 'cover-2.jpg',
    color: '#5a3f2a',
    genre: 'Punjabi Hip-Hop',
    mood: 'Bold',
  },
  {
    title: 'Trump',
    artist: 'Cheema Y & Gur Sidhu',
    year: 2024,
    youtube: 'nSstUsPpRUk',
    image: artRoot + 'cover-3.jpg',
    color: '#2b4c7e',
    genre: 'Punjabi Hip-Hop',
    mood: 'Energetic',
  },
  {
    title: 'Snap',
    artist: 'Cheema Y, Gurlez Akhtar & Gur Sidhu',
    year: 2024,
    youtube: 'm-lwVG1Kax8',
    image: artRoot + 'cover-4.jpg',
    color: '#7a4a6a',
    genre: 'Punjabi Pop',
    mood: 'Groovy',
  },
  {
    title: 'Deewane',
    artist: 'Navaan Sandhu & Bir',
    year: 2025,
    youtube: 'B-2BCSxnyHA',
    image: artRoot + 'cover-5.jpg',
    color: '#3b3f46',
    genre: 'Punjabi Pop',
    mood: 'Romantic',
  },
  {
    title: 'Hood Famous',
    artist: 'Navaan Sandhu',
    year: 2023,
    image: artRoot + 'cover-6.jpg',
    color: '#8b5e34',
    genre: 'Punjabi Hip-Hop',
    mood: 'Bold',
  },
  {
    title: 'Two Reasons',
    artist: 'Amber & prodGK',
    year: 2025,
    youtube: 'NKqbRasvp7M',
    image: artRoot + 'cover-7.jpg',
    color: '#e26d9b',
    genre: 'Punjabi Pop',
    mood: 'Chill',
  },
  {
    title: 'Majhail',
    artist: 'Prem Dhillon',
    year: 2020,
    image: artRoot + 'cover-8.jpg',
    color: '#2f5d62',
    genre: 'Punjabi Hip-Hop',
    mood: 'Confident',
  },
  {
    title: 'Busy Doin Nothin',
    artist: 'Prem Dhillon',
    year: 2022,
    image: artRoot + 'cover-9.jpg',
    color: '#6b4f3a',
    genre: 'Punjabi Hip-Hop',
    mood: 'Chill',
  },
  {
    title: 'Akhiyan',
    artist: 'Harkirat Sangha & Starboy X',
    year: 2024,
    youtube: 'bUv-Rwoot6U',
    image: artRoot + 'cover-10.jpg',
    color: '#2c3e50',
    genre: 'Punjabi Pop',
    mood: 'Romantic',
  },
  {
    title: 'Midnight Call',
    artist: 'Harkirat Sangha & Starboy X',
    year: 2025,
    youtube: 'Dl_n2_ekfN4',
    image: artRoot + 'cover-11.jpg',
    color: '#1b263b',
    genre: 'Punjabi Hip-Hop',
    mood: 'Chill',
  },
  {
    title: 'For A Reason',
    artist: 'Karan Aujla & Ikky',
    year: 2025,
    youtube: 'nkfXm1kpIZk',
    image: artRoot + 'cover-12.jpg',
    color: '#7b2d26',
    genre: 'Punjabi Pop',
    mood: 'Energetic',
  },
  {
    title: 'Tauba Tauba',
    artist: 'Karan Aujla',
    year: 2024,
    youtube: 'LK7-_dgAVQE',
    image: artRoot + 'cover-1.jpg',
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
      image: sleeve.image || (youtube ? `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg` : undefined),
    });
    sleeveIndex += 1;
  }
}

export function recordInk(color) {
  const rgb = Number.parseInt(color.slice(1), 16);
  const luminance = ((rgb >> 16) * 299 + ((rgb >> 8) & 255) * 587 + (rgb & 255) * 114) / 1000;
  return luminance < 150 ? '#f6f3ec' : '#17181c';
}