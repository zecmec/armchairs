
// The music for the wireless in the Wood between the Worlds, in this order. credits.html says who made each one.
// Libraries of songs and pictures plug in here. This edition has none: people add their own.
import { songFile } from './places.js';
export const EVENING = [
  { id: 'stock:gymnopedie-1', name: 'Gymnopédie No. 1', by: 'Erik Satie', secs: 184, shelf: 'classical', boost: 3.17 },
  { id: 'stock:bethena', name: 'Bethena, a concert waltz', by: 'Scott Joplin', secs: 320, shelf: 'jazz', boost: 1.09 },
  { id: 'stock:clair-de-lune', name: 'Clair de lune', by: 'Claude Debussy', secs: 304, shelf: 'classical', boost: 1.38 },
  { id: 'stock:mamanita', name: 'Mamanita', by: 'Jelly Roll Morton', secs: 251, shelf: 'jazz', boost: 0.99 },
  { id: 'stock:gnossienne-1', name: 'Gnossienne No. 1', by: 'Erik Satie', secs: 218, shelf: 'classical', boost: 5.00 },
  { id: 'stock:nocturne-9-2', name: 'Nocturne Op. 9 No. 2', by: 'Frédéric Chopin', secs: 259, shelf: 'classical', boost: 0.68 },
  { id: 'stock:weeping-blues', name: 'Weeping Blues', by: 'James P. Johnson', secs: 199, shelf: 'jazz', boost: 0.91 },
  { id: 'stock:flaxen-hair', name: 'The Girl with the Flaxen Hair', by: 'Claude Debussy', secs: 169, shelf: 'classical', boost: 4.09 },
  { id: 'stock:pleasant-moments', name: 'Pleasant Moments', by: 'Scott Joplin', secs: 176, shelf: 'jazz', boost: 1.08 },
  { id: 'stock:waltz-19', name: 'Waltz in A minor', by: 'Frédéric Chopin', secs: 131, shelf: 'classical', boost: 1.73 },
  { id: 'stock:jelly-roll-blues', name: 'Jelly Roll Blues', by: 'Jelly Roll Morton', secs: 186, shelf: 'jazz', boost: 0.99 },
  { id: 'stock:gymnopedie-3', name: 'Gymnopédie No. 3', by: 'Erik Satie', secs: 123, shelf: 'classical', boost: 1.49 },
  { id: 'stock:nocturne-20', name: 'Nocturne in C-sharp minor', by: 'Frédéric Chopin', secs: 225, shelf: 'classical', boost: 1.51 },
  { id: 'stock:worried-lonesome', name: 'Worried and Lonesome Blues', by: 'James P. Johnson', secs: 194, shelf: 'jazz', boost: 0.92 },
  { id: 'stock:arabesque-1', name: 'Arabesque No. 1', by: 'Claude Debussy', secs: 293, shelf: 'classical', boost: 4.89 },
  { id: 'stock:chimes-blues', name: 'Chimes Blues', by: 'Joe “King” Oliver', secs: 172, shelf: 'jazz', boost: 0.76 },
  { id: 'stock:gnossienne-3', name: 'Gnossienne No. 3', by: 'Erik Satie', secs: 163, shelf: 'classical', boost: 5.00 },
  { id: 'stock:waltz-14', name: 'Waltz in E minor', by: 'Frédéric Chopin', secs: 176, shelf: 'classical', boost: 1.39 },
  { id: 'stock:entertainer', name: 'The Entertainer', by: 'Scott Joplin', secs: 216, shelf: 'jazz', boost: 0.75 },
  { id: 'stock:goldberg-aria', name: 'Goldberg Variations: Aria', by: 'J. S. Bach', secs: 300, shelf: 'classical', boost: 3.42 },
].map((s) => ({ ...s, file: songFile(s.id.slice(6)) }));
export const SONGS = [], PICTURES = {}, SONG_SHELVES = [['mine', 'Yours']], PICTURE_SHELVES = [['mine', 'Yours']];
export const stockSong = (id) => EVENING.find((s) => s.id === id) ?? null;
