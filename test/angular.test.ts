import { fileURLToPath } from 'node:url';
import templateProcessors from '@angular-eslint/eslint-plugin-template';
import * as templateParser from '@angular-eslint/template-parser';
import tsParser from '@typescript-eslint/parser';
import { ESLint, type Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import plugin, { MessageId, RuleId } from '../src/index.js';

// The angular preset next to the parser and processor of angular-eslint, as a consumer would set it up.
const cwd = fileURLToPath(new URL('./fixtures', import.meta.url));
const { processors } = templateProcessors as unknown as ESLint.Plugin;
const eslint = new ESLint({
  cwd,
  overrideConfigFile: true,
  overrideConfig: [
    {
      files: ['**/*.ts'],
      languageOptions: { parser: tsParser as Linter.Parser },
      processor: processors?.['extract-inline-html'] as Linter.Processor,
    },
    { files: ['**/*.html'], languageOptions: { parser: templateParser as Linter.Parser } },
    ...plugin.configs.angular,
    ...plugin.configs.scss,
    { settings: { 'token-guard': { tokensFiles: ['design-system.css'] } } },
  ],
});

async function lint(code: string, filePath: string): Promise<Linter.LintMessage[]> {
  const [result] = await eslint.lintText(code, { filePath });
  const messages = result?.messages ?? [];
  expect(messages.filter((message) => message.fatal)).toEqual([]);
  return messages;
}

const findIds = async (code: string, filePath: string) =>
  (await lint(code, filePath)).map(({ messageId }) => messageId);

const inTemplate = (code: string) => findIds(code, 'sample.html');

const component = (metadata: string, body = '') =>
  `import { Component } from '@angular/core';\n@Component({ selector: 'app-card', ${metadata} })\nexport class Card { ${body} }\n`;

const inComponent = (metadata: string, body?: string) => findIds(component(metadata, body), 'sample.ts');

describe('Angular templates', () => {
  it.each([
    [MessageId.InlineAttribute, '<p style="display: none">x</p>'],
    [MessageId.InlineAttribute, '<p style="color: {{ tone }}">x</p>'],
    [MessageId.InlineAttribute, '<p [style]="styles">x</p>'],
    [MessageId.InlineAttribute, '<p [style.color]="tone">x</p>'],
    [MessageId.InlineAttribute, '<p [style.width.px]="width">x</p>'],
    [MessageId.InlineAttribute, '<p [attr.style]="styles">x</p>'],
    [MessageId.InlineAttribute, '<p [ngStyle]="{ color: tone }">x</p>'],
    [MessageId.InlineAttribute, '<p [style.--brand]="\'tomato\'">x</p>'],
    [MessageId.InlineAttribute, '<p [style.--gap.px]="13">x</p>'],
    [MessageId.InlineAttribute, '<p style="--a: {{ a }}; color: red">x</p>'],
    [MessageId.InlineScript, '<button (click)="box.style.color = tone">x</button>'],
    [MessageId.InlineMarkup, '<p [innerHTML]="\'<b style=color:red>x</b>\'"></p>'],
    [MessageId.Color, '<p [style.color]="\'tomato\'">x</p>'],
    [MessageId.Color, '<p [ngStyle]="{ color: on ? \'tomato\' : tone }">x</p>'],
    [MessageId.Size, '<p [style.padding]="\'13px\'">x</p>'],
    [MessageId.Size, '<p [style.width.px]="13">x</p>'],
    [MessageId.Size, '<p [ngStyle]="{ \'width.px\': 13 }">x</p>'],
    [MessageId.Color, '<svg><path fill="tomato" /></svg>'],
    [MessageId.Color, '<svg><path [attr.fill]="\'tomato\'" /></svg>'],
    [MessageId.Color, '<svg><path [attr.fill]="on ? \'tomato\' : tone" /></svg>'],
    [MessageId.Color, '<svg><path fill="{{ \'tomato\' }}" /></svg>'],
    [MessageId.Color, '<svg><path fill="#{{ \'ff6600\' }}" /></svg>'],
    [MessageId.Font, '<svg><text font-size="14">x</text></svg>'],
    [MessageId.Color, '<td bgcolor="tomato">x</td>'],
    [MessageId.Color, '<font color="tomato">x</font>'],
    [MessageId.Color, '<app-chip tint="#ff6600" />'],
    [MessageId.Color, '<app-chip [tint]="\'#ff6600\'" />'],
    [MessageId.Color, '<p class="text-[#ff6600]">x</p>'],
    [MessageId.Color, '<p [class.text-[#ff6600]]="on">x</p>'],
    [MessageId.Color, '<p [ngClass]="{ \'text-[#ff6600]\': on }">x</p>'],
    [MessageId.Color, '<p [class]="[\'text-[#ff6600]\']">x</p>'],
    [MessageId.Color, "@let brandColor = 'tomato';"],
    [MessageId.Color, "@let brand = '#ff' + '6600';"],
    [MessageId.Color, '@if (on) { <svg><path fill="tomato" /></svg> }'],
    [MessageId.Color, '@if (on) { x } @else { <svg><path fill="tomato" /></svg> }'],
    [MessageId.Color, '@for (c of colors; track c) { <svg><path fill="tomato" /></svg> }'],
    [MessageId.Color, "@for (c of ['#ff6600']; track c) { {{ c }} }"],
    [MessageId.Color, '@for (c of colors; track c) { x } @empty { <svg><path fill="tomato" /></svg> }'],
    [MessageId.Color, '@switch (a) { @case (1) { <svg><path fill="tomato" /></svg> } }'],
    [MessageId.Color, '@defer { <svg><path fill="tomato" /></svg> }'],
    [MessageId.Color, '@defer { x } @placeholder { <svg><path fill="tomato" /></svg> }'],
    [MessageId.Color, '<svg *ngIf="on"><path fill="tomato" /></svg>'],
    [MessageId.Color, '<p *paint="\'#ff6600\'">x</p>'],
    [MessageId.Color, '<ng-template><svg><path fill="tomato" /></svg></ng-template>'],
    [MessageId.Color, '<ng-content><svg><path fill="tomato" /></svg></ng-content>'],
    [MessageId.Color, '<button (click)="paint(\'#ff6600\')">x</button>'],
    [MessageId.Color, '<style>\n  p { color: tomato; }\n</style>'],
    [MessageId.Color, '<style>\n  // in Sass\n  p { b { color: tomato; } }\n</style>'],
    [MessageId.UnknownToken, '<style>p { color: var(--color-nope); }</style>'],
    [MessageId.RepeatedBr, '<p>a<br><br>b</p>'],
    [MessageId.RepeatedBr, '@if (on) { <br /> <br /> }'],
  ])('reports %s: %s', async (id, code) => {
    expect(await inTemplate(code)).toContain(id);
  });

  it.each([
    '<p class="card">x</p>',
    '<p [class]="tone" [class.is-open]="open" [ngClass]="{ active: on }">x</p>',
    '<p [style.--progress]="value">x</p>',
    '<p [style.--progress.%]="value">x</p>',
    '<p [style.--size.px]="width()">x</p>',
    '<p [style]="{ \'--progress\': value }">x</p>',
    '<p [ngStyle]="{ \'--progress\': value }">x</p>',
    '<p style="--progress: {{ value }}">x</p>',
    '<p style="--progress: {{ value }}px; --total: 3">x</p>',
    '<svg><path fill="currentColor" [attr.stroke]="tone" /></svg>',
    '<svg><path fill="var(--color-primary)" /></svg>',
    '<svg><path fill="{{ tone }}" /></svg>',
    // Angular Material names a palette here
    '<button mat-button color="primary">x</button>',
    '<button mat-button [color]="\'accent\'">x</button>',
    '<mat-icon color="warn" />',
    '<app-text fontSize="lg" />',
    "<p>12px of #fff and {{ '#fff' }}</p>",
    "<p>{{ date | date: 'HH:mm' }}</p>",
    '<a href="#add" routerLink="/docs" fragment="add">x</a>',
    '<a href="/docs#{{ id }}">x</a>',
    '<img src="a.png" sizes="(max-width: 40em) 100vw" alt="10px #fff" />',
    '<input type="color" value="#ff6600" />',
    '<input type="color" [value]="\'#ff6600\'" />',
    '<input placeholder="#ff6600" title="12px" />',
    '<meta name="theme-color" content="#ff6600" />',
    '<button (click)="open.set(!open()); save($event)">x</button>',
    '<input [(ngModel)]="color" (color)="pick(\'red\')" />',
    '@if (items.length > 12; as total) { {{ total }} } @else if (a?.b!.c ?? d[0]) { x }',
    "@switch (size) { @case ('sm') { a } @default { b } }",
    '<!-- <style>p { color: tomato }</style> <p style="color: red"> -->',
    '<style>p { color: var(--color-primary); }</style>',
    '<p>a<br>b<br>c</p>',
    '<p>a</p>\n<!-- eslint-disable-next-line token-guard/no-repeated-br -- postal address -->\n<br>\n<br>',
  ])('accepts %s', async (code) => {
    expect(await inTemplate(code)).toEqual([]);
  });

  it('points at the value, not at the element', async () => {
    const [message] = await lint('<svg>\n  <path fill="tomato" />\n</svg>', 'sample.html');
    expect(message).toMatchObject({ line: 2, column: 15, endLine: 2, endColumn: 21 });
  });

  it('points at the declaration inside <style>, also in a file from Windows', async () => {
    const [message] = await lint('<p>x</p>\r\n<style>\r\n  p { color: tomato; }\r\n</style>', 'sample.html');
    expect(message).toMatchObject({ line: 3, column: 7, ruleId: RuleId.NoLiteralCss });
  });

  it('reports each value once', async () => {
    expect(await inTemplate('<svg *ngIf="on"><path fill="#ff6600" /></svg>')).toEqual([MessageId.Color]);
    expect(await inTemplate('<app-chip [(tint)]="tones[\'#ff6600\']" />')).toEqual([MessageId.Color]);
  });

  it('asks for an HTML comment to keep repeated breaks', async () => {
    const [message] = await lint('<br><br>', 'sample.html');
    expect(message?.message).toContain(
      '<!-- eslint-disable-next-line token-guard/no-repeated-br -- reason -->',
    );
  });
});

// Values disguised with what only Angular has.
describe('evasions in Angular templates', () => {
  it.each([
    [MessageId.Color, '@let picked = \'tomato\'; <svg><path [attr.fill]="picked" /></svg>'],
    [MessageId.Color, "@let start = '#ff'; @if (on) { <svg><path [attr.fill]=\"start + '6600'\" /></svg> }"],
    [MessageId.Color, "@for (c of ['tomato', 'gold']; track c) { <svg><path [attr.fill]=\"c\" /></svg> }"],
    [MessageId.Color, '<svg *ngFor="let c of [\'tomato\']"><path [attr.fill]="c" /></svg>'],
    [MessageId.Color, '<svg><path [attr.fill]="\'tomato\' | lowercase" /></svg>'],
    [MessageId.Color, "<svg><path [attr.fill]=\"['tomato', 'gold'][index]\" /></svg>"],
    [MessageId.Color, '<svg><path bind-attr.fill="\'tomato\'" /></svg>'],
    [MessageId.Color, '<svg><path fill="&#116;omato" /></svg>'],
    [MessageId.Color, "<p [ngClass]=\"['bg-[' + 'tomato]']\">x</p>"],
    [MessageId.InlineAttribute, '@let gap = 13; <p [style.--gap]="gap + \'px\'">x</p>'],
    [MessageId.InlineAttribute, '<p style="--size: {{ 13 }}px">x</p>'],
    [MessageId.InlineAttribute, '<p STYLE="color: red">x</p>'],
    [MessageId.RepeatedBr, "<p>a<br>{{ '' }}<br>b</p>"],
  ])('reports %s: %s', async (id, code) => {
    expect(await inTemplate(code)).toContain(id);
  });

  it.each([
    "@let word = 'tomato'; <p>{{ word }}</p>",
    '@let token = \'var(--color-primary)\'; <svg><path [attr.fill]="token" /></svg>',
    '@let word = \'tomato\'; <ng-template let-word><svg><path [attr.fill]="word" /></svg></ng-template>',
    '@let word = \'tomato\'; @for (word of list; track word) { <svg><path [attr.fill]="word" /></svg> }',
    '@let word = \'tomato\'; <svg><path [attr.fill]="theme.word" /></svg>',
    '<a [queryParams]="{ color: \'red\' }">x</a>',
    "<svg><path [attr.fill]=\"size === 'red' ? 'currentColor' : 'none'\" /></svg>",
    "<p>a<br>{{ ' x ' }}<br>b</p>",
  ])('accepts %s', async (code) => {
    expect(await inTemplate(code)).toEqual([]);
  });
});

describe('Angular components', () => {
  it.each([
    [MessageId.Color, 'styles: `p { color: tomato; }`'],
    [MessageId.Color, "styles: 'p { color: #ff6600; }'"],
    [MessageId.Size, "styles: ['p { margin: 13px; }']"],
    [MessageId.Color, 'template: \'<svg><path fill="tomato" /></svg>\''],
    [MessageId.InlineAttribute, "template: `<p style='color: red'>x</p>`"],
    [MessageId.InlineAttribute, "template: '', host: { style: 'color: red' }"],
    [MessageId.InlineAttribute, "template: '', host: { '[style.color]': 'tone' }"],
    [MessageId.InlineAttribute, "template: '', host: { '[style]': 'styles' }"],
    [MessageId.InlineAttribute, "template: '', host: { '[attr.style]': 'styles' }"],
    [MessageId.InlineAttribute, "template: '', host: { '[style.--tone]': \"on ? 'tomato' : tone\" }"],
    [MessageId.InlineAttribute, "template: '', host: { '[style.--size.px]': '13' }"],
    [MessageId.InlineScript, "template: '', host: { '(click)': '$event.target.style.color = tone' }"],
    [MessageId.Color, "template: '', host: { '[attr.fill]': \"'tomato'\" }"],
    [MessageId.Color, "styles: `p { ${'color: tomato'}; }`"],
  ])('reports %s: %s', async (id, metadata) => {
    expect(await inComponent(metadata)).toEqual([id]);
  });

  it.each([
    [MessageId.InlineAttribute, "@HostBinding('style.color') tone = this.pick();"],
    [MessageId.InlineScript, "paint() { this.renderer.setStyle(this.el, 'color', this.tone); }"],
    [MessageId.InlineScript, "paint() { this.renderer.setAttribute(this.el, 'style', this.tone); }"],
    [MessageId.InlineScript, 'paint() { this.el.nativeElement.style.color = this.tone; }'],
    [MessageId.Color, "paint() { this.renderer.setStyle(this.el, 'color', 'tomato'); }"],
    [MessageId.Color, "fade = trigger('fade', [state('in', style({ backgroundColor: 'tomato' }))]);"],
    [MessageId.Color, "readonly tint = input('#ff6600');"],
    [MessageId.InlineAttribute, '@HostBinding(`style.color`) tone = this.pick();'],
    [MessageId.InlineAttribute, "@HostBinding('style.--size.px') size = 13;"],
    [MessageId.InlineScript, "paint() { this.renderer.removeStyle(this.el, 'color'); }"],
    [MessageId.InlineScript, "paint() { this.renderer.setProperty(this.el, 'style', this.tone); }"],
    [MessageId.InlineScript, "paint() { this.renderer['setStyle'](this.el, 'color', this.tone); }"],
    [MessageId.InlineScript, 'css = this.sanitizer.bypassSecurityTrustStyle(this.tone);'],
    [MessageId.Color, "@HostBinding('attr.fill') tone = 'tomato';"],
    [MessageId.Color, "brandColor = signal('tomato');"],
    [MessageId.Color, "brandColor = signal<string>('tomato');"],
    [MessageId.Color, "brandColor = model('tomato');"],
    [MessageId.Color, "brandColor = computed(() => (this.on() ? 'tomato' : this.tone()));"],
    [MessageId.Color, "brandColor = computed(() => { return 'tomato'; });"],
    [MessageId.Color, "brandColors = signal(['tomato', 'gold']);"],
    [MessageId.Font, 'fontSize = signal(13);'],
    [MessageId.Color, "make(ref) { ref.setInput('brandColor', 'tomato'); }"],
    [MessageId.Color, "make() { create(Chip, { bindings: [inputBinding('brandColor', () => 'tomato')] }); }"],
    [MessageId.Color, "paint() { this.brandColor.set('tomato'); }"],
    [MessageId.Color, "paint() { this.brandColor.update(() => 'tomato'); }"],
  ])('reports %s in the class: %s', async (id, body) => {
    expect(await inComponent("template: ''", body)).toContain(id);
  });

  // elements reached through the queries of a component
  it.each([
    "@ViewChild('box') box; paint() { this.box.nativeElement.style.color = this.tone; }",
    "@ViewChild('box') set box(el) { el.nativeElement.style.color = this.tone; }",
    "@ViewChildren('box') all; paint() { this.all.forEach((i) => (i.nativeElement.style.color = this.tone)); }",
    "@ViewChildren('box') all; paint() { this.all.forEach(({ nativeElement: { style } }) => { style.color = this.tone; }); }",
    "@ContentChildren('box') all; paint() { for (const { nativeElement } of this.all) nativeElement.style.color = this.tone; }",
    "box = viewChild.required('box'); paint() { this.box().nativeElement.style.color = this.tone; }",
    "box = viewChild.required('box'); paint() { const { nativeElement: { style } } = this.box(); style.color = this.tone; }",
    "all = viewChildren('box'); paint() { this.all().forEach((i) => i.nativeElement.style.setProperty('color', this.tone)); }",
    "all = contentChildren('box'); paint() { this.all()[0].nativeElement.setAttribute('style', this.tone); }",
  ])('reports a style written through a query: %s', async (body) => {
    expect(await inComponent("template: ''", body)).toEqual([MessageId.InlineScript]);
  });

  it.each([
    "@ViewChild('face') box; @ViewChildren('add') all; face = viewChild('face');",
    "box = viewChild('box'); read() { return getComputedStyle(this.box().nativeElement).color; }",
    "box = viewChild('box'); read() { const { nativeElement: { style } } = this.box(); return style.color; }",
    "box = viewChild('box'); move() { this.box().nativeElement.style.setProperty('--progress', this.value()); }",
    "chip = viewChild(Chip); make(ref) { this.chip().open.set(true); ref.setInput('color', 'primary'); }",
  ])('accepts a query that writes no style: %s', async (body) => {
    expect(await inComponent("template: ''", body)).toEqual([]);
  });

  it.each([
    ["styles: 'p { color: var(--color-primary); }', template: '<p>12px of #fff</p>'", ''],
    ['template: \'<a href="#add">x</a>\'', ''],
    ["template: '', host: { class: 'card', '[class.open]': 'open', '(click)': 'toggle()' }", ''],
    ["template: '', host: { '[style.--progress]': 'value', style: '--total: 3' }", ''],
    ["template: ''", "@HostBinding('style.--progress') value = 1; @HostBinding('class.open') open = true;"],
    ["template: ''", "paint() { this.renderer.setStyle(this.el, '--progress', this.value); }"],
    ["template: ''", "load() { this.map.setStyle('mapbox://styles/a'); this.layer.setStyle({ weight }); }"],
    ["template: '', host: { '[attr.fill]': \"size === 'red' ? 'none' : 'currentColor'\" }", ''],
    ["template: '', host: { '[style.--tone]': \"on ? 'var(--color-primary)' : tone\" }", ''],
    [
      "template: ''",
      "color = signal('green'); fontSize = input('lg'); brandColor = signal('var(--color-primary)');",
    ],
    ["template: ''", "count() { this.colors.set('tomato', 1); this.size.set('tomato'); }"],
    ["template: ''", "label() { this.renderer.setAttribute(this.el, 'aria-label', '12px'); }"],
    ["template: '<p [style.--bar]=\"value\">x</p>', styles: 'p { width: calc(var(--bar) * 1%); }'", ''],
  ])('accepts %s %s', async (metadata, body) => {
    expect(await inComponent(metadata, body)).toEqual([]);
  });

  it('points at the declaration in an inline stylesheet', async () => {
    const code = component('template: "",\n  styles: `\n    p {\n      color: tomato;\n    }\n  `');
    const [message] = await lint(code, 'sample.ts');
    expect(message).toMatchObject({ line: 5, column: 7, ruleId: RuleId.NoLiteralCss });
  });

  it('knows the variables that the template sets for the stylesheet next to it', async () => {
    const code = '.bar { width: calc(var(--progress) * 1%); height: var(--nope); }';
    const names = (await lint(code, 'angular/bar.scss')).map(({ message }) => /"(.*?)"/.exec(message)?.[1]);
    expect(names).toEqual(['--nope']);
  });
});

describe('values held by signals, observables and the injector', () => {
  it.each([
    "x = input('tomato', { alias: 'fillColor' });",
    "@Input('fillColor') x = 'tomato';",
    "@Input({ alias: 'fillColor' }) x = 'tomato';",
    "@Input({ transform: (v) => v ?? 'tomato' }) fillColor;",
    "fillColor = input('', { transform: (v) => v || 'tomato' });",
    "fillColor = input.required({ transform: (v) => v || 'tomato' });",
    "fillColor = linkedSignal({ source: this.a, computation: () => 'tomato' });",
    "fillColor = linkedSignal({ source: this.a, computation: () => { return 'tomato'; } });",
    "fillColor = signal('tomato').asReadonly();",
    "fillColor = toSignal(this.a$, { initialValue: 'tomato' });",
    "fillColor = resource({ loader: this.load, defaultValue: 'tomato' });",
    "fillColor = httpResource(() => '/a', { defaultValue: 'tomato' });",
    "fillColor$ = new BehaviorSubject('tomato');",
    "fillColor$ = of('tomato');",
    "paint() { this.fillColor$.next('tomato'); }",
    "token = new InjectionToken('a', { factory: () => ({ fillColor: 'tomato' }) });",
  ])('reports %s', async (body) => {
    expect(await inComponent("template: ''", body)).toEqual([MessageId.Color]);
  });

  it.each([
    "const BRAND_COLOR = new InjectionToken('a', { factory: () => 'tomato' });",
    "const BRAND_COLOR = new InjectionToken('a', { factory: () => { return 'tomato'; } });",
    "const provider = { provide: BRAND_COLOR, useValue: 'tomato' };",
    "const provider = { provide: BRAND_COLOR, useFactory: () => 'tomato' };",
    "const provider = { provide: BRAND_COLOR, useFactory: () => { return 'tomato'; } };",
    "const provider = { provide: tokens.brandColor, useValue: 'tomato' };",
  ])('reports %s', async (code) => {
    expect(await findIds(code, 'sample.ts')).toEqual([MessageId.Color]);
  });

  it('reports a style that is sanitized to be used', async () => {
    const body = 'css() { return this.sanitizer.sanitize(SecurityContext.STYLE, this.tone); }';
    expect(await inComponent("template: ''", body)).toEqual([MessageId.InlineScript]);
  });

  it.each([
    "kind = input('green', { alias: 'color' }); word$ = new BehaviorSubject('tomato'); fruit = of('tomato');",
    "brandColor = input('', { transform: (v) => v || 'var(--color-primary)' });",
    'html() { return this.sanitizer.sanitize(SecurityContext.HTML, this.text); }',
    "next() { this.word$.next('tomato'); this.colors.next('tomato', 1); }",
  ])('accepts %s', async (body) => {
    expect(await inComponent("template: ''", body)).toEqual([]);
  });
});

describe('strings of Angular that are not design values', () => {
  it.each([
    "this.breakpoints.observe('(max-width: 600px)');",
    "this.breakpoints.isMatched(['(min-width: 600px) and (orientation: portrait)', 'print']);",
    "matchMedia('screen and (min-width: 48rem)');",
    "matchMedia('(width >= 600px)');",
    "this.meta.updateTag({ name: 'theme-color', content: '#ff6600' });",
    "this.router.navigate(['/a'], { queryParams: { color: 'red' }, fragment: 'add' });",
    "debug.query(By.css('#face')); debug.queryAll(By.css('a[href=\"#add\"]'));",
    "this.locatorFor('#add'); this.locatorForAll('#add'); Harness.with({ selector: '#face' });",
    'class Harness { static hostSelector = "#face"; }',
    'const text = $localize`use 12px of #fff`;',
    'const text = $localize`use 12px of ${name}:name: and #fff`;',
  ])('accepts %s', async (code) => {
    expect(await findIds(code, 'sample.ts')).toEqual([]);
  });

  // the exceptions above must not become a way out
  it.each([
    [MessageId.Size, "const gap = '(13px)';"],
    [MessageId.Size, "const css = '(max-width: 600px) 13px';"],
    [MessageId.Size, "const box = { width: '600px' };"],
    [MessageId.Color, "const tag = { name: 'brand', content: '#ff6600' };"],
    [MessageId.Color, "const route = { data: { color: 'tomato' } };"],
    [MessageId.Color, "theme.css('#face');"],
    [MessageId.Color, 'const tone = tag`#ff6600`;'],
  ])('still reports %s: %s', async (id, code) => {
    expect(await findIds(code, 'sample.ts')).toContain(id);
  });

  it('reports a media query when breakpoints are checked', async () => {
    const strict = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: plugin.configs.strict });
    const [result] = await strict.lintText("matchMedia('(max-width: 600px)');", { filePath: 'sample.js' });
    expect(result?.messages.map(({ messageId }) => messageId)).toEqual([MessageId.Breakpoint]);
  });
});

/** Good code, and the real break that looks like it. */
type Pair = [point: string, accepted: string[], reported: Array<[id: string, code: string]>];

function describePairs(title: string, filePath: string, pairs: Pair[]): void {
  describe(title, () => {
    it.each(pairs)('%s', async (_point, accepted, reported) => {
      for (const code of accepted) {
        expect({ code, found: await findIds(code, filePath) }).toEqual({ code, found: [] });
      }
      for (const [id, code] of reported) expect(await findIds(code, filePath), code).toContain(id);
    });
  });
}

describePairs('templates: good code next to the break that looks like it', 'sample.html', [
  [
    'comparing with a value, and setting it',
    [
      '<p [class.wide]="size === \'400px\'" [class.red]="tone !== \'#ff0000\'">x</p>',
      "@if (tone === '#ff6600') { x }",
      "@switch (tone) { @case ('#ff6600') { x } }",
      '<b (click)="log(tone.startsWith(\'#ff6600\'))">x</b>',
    ],
    [
      [MessageId.Color, "<app-chip [tint]=\"size === '400px' ? '#ff6600' : tone\" />"],
      [MessageId.Color, '<b (click)="pick(tone || \'#ff6600\')">x</b>'],
    ],
  ],
  [
    'a choice offered to the person, and one already made',
    ['<option value="12px">x</option>', '<mat-option value="16px">x</mat-option>'],
    [
      [MessageId.Size, '<app-box value="16px" />'],
      [MessageId.InlineAttribute, '<option value="a" style="color: red">x</option>'],
    ],
  ],
  [
    'the size of a drawing, and of a component',
    ['<svg width="24px" height="24px" x="0px"><rect rx="2px" /></svg>', '<canvas width="320px"></canvas>'],
    [
      [MessageId.Size, '<app-map width="750px" />'],
      [MessageId.Size, '<svg width="24px" class="m-[13px]"></svg>'],
      [MessageId.Font, '<svg><text font-size="12px">x</text></svg>'],
    ],
  ],
  [
    'a shape that cuts another, and one that is seen',
    [
      '<svg><clipPath id="c"><path fill="#fff" /></clipPath></svg>',
      '<svg><mask id="m"><g><rect fill="white" /></g></mask></svg>',
    ],
    [
      [MessageId.Color, '<svg><g clip-path="url(#c)"><path fill="#fff" /></g></svg>'],
      [MessageId.Color, '<svg><clipPath id="c" /><path fill="white" /></svg>'],
    ],
  ],
  [
    'a reference to a gradient, and a colour next to it',
    ['<svg><path fill="url(#fade)" /></svg>', '<svg><path fill="url(#bad) none" /></svg>'],
    [[MessageId.Color, '<svg><path fill="url(#fade) tomato" /></svg>']],
  ],
  [
    'a sentence about a colour, and a style in words',
    ['<app-chip [hint]="\'Please type a hex colour such as #ff6600\'" />'],
    [
      [MessageId.Color, '<app-chip [hint]="\'thin solid #ff6600\'" />'],
      [MessageId.Color, '<app-chip [hint]="\'drop shadow around #ff6600\'" />'],
    ],
  ],
  [
    'reading a style, and writing it',
    ['<b (click)="log(box.style.color)">x</b>', '<b (click)="on && log(box.style.color === \'red\')">x</b>'],
    [[MessageId.InlineScript, '<b (click)="box.style.color = tone">x</b>']],
  ],
]);

describePairs('classes: good code next to the break that looks like it', 'sample.ts', [
  [
    'asking about a value, and giving it',
    [
      "if (value === '#ff6600' || value != '12px' || list.includes('#fff')) go();",
      "switch (value) { case 'rgb(0, 0, 0)': case '12px': go(); }",
      "expect(el.style.color).toBe('#ff6600'); expect(css).toContain(`color: #ff6600`);",
    ],
    [
      [MessageId.Color, "const tone = value === 'a' ? '#ff6600' : value;"],
      [MessageId.Color, "switch (value) { case 'a': paint('#ff6600'); }"],
      [MessageId.Color, "expect(paint('#ff6600')).toBe(true);"],
    ],
  ],
  [
    'a message that quotes a colour, and a colour',
    [
      "const text = 'Please verify it is a hex color (ex. #ffffff or ffffff).';",
      "const text = 'Use 12px or #fff here';",
    ],
    [
      [MessageId.Color, "const line = 'Solid thin #ffffff';"],
      [MessageId.Color, "const line = 'drop shadow around #ffffff';"],
      [MessageId.Color, "const name = 'card wide hero title text-[#ffffff]';"],
      [MessageId.Color, "const css = 'some long words here { color: #ffffff }';"],
    ],
  ],
  [
    'waiting for a font, and drawing with it',
    ["document.fonts.load('normal 1px Inter'); document.fonts.check('12px Inter');"],
    [[MessageId.Size, "ctx.font = '12px Inter';"]],
  ],
  [
    'a property called style, and the style of an element',
    ["class A { style = 'modern'; set(look) { this.style = look; } }"],
    [
      [MessageId.InlineScript, 'class A { set(tone) { this.style.color = tone; } }'],
      [MessageId.InlineScript, "class A { set() { this.style = 'color: red'; } }"],
      [MessageId.InlineScript, 'class A { set(look) { this.el.style = look; } }'],
    ],
  ],
  [
    'the name of a variant, and a colour or a font',
    ["class A { color = signal('red'); titleFont = signal('var(--font-body)'); }"],
    [
      [MessageId.Color, "class A { color = signal('tomato'); }"],
      [MessageId.Font, "class A { titleFont = signal('Georgia'); }"],
      [MessageId.Font, "class A { titleFont = 'Georgia'; }"],
    ],
  ],
]);

const lintWith = async (code: string, ...extra: Linter.Config[]) => {
  const linter = new ESLint({
    cwd,
    overrideConfigFile: true,
    overrideConfig: [
      { files: ['**/*.ts'], languageOptions: { parser: tsParser as Linter.Parser } },
      ...plugin.configs.recommended,
      ...extra,
    ],
  });
  const [result] = await linter.lintText(code, { filePath: 'sample.ts' });
  return result?.messages.map(({ messageId }) => messageId);
};

// Nobody hands the template over as a file here, so skipping its text would leave it unchecked in silence.
describe('inline templates without the angular preset', () => {
  it.each([
    [MessageId.InlineMarkup, 'template: \'<p style="color: red">x</p>\''],
    [MessageId.InlineMarkup, 'template: `<p style="color: red">x</p>`'],
    [MessageId.Color, 'template: \'<p class="text-[#ff6600]">x</p>\''],
    [MessageId.Size, 'template: `<app-box gap="13px" />`'],
    [MessageId.RepeatedBr, "template: 'a<br><br>b'"],
  ])('still reports %s in the text: %s', async (id, metadata) => {
    expect(await lintWith(component(metadata))).toEqual([id]);
  });

  it('reads the styles of the component once', async () => {
    const code = component("template: '', styles: 'p { color: tomato; }'");
    expect(await lintWith(code)).toEqual([MessageId.Color]);
  });

  it('leaves the text alone when the settings say the template is linted as a file', async () => {
    const code = component('template: \'<p style="color: red">x</p>\'');
    const settings = { 'token-guard': { inlineTemplates: true } };
    expect(await lintWith(code, { settings })).toEqual([]);
  });

  it('keeps the setting of the angular preset next to the ones of the project', async () => {
    const code = component("template: '<p>12px</p>'");
    const project = { settings: { 'token-guard': { tokensFiles: ['design-system.css'] } } };
    expect(await lintWith(code, ...plugin.configs.angular, project)).toEqual([]);
  });
});
