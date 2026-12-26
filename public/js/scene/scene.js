// Puts the jungle on the page. The drawing runs on a background thread where possible,
// so it can never hold up typing, buttons or the timer.
import { Jungle } from './jungle.js';

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.inView = true;
    this.calm = false;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.connect();

    let timer;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      // A phone keyboard opening shrinks the page. Keep the scene as it is.
      if (this.width === width && height < this.height && document.activeElement?.tagName === 'INPUT') return;
      this.width = width;
      this.height = height;
      this.send('resize', { width, height });
    };
    measure();
    new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(measure, 120); }).observe(canvas);
    new IntersectionObserver(([e]) => { this.inView = e.isIntersecting; this.update(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => this.update());
    this.reduced.addEventListener('change', () => this.update());
    this.update();
  }

  connect() {
    if (this.canvas.transferControlToOffscreen && window.Worker) {
      try {
        const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        const canvas = this.canvas.transferControlToOffscreen();
        worker.postMessage({ type: 'start', canvas }, [canvas]);
        worker.addEventListener('message', ({ data }) => { if (data.drawn) this.reveal(); });
        this.worker = worker;
        this.send = (type, options) => worker.postMessage({ type, ...options });
        return;
      } catch { /* older browser: draw on the page instead */ }
    }
    const jungle = new Jungle(this.canvas);
    this.send = (type, o) => {
      if (type === 'resize') { jungle.resize(o.width, o.height); this.reveal(); }
      else if (type === 'walkTo') jungle.walkTo(o.stop, o);
      else jungle.set(o);
    };
  }

  /** The first picture is ready: fade it in over the still one. */
  reveal() { this.canvas.classList.add('ready'); }

  update() { this.send('set', { awake: this.inView && !document.hidden, still: this.calm || this.reduced.matches }); }
  setCalm(calm) { this.calm = calm; this.update(); }

  /** Walks to a point on the trail: 0 is the entrance, 7 the deepest clearing. */
  walkTo(stop, { instant = false } = {}) { this.send('walkTo', { stop, instant }); }

  /** The current picture, for the share card. */
  snapshot() {
    if (!this.worker) return Promise.resolve(this.canvas);
    return new Promise((done) => {
      const take = ({ data }) => { if (data.image) { this.worker.removeEventListener('message', take); done(data.image); } };
      this.worker.addEventListener('message', take);
      this.send('snapshot');
    });
  }
}
