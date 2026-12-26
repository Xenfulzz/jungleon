import { Jungle } from './jungle.js';

let jungle;
const actions = {
  start: ({ canvas }) => { jungle = new Jungle(canvas); },
  resize: ({ width, height }) => { jungle.resize(width, height); self.postMessage({ drawn: true }); },
  set: (options) => jungle.set(options),
  walkTo: ({ stop, instant }) => jungle.walkTo(stop, { instant }),
  snapshot: async () => { const image = await createImageBitmap(jungle.canvas); self.postMessage({ image }, [image]); },
};
self.onmessage = ({ data }) => actions[data.type](data);
