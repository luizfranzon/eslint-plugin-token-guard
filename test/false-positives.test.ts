import { Preset } from '../src/index.js';
import { describeLegitimate } from './support.js';

// Real code that looks like a violation and is not one. `gaps` lists what is still wrongly reported.

describeLegitimate({
  title: 'anchors, routes and selectors that spell a hex colour',
  ext: 'tsx',
  accepted: [
    'const a = <a href="#facade">x</a>;',
    'const a = <Link to="#add">x</Link>;',
    'const a = <use xlinkHref="#add" />;',
    "location.hash = '#add';",
    "window.location.hash = '#feed';",
    "if (location.hash === '#add') open();",
    "switch (location.hash) { case '#add': open(); }",
    "router.push('#add');",
    "$('#add').show();",
    "$('#add').on('click', open);",
    "page.locator('#add').click();",
    "document.querySelector<HTMLElement>('#add');",
    "root.querySelectorAll('#add, #feed');",
    "const nav = [{ label: 'Add', href: '#add' }];",
    "const nav = [{ label: 'Add', url: '#add' }];",
    "const a = <path fill='url(#fade)' />;",
    "const a = <g clipPath='url(#face)' mask='url(#fade)' />;",
    "const a = <g filter='url(#bad)' />;",
    "const url = '/docs#add';",
    'const url = `/docs/${slug}#add`;',
    "const url = 'https://example.com/#add';",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'references and codes in text',
  ext: 'tsx',
  accepted: [
    "const title = 'Fix the header (#123)';",
    "const title = 'Closes #1234';",
    "const label = 'Pedido #123456';",
    "const label = 'Order #123456 shipped';",
    "const label = 'PR #4821 merged';",
    'const label = `Invoice #${id}`;',
    "const label = 'Tickets #123, #456';",
    "const label = 'Select the color(s)';",
    "const label = 'Escolha a(s) cor(es)';",
    "const html = '&#8226; item';",
    "const label = '#1 best seller';",
    "const a = <p aria-label='Room #101'>x</p>;",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'measurements that describe the world, not the layout',
  ext: 'tsx',
  accepted: [
    "const help = 'The image must be at least 1200px wide';",
    "const help = 'A imagem deve ter no mínimo 1200px de largura';",
    "const product = { name: 'Vase', dimensions: '30cm x 20cm' };",
    "const product = { name: 'Monitor 27in' };",
    "const lens = 'Lente 50mm f/1.8';",
    "const report = 'Receita do 3Q de 2026';",
    "const a = <img alt='Ruler with 10cm marked' src={ruler} />;",
    "const a = <input placeholder='e.g. 12px' />;",
    "import icon from './24px.svg';",
    "const thumb = '/img/24px/home.svg';",
    "const version = 'v1.2em';",
    "const file = 'icon-24px.svg';",
    "const label = 'since the 1990s';",
    'const a = <p>A 12px gap in #fff looks tight.</p>;',
    'const image = { width: 1200, height: 630 };',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'browser APIs that cannot read a CSS variable',
  ext: 'tsx',
  accepted: [
    "new IntersectionObserver(onSee, { rootMargin: '200px' });",
    "new IntersectionObserver(onSee, { rootMargin: '0px 0px -100px 0px', threshold: 0.5 });",
    "const a = <meta name='theme-color' content='#3b4cca' />;",
    "const a = <link rel='mask-icon' href='/m.svg' color='#3b4cca' />;",
    "const a = <input type='color' defaultValue='#000000' />;",
    "const a = <link rel='preload' as='image' imageSizes='(min-width: 48rem) 640px, 100vw' />;",
    "const a = <img sizes='(min-width: 48rem) 640px, 100vw' src={src} />;",
    "const a = <Image sizes='(min-width: 48rem) 640px, 100vw' src={src} />;",
    "const a = <source media='(min-width: 48rem)' srcSet={wide} />;",
    "const viewport = { themeColor: '#3b4cca' };",
    "const color = getComputedStyle(el).getPropertyValue('--color-primary');",
    "const isDark = matchMedia('(prefers-color-scheme: dark)').matches;",
    'const width = el.getBoundingClientRect().width;',
    "window.open(url, 'login', 'width=600,height=700');",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'parsing and formatting values',
  ext: 'ts',
  accepted: [
    'const isHex = /^#[0-9a-f]{6}$/i.test(input);',
    "const n = Number.parseFloat(raw.replace('px', ''));",
    "const isPixel = raw.endsWith('px');",
    'const css = `${Math.round(width)}px`;',
    'const css = `translate(${x}px, ${y}px)`;',
    "const hex = `#${value.toString(16).padStart(6, '0')}`;",
    'const token = `var(--color-${tone})`;',
    "const token = 'var(--space-' + step + ')';",
    "const chars = '#' + hash.slice(0, 6);",
    "const sku = ['A', 'B', 'C'].join('-');",
    'const total = `${count} em estoque`;',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'colour words that are not colours',
  ext: 'tsx',
  accepted: [
    "const fruit = { name: 'orange', stock: 4 };",
    "const user = { lastName: 'Brown', city: 'Orange' };",
    "const car = { brand: 'Coral', year: 2020 };",
    "const carrier = { brandName: 'Orange' };",
    "const a = <Badge color='green'>ok</Badge>;",
    "const a = <Button color='primary' />;",
    "const theme = { colorScheme: 'dark' };",
    "const variants = { tone: { red: 'badge-danger', green: 'badge-success' } };",
    "const a = <p className='text-tan-token'>x</p>;",
    "const person = { familyName: 'Garamond' };",
    "track('color_changed', { value });",
    "const colorLabel = 'Escolha uma cor';",
    "const plan = 'gold';",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'component props and theme objects that already use tokens',
  ext: 'tsx',
  accepted: [
    "const a = <Text fontSize='lg'>x</Text>;",
    "const a = <Text fontSize='body-md' fontWeight='strong'>x</Text>;",
    'const a = <Text fontSize={size}>x</Text>;',
    'const card = { fontSize: theme.text.body, padding: theme.space[4] };',
    "const card = { fontWeight: 'normal' };",
    'const card = { fontSize: null };',
    'const card = { fontWeight: undefined };',
    "const card = { color: 'var(--color-text)', padding: 'var(--space-4)' };",
    "const card = { padding: 'calc(var(--space-4) * 2)' };",
    "const card = { fontSize: 'calc(var(--text-body) * var(--scale-ratio))' };",
    "const chart = { desktop: { color: 'hsl(var(--channels-primary))' } };",
    "const overlay = { background: 'rgb(var(--channels-primary) / 50%)' };",
    "const card = { border: 'var(--border-width) solid var(--color-border)' };",
    'const a = <Stack gap={4} padding={2} />;',
    "const grid = { gridTemplateColumns: '1fr 2fr', width: '100%', height: '100dvh' };",
    'const card = { lineHeight: 1.5, flex: 1, opacity: 0.5, zIndex: 1 };',
    "const a = <circle cx='50%' r={radius} fill='none' stroke='currentColor' />;",
    "const a = <svg viewBox='0 0 24 24' width={24} height={24} />;",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'dynamic values passed through custom properties',
  ext: 'tsx',
  accepted: [
    "const a = <p style={{ '--progress': value }} />;",
    "const a = <p style={{ '--progress': value } as React.CSSProperties} />;",
    "const a = <p style={{ '--progress': `${value}%` } as CSSProperties} />;",
    "const a = <p style={{ '--progress': value } satisfies CSSProperties} />;",
    "const a = <p style={{ ['--progress' as string]: value }} />;",
    "const a = <p style={{ ['--progress']: value }} />;",
    "const a = <p style={{ '--x': `${x}px`, '--y': `${y}px` }} />;",
    "const a = <p style={{ '--delay': `${index * 100}ms` }} />;",
    "const a = <p style={{ '--tone': `var(--color-${tone})` }} />;",
    "const a = <p style={{ '--pad': 'calc(var(--space-4) * 2)' }} />;",
    "el.style.setProperty('--x', `${event.clientX}px`);",
    "el.style.setProperty('--x', String(event.clientX));",
    "document.documentElement.style.setProperty('--header-height', height + 'px');",
    "ref.current?.style.setProperty('--x', x);",
    "ref.current!.style.setProperty('--x', x);",
    "const { style } = document.documentElement; style.setProperty('--x', x);",
    "const visible = el.style.display !== 'none';",
    'const { style, ...rest } = props;',
    'const s = getComputedStyle(el); read(s.color);',
    "map.setStyle('mapbox://styles/a/b');",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'line breaks that are content',
  ext: 'tsx',
  accepted: [
    'const a = <address>Rua A, 10<br />Centro<br />São Paulo</address>;',
    'const a = <p>{lines.map((line) => <span key={line}>{line}<br /></span>)}</p>;',
    'const a = <p><br />{note}<br /></p>;',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'colour words and hex shapes that do not paint',
  ext: 'css',
  accepted: [
    '#facade { display: block; }',
    '.red, .tan { display: block; }',
    'a { animation: gold 1s; view-transition-name: red; container-name: tan; }',
    'a { grid-template-areas: "red gold"; grid-area: gold; }',
    'a { color-scheme: light dark; }',
    'a { transition: color 200ms, background-color 200ms; }',
    'a { will-change: color; transition-property: color, border-color; }',
    'a { background: url(#fade); clip-path: url(#face); }',
    'a { background: url("/img/red-#fff-12px.png"); }',
    'a::after { content: "#fff 12px red"; }',
    '[data-tone="red"] { color: var(--color-red); }',
    'a { mask-image: linear-gradient(black, transparent); }',
    'a { mask-image: linear-gradient(#000, transparent); }',
    'a { -webkit-mask: linear-gradient(#000 0 0) content-box; }',
    'a { mask: url("data:image/svg+xml,%3Csvg fill=\'%23000\'/%3E"); }',
    '@supports (color: color-mix(in srgb, red, blue)) { a { display: block; } }',
    '@supports (background: rgb(0 0 0 / 50%)) { a { display: block; } }',
    'a { color: currentColor; border-color: transparent; background: none; }',
    'a { color: inherit; background: unset; fill: context-fill; }',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'values built only from tokens',
  ext: 'css',
  accepted: [
    'a { font-size: calc(var(--text-body) * var(--scale-ratio)); }',
    'a { font-size: max(var(--text-body), var(--text-title)); }',
    'a { font: var(--weight-bold) var(--text-body) / 1.5 var(--font-body); }',
    'a { font-family: var(--font-body), sans-serif; }',
    'a { color: hsl(var(--channels-primary)); }',
    'a { background: rgb(var(--channels-primary) / 50%); }',
    'a { background: color-mix(in oklab, var(--color-primary) 80%, transparent); }',
    'a { background: linear-gradient(var(--color-primary), var(--color-text)); }',
    'a { border: var(--border-width) solid var(--color-border); }',
    'a { box-shadow: 0 0 0 var(--border-width) var(--color-border); }',
    'a { margin: calc(var(--space-4) * -1); padding: calc(var(--space-4) + var(--space-4)); }',
    'a { margin-inline: max(var(--space-4), env(safe-area-inset-left)); }',
    'a { inset: 0; margin: 0 auto; width: min(100%, var(--width-page)); }',
    'a { padding: var(--space-4, var(--border-width)); }',
    'a { border-color: var(--shadow-color); }',
    'a { color: var(--color-text); background: var(--color-surface); }',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'everyday layout and resets',
  ext: 'css',
  accepted: [
    '*, *::before, *::after { box-sizing: border-box; margin: 0; }',
    'img { display: block; max-width: 100%; height: auto; }',
    'button { font: inherit; color: inherit; background: none; border: 0; }',
    'h1 { font-weight: inherit; font-size: inherit; text-wrap: balance; }',
    'a { grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); }',
    'a { transform: translate(-50%, -50%) rotate(45deg); line-height: 1.5; }',
    'a { width: calc(100% / 3); flex: 1 1 33.333%; aspect-ratio: 16 / 9; }',
    'a { min-height: 100svh; inline-size: fit-content; order: -1; }',
    'a { outline: none; text-decoration: underline; list-style: none; }',
    '@media (prefers-reduced-motion: reduce) { * { animation: none; transition: none; } }',
    '@media print { a { color: inherit; } }',
    '@container card (inline-size > 48rem) { a { display: grid; } }',
    '@layer reset, base; @import "./tokens.css" layer(base);',
    '@media (forced-colors: active) { a { border-color: ButtonText; } }',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'strict preset',
  ext: 'css',
  preset: Preset.Strict,
  accepted: [
    '@media (prefers-reduced-motion: reduce) { * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }',
    'a { transition-duration: 0s; animation-delay: 0ms; }',
    'a { filter: brightness(var(--hover-brightness)); }',
    'a { transform: scale(var(--press-scale)); }',
    'a { transform: scale(100%); }',
    'a { transform: scaleX(-1); }',
    'a { opacity: var(--opacity-disabled); z-index: auto; }',
    'a { z-index: 0; isolation: isolate; }',
    'a { box-shadow: none; }',
    'a { box-shadow: var(--shadow-card), var(--shadow-card); }',
    '@media (min-width: 48rem) { a { display: grid; } }',
    '@media (width >= 48rem) { a { display: grid; } }',
    '@media (48rem <= width < 64rem) { a { display: grid; } }',
    '@container (inline-size > 48rem) { a { display: grid; } }',
    '@keyframes pop { 50% { opacity: 0.5; } }',
    '@keyframes pop { 50% { transform: scale(1.05); } }',
    'a { padding: calc(var(--space-4) * 2); padding: calc(var(--space-4) / 2); }',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'strict preset in scripts',
  ext: 'ts',
  preset: Preset.Strict,
  accepted: [
    'const card = { zIndex: 0 };',
    "const card = { zIndex: 'auto', boxShadow: 'none' };",
    'const card = { transitionDuration: 0 };',
    "const query = '(min-width: 48rem)';",
    "const label = 'Resposta em 200ms';",
    'setTimeout(close, 200);',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'values the project allows',
  ext: 'css',
  options: { allowValues: ['1px', '-1px'] },
  accepted: [
    '.sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; }',
    'a { border: 1px solid var(--color-border); }',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'Astro files',
  ext: 'astro',
  accepted: [
    '<style define:vars={{ progress }}>p { width: var(--progress); }</style>',
    `---
const { title } = Astro.props;
---
<h1 class="title">{title}</h1>
<style>.title { color: var(--color-text); }</style>`,
    '<Chart client:visible={{ rootMargin: "200px" }} />',
    '<meta name="theme-color" content="#3b4cca" />',
    '<p>The gap is 12px and the colour is #fff.</p>',
    '<a href="#add" class:list={[\'link\', { active }]}>Add</a>',
    '<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M0 0h24v24H0z" /></svg>',
    '<svg><defs><linearGradient id="fade" /></defs><rect fill="url(#fade)" /></svg>',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'whole files written the right way',
  ext: 'tsx',
  accepted: [
    `import { useEffect, useRef, type CSSProperties } from 'react';
import styles from './progress.module.css';

interface ProgressProps {
  value: number;
  label: string;
}

export function Progress({ value, label }: ProgressProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.style.setProperty('--progress', String(value));
  }, [value]);

  const vars = { '--progress': value } as CSSProperties;
  return (
    <div ref={ref} className={styles.track} style={vars} role="progressbar" aria-valuenow={value}>
      <span className={styles.label}>{label} (#{value})</span>
    </div>
  );
}`,
    `import { cva } from 'class-variance-authority';

export const badge = cva('badge', {
  variants: {
    tone: { red: 'badge--danger', green: 'badge--success' },
    size: { sm: 'badge--sm', lg: 'badge--lg' },
  },
  defaultVariants: { tone: 'green', size: 'sm' },
});

export const Badge = ({ tone, size, children }) => (
  <span className={badge({ tone, size })}>{children}</span>
);`,
    `const palette = getComputedStyle(document.documentElement);

export function drawChart(ctx: CanvasRenderingContext2D, points: number[]) {
  const step = ctx.canvas.width / points.length;
  ctx.strokeStyle = palette.getPropertyValue('--color-primary');
  ctx.lineWidth = 2;
  ctx.beginPath();
  points.forEach((point, index) => ctx.lineTo(index * step, point));
  ctx.stroke();
}`,
  ],
  gaps: [],
});

describeLegitimate({
  title: 'whole stylesheets written the right way',
  ext: 'css',
  accepted: [
    `@layer components {
  .card {
    display: grid;
    gap: var(--space-4);
    padding: calc(var(--space-4) * 2) var(--space-4);
    color: var(--color-text);
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border);
    box-shadow: var(--shadow-card);
    font: var(--weight-bold) var(--text-body) / 1.5 var(--font-body);
    transition: border-color var(--duration-fast) ease;
  }

  .card:is(:hover, :focus-visible) {
    border-color: color-mix(in oklab, var(--color-primary) 80%, transparent);
  }

  .card > img {
    inline-size: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
  }
}

@media (min-width: 48rem) {
  .card { grid-template-columns: 1fr 2fr; }
}`,
  ],
  gaps: [],
});

describeLegitimate({
  title: 'other forms of the same patterns',
  ext: 'tsx',
  accepted: [
    "navigate('#face');",
    "history.replace('#cafe');",
    "this.router.push('#add');",
    "const a = <NavLink to={open ? '#add' : '#feed'}>x</NavLink>;",
    "jQuery('#add .row').hide();",
    'const url = `${base}/docs#add`;',
    "const a = <rect fill={'url(#fade)'} />;",
    "const a = { fill: 'url(#fade)' };",
    "const text = 'Pedidos #123, #456 e #789';",
    "const text = 'Nota #12345678 emitida';",
    "const text = 'Mesa 120 x 80 cm';",
    "const box = { size: '1200x630px' };",
    "const text = 'Tela de 27in';",
    "const text = 'Água a 10cm do chão';",
    "const text = 'Use at least 16px: smaller text is hard to read';",
    "import logo from '@/assets/24px/logo.svg';",
    "const a = <button title='Ruler, 10cm' aria-label='Ruler, 10cm' />;",
    "export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#000000' }] };",
    "export const metadata = { themeColor: '#3b4cca' } satisfies Metadata;",
    "const a = <input type='color' value={value ?? '#000000'} />;",
    "const a = <Text fontSize={large ? 'xl' : 'md'}>x</Text>;",
    "const a = <Text fontSize={{ base: 'sm', md: 'lg' }}>x</Text>;",
    "const chart = { color: 'hsla(var(--channels-primary), 0.5)' };",
    "const chart = { color: 'oklch(var(--channels-primary) / var(--opacity-disabled))' };",
    "const a = <p style={{ '--progress': value, '--tone': 'var(--color-text)' } as React.CSSProperties & Vars} />;",
    'const a = <p style={{ [`--${name}`]: value } as CSSProperties} />;',
    "const card = { fontSize: 'max(var(--text-body), var(--text-title))' };",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'other forms of the same patterns in strict',
  ext: 'css',
  preset: Preset.Strict,
  accepted: [
    'a { transform: translate(-50%, -50%) scale(var(--press-scale)); }',
    'a { transform: scale(var(--press-scale), 1); }',
    'a { backdrop-filter: saturate(var(--hover-brightness)); }',
    'a { transition-duration: 0s, var(--duration-fast); }',
    'a { transition-duration: calc(var(--duration-fast) * 2); }',
    '@media (width > 48rem) and (width <= 64rem) { a { display: grid; } }',
    '@container card (48rem <= inline-size <= 64rem) { a { display: grid; } }',
    '@keyframes pop { from { scale: 0.95; } }',
    'a { mask-border-source: linear-gradient(#000, transparent); }',
    'a { z-index: max(var(--layer-dialog), var(--layer-dialog)); }',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'code near the values that are now followed',
  ext: 'tsx',
  accepted: [
    "function Badge({ color = 'green' }) { return <span className={`badge--${color}`} />; }",
    "const colors = ['red', 'green', 'blue'];",
    "const statusColors = { active: 'green', blocked: 'red' };",
    "const colors = { primary: 'var(--color-primary)', text: 'currentColor' };",
    "enum Color { Red = 'red', Green = 'green' }",
    "const getColor = (tone) => (tone === 'ok' ? 'green' : 'red');",
    "function getColor() { return 'var(--color-text)'; }",
    "class Badge { color = 'primary'; }",
    'function Stack({ gap = 4, padding = 2 }) { return gap + padding; }',
    "function Title({ fontSize = 'lg' }) { return <Text fontSize={fontSize} />; }",
    "const size = 'lg'; const a = <Text fontSize={size}>x</Text>;",
    "const team = { outline: 'Red team wins', border: 'Mexico' };",
    "const product = { color: 'navy blue', background: 'story of the brand' };",
    "const list = { filter: 'gold', content: 'red apples' };",
    "const card = { background: 'url(/red.png) center / cover no-repeat' };",
    "const card = { border: 'none', outline: 'thin solid currentColor' };",
    "const card = { transition: 'color var(--duration-fast)' };",
    "const card = { font: 'inherit' };",
    "const a = <Text font='mono' />;",
    "const card = { fontFamily: 'var(--font-body), sans-serif' };",
    "const card = { fontFamily: 'var(--font-body, sans-serif)' };",
    'const tones = { sm: 1, lg: 2 }; const n = tones.sm + 1;',
    "const label = `${count > 1 ? 'items' : 'item'}`;",
    "const path = `/users/${isAdmin ? 'admin' : 'me'}#top`;",
    "const id = '#' + (open ? 'menu' : 'close');",
    "const code = prefix + (ok ? '200' : '500');",
    "const text = decodeURIComponent('caf%C3%A9');",
    'const total = items.at(-1) ?? 0;',
    'let margin = 0; margin = compute(); const card = { margin };',
    "const card = { margin: '0', padding: inset ? 0 : 'var(--space-4)' };",
    'const card = { borderWidth: 0, outlineOffset: 0 };',
    "const user = $('.user').attr('data-color', 'x');",
    "const color = $('.card').css('color');",
    "$('.card').css('--progress', value);",
    "$('.card').css({ '--progress': value });",
    "const sheet = theme.css({ base: { color: 'var(--color-text)' } });",
    "React.createElement('p', { className: 'card' }, 'x');",
    "React.createElement('p', { style: { '--progress': value } });",
    "const props = { className: 'card' }; const a = <p {...props} />;",
    'const a = <p {...(on ? { hidden: true } : {})} />;',
    "const a = <p {...{ style: { '--progress': value } }} />;",
    "const a = <animate attributeName='opacity' values='0;1' />;",
    "const a = <animate attributeName='fill' to='currentColor' />;",
    "const a = <button onClick={() => el.classList.add('is-open')} />;",
    "player.animate('jump');",
    'const { style } = props; const next = { ...style };',
    'let s; s = theme.style; read(s.color);',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'CSS-in-JS and class names that use tokens',
  ext: 'tsx',
  accepted: [
    `const Card = styled.div\`
  color: var(--color-text);
  padding: \${({ theme }) => theme.space[4]};
  \${mixin}
  \${mixin};
  &:hover { color: \${hover}; }
\`;`,
    `const Card = styled(Box)<Props>\`
  // the card
  \${media.lg} { display: grid; }
  width: \${w}%;
  transform: translate(\${x}px, \${y}px);
\`;`,
    'const fade = keyframes`from { opacity: 0; } to { opacity: 1; }`;',
    'const query = gql`query { user { color } }`;',
    'const text = html`<p class="red">${name}</p>`;',
    'const message = `Olá ${name}, seu pedido { ${id} } chegou`;',
    'const json = `{ "color": "${color}" }`;',
    'const code = `function ${name}() { return a ? b : c; }`;',
    '<p className="text-red-500 bg-[var(--color-surface)] p-4 font-bold" />;',
    '<p className="bg-[--color-surface] font-[family-name:var(--font-body)] w-[50%]" />;',
    '<p className="grid-cols-[1fr_auto] data-[state=open]:block text-[length:var(--text-body)]" />;',
    '<p className="[mask-type:luminance] [&>svg]:block shadow-[var(--shadow-card)]" />;',
    "const md = 'See [red](https://example.com) and [note:gold]';",
    "const icon = 'data:image/svg+xml,%3Csvg fill=%22currentColor%22/%3E';",
    "const pixel = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';",
    "const glob = 'src/**/*.css'; const c = 'var(--color-text)'; const other = '**/*.ts';",
    "const html = 'a<br>b<br/>c';",
    "const a = <p>one<br />{' '}two<br /></p>;",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'CSS near the values that are now followed',
  ext: 'css',
  accepted: [
    'a { text-decoration: underline; text-decoration-color: currentColor; }',
    'a::before { content: counter(gold) "red"; list-style: tan inside; }',
    'a { background-image: url(/red.png), linear-gradient(var(--color-primary), transparent); }',
    'a { filter: blur(0) url(#red); }',
    'a { --font-size-lg: var(--text-title); --font-display: swap; --font-weight: var(--weight-bold); }',
    'a { --font-heading: var(--font-body); font-family: var(--font-heading), serif; }',
    'a { font: italic var(--weight-bold) var(--text-body) / 1.5 var(--font-body), sans-serif; }',
    'a { font-family: var(--font-body, system-ui, sans-serif); }',
    'a { background: var(--color-surface) url(/a.png) var(--space-4) center; }',
    'a { color: var(--color-text); background: var(--color-text) url(/a.png); }',
    'a::before { content: "\\2014"; } .a\\:b, .w-1\\/2 { display: block; }',
    '@apply-like { a { display: block; } } a { @apply flex p-4 text-red-500; }',
    '@function --double(--x) { result: calc(var(--x) * 2); }',
    'a { border-image: url(/red.png) 30 round; }',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'strict CSS near the values that are now followed',
  ext: 'css',
  preset: Preset.Strict,
  accepted: [
    'a { transition: color var(--duration-fast) ease; animation: spin var(--duration-fast) infinite; }',
    'a { transition: color 0s; }',
    'a { filter: invert(1) grayscale(100%); }',
    'a { transform: matrix(1, 0, 0, 1, 10, 0); }',
    'a { width: calc(100% * 2 / 3); margin: calc(var(--space-4) / 2); }',
    'a { background: rgb(var(--channels-primary) / 0.5); }',
    '@custom-media --wide (min-width: 48rem);',
  ],
  gaps: [],
});

describeLegitimate({
  title: 'functions, lookups and uses that decide no value',
  ext: 'tsx',
  accepted: [
    "const labels = ['a', 'b'].map((x) => x + x).join(', ');",
    'const total = [1, 2].reduce((a, b) => a + b, 0);',
    "const query = ['a', 'b'].map((key) => `${key}=1`).join('&');",
    "const cls = { sm: 'badge--sm', lg: 'badge--lg' }; const a = <p className={`badge ${cls[size]}`} />;",
    "const anchors = { a: 'faq', b: 'decade' }; const a = <a href={`#${anchors[key]}`}>x</a>;",
    'const spans = { sm: 1, lg: 2 }; const a = `span ${spans[size]}`;',
    "const widths = { sm: '25', lg: '50' }; const a = `${widths[size]}%`;",
    "const tones = { ok: 'primary', bad: 'text' }; const c = `var(--color-${tones[tone]})`;",
    "const token = (name) => `var(--color-${name})`; const c = token('primary');",
    'const issue = (n) => `#${n}`; const label = issue(123456);',
    'const issues = { a: 1234, b: 5678 }; const label = `#${issues[key]}`;',
    "const m = new Map([['color', 'green'], ['size', 'lg']]);",
    "const m = new Map([['color', 'var(--color-text)'], ['padding', 0]]);",
    "const since = new Map([['font-family', '10:2015'], ['font-size', '10:2015']]);",
    "const names = new Map([['en', 'English'], ['pt', 'Português']]);",
    'function read(s: CSSStyleDeclaration) { return s.color; } read(getComputedStyle(el));',
    "function move(s: CSSStyleDeclaration, x: number) { s.setProperty('--x', String(x)); } move(el.style, 1);",
    'function log(s) { s.color = x; } log(state);',
    'const a = <p><br /><span className="icon" /><br /></p>;',
    'const a = <p><br /><Icon /><br /></p>;',
    'const a = <p><br /><span>text</span><br /></p>;',
    'const a = <p><br /><img /><br /></p>;',
    "const Badge = ({ color = 'green' }) => <span className={styles[color]} />;",
    "const Badge = ({ color = 'green' }) => <Chip color={color} />;",
    "const Badge = ({ color = 'green' }) => <span data-color={color} />;",
    "const colors = { ok: 'green' }; const a = <Chip color={colors[status]} />;",
    "const names = { ok: 'green', bad: 'red' }; const color = names[status];",
    "const names = { ok: 'green', bad: 'red' }; const color = status && names[status];",
    "const pick = (s) => (s ? 'green' : 'red'); const color = pick(status);",
    "const pick = (s) => (s ? 'green' : 'red'); const a = <Chip color={pick(s)} />;",
    "const pick = (s) => (s ? 'green' : 'red'); const chip = { color: pick(status) };",
    'const wait = (ms) => new Promise((done) => setTimeout(done, ms)); await wait(200);',
    'const walk = (n) => (n > 0 ? walk(n - 1) + walk(n - 2) : 1); const total = walk(30);',
    "async function load(x) { return `#${x}`; } const c = load('ff0000');",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'a family after the token only shows when the token font cannot',
  ext: 'css',
  accepted: [
    'a { font-family: var(--font-body), Lobster; }',
    'a { font-family: var(--font-body), Arial, sans-serif; }',
  ],
  gaps: [],
});
