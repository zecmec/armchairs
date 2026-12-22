// The rooms that can be reached from the Wood between the Worlds, and what each one has in it.
// The construct is the plain starter room. Keep it simple: extras belong in rooms of their own.
// The Lounge can be changed with the toolkit. Changes are kept on that device; this is how it starts.
export const ROOMS = {
  construct: { name: 'the construct', door: 'right', cinema: false, cover: 'red' },
  lounge: { name: 'the Zebra Lounge', door: 'left', cinema: true, cover: 'zebra',
    settings: { see: 'everyone', enter: 'anyone', open: 'always', guests: '20', can: ['talk', 'tv'], record: 'agreed', ai: 'never', age: 'adults' } },
};
