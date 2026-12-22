// Which uploaded folder each stock song and picture sits in.
const FOLDERS = {
  2: 'bethena entertainer gnossienne-1 mamanita pleasant-moments waltz-19',
  3: 'clair-de-lune gnossienne-3 gymnopedie-3 nocturne-20 nocturne-9-2 waltz-14 worried-lonesome',
  4: 'jelly-roll-blues',
  5: 'arabesque-1 chimes-blues flaxen-hair goldberg-aria gymnopedie-1 weeping-blues',
};
const folder = {};
for (const [n, songs] of Object.entries(FOLDERS)) for (const s of songs.split(' ')) folder[s] = n;
export const songFile = (id) => `${folder[id]}%20-%20music/music/${id}.m4a`;
export const PICTURE_FOLDER = '1%20-%20pictures/art/';
