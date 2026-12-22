// Which uploaded folder each stock song and picture sits in.
const FOLDERS = {
  2: 'bethena entertainer gnossienne-1 grandpas-spells harlem-strut mamanita new-orleans-joys perfect-rag pleasant-moments shreveport-stomps waltz-19',
  3: 'bucktown-blues clair-de-lune gnossienne-2 gnossienne-3 gymnopedie-3 nocturne-20 nocturne-9-2 toddlin waltz-14 worried-lonesome',
  4: 'carolina-shout gnossienne-5 gymnopedie-2 jelly-roll-blues kansas-city-stomps keep-off-the-grass maple-leaf-rag nocturne-19 nocturne-21 stratford-hunch waltz-3',
  5: 'arabesque-1 camp-meeting-blues chimes-blues flaxen-hair gnossienne-4 goldberg-aria gymnopedie-1 king-porter scouting-around snake-rag weeping-blues',
};
const folder = {};
for (const [n, songs] of Object.entries(FOLDERS)) for (const s of songs.split(' ')) folder[s] = n;
export const songFile = (id) => `${folder[id]}%20-%20music/music/${id}.m4a`;
export const PICTURE_FOLDER = '1%20-%20pictures/art/';
