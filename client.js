/**
 * 哲学年鉴 (Philosophical Annals) — browser half.
 *
 * A frame-wide entry pill directly under the `dsh-entrance` 动画设置 capsule.
 * It copies that capsule's exact box (width and height, measured live) and its
 * sliders glyph, so the two read as one matched pair, then jumps to the
 * standalone page served by this bundle on `/annals/`.
 */
window.__ModuleLoader__.load({
  id: 'dsh-philosophical-annals',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const TARGET = '/annals/';

    const CSS = `
      .pa-root {
        --pa-accent: #6d8bb5;
        position: fixed;
        inset: 0;
        z-index: 2147483399;
        pointer-events: none;
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Segoe UI", sans-serif;
      }
      .pa-root *, .pa-root *::before, .pa-root *::after { box-sizing: border-box; }

      .pa-trigger {
        pointer-events: auto;
        position: absolute;
        right: 18px;
        top: 132px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 44px;
        padding: 10px 16px;
        margin: 0;
        border-radius: 999px;
        border: 1px solid color-mix(in srgb, var(--pa-accent) 38%, transparent);
        background:
          linear-gradient(180deg,
            color-mix(in srgb, var(--pa-accent) 17%, var(--dsw-alias-bg-layer-2)),
            color-mix(in srgb, var(--pa-accent) 7%, var(--dsw-alias-bg-layer-2)));
        color: color-mix(in srgb, var(--pa-accent) 42%, var(--dsw-alias-label-primary));
        font: 500 13px/1.5 inherit;
        letter-spacing: 0.02em;
        white-space: nowrap;
        cursor: pointer;
        box-shadow:
          inset 0 1px 0 color-mix(in srgb, #ffffff 7%, transparent),
          0 8px 20px -14px color-mix(in srgb, var(--pa-accent) 80%, transparent);
        transition: background-color .15s ease, border-color .15s ease, box-shadow .15s ease, transform .12s ease, opacity .2s ease;
      }
      .pa-trigger:hover {
        border-color: color-mix(in srgb, var(--pa-accent) 58%, transparent);
        background:
          linear-gradient(180deg,
            color-mix(in srgb, var(--pa-accent) 24%, var(--dsw-alias-bg-layer-2)),
            color-mix(in srgb, var(--pa-accent) 12%, var(--dsw-alias-bg-layer-2)));
        box-shadow:
          inset 0 1px 0 color-mix(in srgb, #ffffff 9%, transparent),
          0 10px 24px -14px color-mix(in srgb, var(--pa-accent) 90%, transparent);
      }
      .pa-trigger:active { transform: translateY(1px); }
      .pa-trigger:focus-visible {
        outline: 2px solid color-mix(in srgb, var(--pa-accent) 62%, transparent);
        outline-offset: 3px;
      }
      .pa-trigger.is-covered {
        opacity: 0;
        pointer-events: none;
        transform: translateY(-6px);
      }
      .pa-glyph {
        display: grid;
        place-items: center;
        width: 17px;
        height: 17px;
        flex: none;
        color: var(--dsw-alias-label-tertiary, #aab0bf);
      }
      .pa-glyph svg { width: 17px; height: 17px; display: block; }

      @media (max-width: 540px), (max-height: 650px) {
        .pa-trigger { right: 12px; top: 116px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .pa-trigger { transition: none; }
      }
    `;

    function TuneGlyph() {
      // Same glyph as the 动画设置 capsule (dsh-entrance), so the two pills read
      // as one pair: identical viewBox, stroke width, caps and path.
      return h('svg', {
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        'aria-hidden': true,
      },
        h('path', { d: 'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2M11 3v6M6 9v6M14 15v6' }),
      );
    }

    return {
      name: 'dsh-philosophical-annals',
      inject: ['slots'],
      apply(ctx) {
        function PhilosophicalAnnalsEntry() {
          const [covered, setCovered] = React.useState(false);
          const button = React.useRef(null);

          // Copy the 动画设置 capsule's live box, so the two pills are exactly
          // the same size whatever the host font metrics turn out to be.
          React.useEffect(() => {
            let frame = 0;
            let stop = null;
            const measure = () => {
              const host = document.querySelector('[data-dsh-entrance-controller]');
              const trigger = host && host.shadowRoot
                ? host.shadowRoot.querySelector('.settings-trigger')
                : null;
              const self = button.current;
              if (!trigger || !self) return false;
              const box = trigger.getBoundingClientRect();
              if (box.width > 0 && box.height > 0) {
                self.style.minWidth = Math.round(box.width) + 'px';
                self.style.height = Math.round(box.height) + 'px';
              }
              return true;
            };
            const schedule = () => {
              if (frame) return;
              frame = window.requestAnimationFrame(() => {
                frame = 0;
                measure();
              });
            };
            window.addEventListener('resize', schedule);
            const tick = window.setInterval(() => {
              if (measure()) {
                window.clearInterval(tick);
                stop = null;
              }
            }, 350);
            schedule();
            return () => {
              window.removeEventListener('resize', schedule);
              window.cancelAnimationFrame(frame);
              if (stop === null) window.clearInterval(tick);
            };
          }, []);

          // The 动画设置 capsule opens its own panel right where this pill sits;
          // step aside while that panel is visible instead of peeking out from
          // behind it.
          React.useEffect(() => {
            let observer = null;
            let timer = null;
            const attach = () => {
              const host = document.querySelector('[data-dsh-entrance-controller]');
              const section = host && host.shadowRoot
                ? host.shadowRoot.querySelector('#dsh-entrance-settings')
                : null;
              if (!section) return false;
              const sync = () => setCovered(!section.hasAttribute('hidden'));
              sync();
              observer = new MutationObserver(sync);
              observer.observe(section, { attributes: true, attributeFilter: ['hidden'] });
              return true;
            };
            if (!attach()) {
              timer = window.setInterval(() => {
                if (attach()) {
                  window.clearInterval(timer);
                  timer = null;
                }
              }, 400);
            }
            return () => {
              if (timer) window.clearInterval(timer);
              if (observer) observer.disconnect();
            };
          }, []);

          return h('div', { className: 'pa-root' },
            h('style', null, CSS),
            h('button', {
              ref: button,
              type: 'button',
              className: 'pa-trigger' + (covered ? ' is-covered' : ''),
              title: '打开哲学年鉴（独立页面；Alt / Ctrl 点击可新窗口打开）',
              'aria-label': '打开哲学年鉴',
              onClick: (event) => {
                if (event.altKey || event.metaKey || event.ctrlKey) {
                  window.open(TARGET, '_blank', 'noopener');
                  return;
                }
                window.location.assign(TARGET);
              },
            },
              h('span', { className: 'pa-glyph' }, h(TuneGlyph, null)),
              h('span', { className: 'pa-label' }, '哲学年鉴'),
            ),
          );
        }

        return ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'philosophical-annals-entry',
          order: 200,
        }, PhilosophicalAnnalsEntry));
      },
    };
  },
});