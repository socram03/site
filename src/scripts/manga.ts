import { THEME_COLORS, THEME_STORAGE_KEY, type Theme } from './theme';

const POKE_LINES = ['hello, internet.', 'that’s my face.', 'still my face.', 'we’ve been over this.'];

const TS_ERRORS: ReadonlyArray<readonly [code: string, message: string]> = [
	['TS2589!', 'type instantiation is excessively deep and possibly infinite.'],
	['TS2339!', "property 'reply' does not exist on type 'never'."],
	['TS7006!', "parameter 'ctx' implicitly has an 'any' type."],
	['TS2322!', "type 'unknown' is not assignable to type 'CommandContext'."],
	['TS2304!', "cannot find name 'sleep'."],
	['TS2590!', 'expression produces a union type that is too complex to represent.']
];
/** Every Nth hit the compiler briefly gives up before relapsing. */
const HITS_PER_FIX = 5;
const FIX_HOLD_MS = 1150;

const EXCUSES = [
	'busy procrastinating',
	'pretending to debug',
	'still procrastinating',
	'blaming type inference',
	'reading the same error again',
	'one tiny refactor away',
	'waiting for autocomplete',
	'absolutely not using any',
	'asking the compiler nicely'
];

const CAKE_LINES = [
	'python, as a treat.',
	'just one quick script.',
	'okay, one more.',
	'not becoming a habit.',
	'gone. back to TypeScript.'
];

const CONFETTI_GLYPHS = ['★', '●', '★', '▲'];

/** September 28, in the visitor's local time. */
function isBirthday(date: Date): boolean {
	return date.getMonth() === 8 && date.getDate() === 28;
}

type ElementType<T extends Element> = abstract new (...args: never[]) => T;

function find<T extends Element>(root: ParentNode, selector: string, type: ElementType<T>): T {
	const element = root.querySelector(selector);
	if (!(element instanceof type)) {
		throw new Error(`MangaPage markup is missing ${selector} (${type.name})`);
	}
	return element;
}

function at<T>(items: readonly T[], index: number): T {
	const item = items[index % items.length];
	if (item === undefined) throw new RangeError(`No item at ${index}`);
	return item;
}

/** Restart a one-shot CSS animation even when the class is already applied. */
function replay(element: Element, className: string): void {
	element.classList.remove(className);
	element.getBoundingClientRect();
	element.classList.add(className);
}

interface Context {
	root: HTMLElement;
	motion: MediaQueryList;
	/** Speaks a line through the page's polite live region. */
	announce: (line: string) => void;
}

function animates({ motion }: Context): boolean {
	return !motion.matches;
}

function currentTheme(): Theme {
	return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function setupEdition(context: Context): void {
	const button = find(context.root, '[data-edition]', HTMLButtonElement);
	const kachi = find(button, '[data-kachi]', HTMLElement);
	const themeColor = find(document.head, 'meta[name="theme-color"]', HTMLMetaElement);

	const label = (theme: Theme): void => {
		button.setAttribute(
			'aria-label',
			theme === 'dark' ? 'Switch to Paper Print edition' : 'Switch to Night Ink edition'
		);
	};
	label(currentTheme());

	button.addEventListener('click', () => {
		const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
		document.documentElement.dataset.theme = next;
		themeColor.content = THEME_COLORS[next];
		try {
			localStorage.setItem(THEME_STORAGE_KEY, next);
		} catch {
			// Storage can be blocked; the edition still applies for this visit.
		}
		label(next);
		if (animates(context)) replay(kachi, 'on');
	});
}

interface Burst {
	svg: SVGSVGElement;
	path: SVGPathElement;
	focus: Element;
	seed: number;
	count: number;
	/** Halo radius as a fraction of the focus element's height, so it scales with the layout. */
	innerRatio: number;
	stretchX: number;
}

/** Small seeded PRNG so the inked speedlines look identical on every load. */
function seeded(seed: number): () => number {
	let state = seed | 0;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function drawBurst(burst: Burst): void {
	const box = burst.svg.getBoundingClientRect();
	const focus = burst.focus.getBoundingClientRect();
	// Hidden panels (e.g. the calm state) have nothing to aim at; they redraw once visible again.
	if (box.width === 0 || box.height === 0 || focus.height === 0) return;

	const cx = focus.left + focus.width / 2 - box.left;
	const cy = focus.top + focus.height / 2 - box.top;
	const random = seeded(burst.seed);
	const reach = Math.hypot(box.width, box.height) * 1.1;
	const halo = burst.innerRatio * focus.height;
	const point = (x: number, y: number): string => `${x.toFixed(1)} ${y.toFixed(1)}`;

	let d = '';
	for (let i = 0; i < burst.count; i += 1) {
		const angle = random() * Math.PI * 2;
		const spread = 0.0035 + random() * random() * 0.016;
		const inner = halo * (0.82 + random() * 0.7);
		const start = point(cx + Math.cos(angle) * inner * burst.stretchX, cy + Math.sin(angle) * inner);
		const left = point(cx + Math.cos(angle - spread) * reach, cy + Math.sin(angle - spread) * reach);
		const right = point(cx + Math.cos(angle + spread) * reach, cy + Math.sin(angle + spread) * reach);
		d += `M${start}L${left}L${right}Z`;
	}
	burst.svg.setAttribute('viewBox', `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`);
	burst.path.setAttribute('d', d);
}

function setupSpeedlines({ root }: Context): void {
	const burst = (
		name: string,
		focus: string,
		shape: Pick<Burst, 'seed' | 'count' | 'innerRatio' | 'stretchX'>
	): Burst => {
		const svg = find(root, `[data-burst="${name}"]`, SVGSVGElement);
		return { svg, path: find(svg, 'path', SVGPathElement), focus: find(root, focus, Element), ...shape };
	};
	const bursts = [
		burst('splash', '[data-poke]', { seed: 7, count: 160, innerRatio: 0.63, stretchX: 1 }),
		burst('panic', '[data-scream]', { seed: 21, count: 140, innerRatio: 0.83, stretchX: 3.4 })
	];

	let frame = 0;
	const redraw = (): void => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => bursts.forEach(drawBurst));
	};

	// Observing the focus elements also catches the panic bubble returning from `display: none`.
	const observer = new ResizeObserver(redraw);
	for (const { svg, focus } of bursts) {
		observer.observe(svg);
		observer.observe(focus);
	}
	void document.fonts.ready.then(redraw);
}

function setupSplash(context: Context): void {
	const panel = find(context.root, '[data-splash]', HTMLElement);
	const poke = find(panel, '[data-poke]', HTMLButtonElement);
	const hello = find(panel, '[data-hello]', HTMLElement);
	let pokes = 0;

	poke.addEventListener('click', () => {
		pokes = (pokes + 1) % POKE_LINES.length;
		hello.textContent = at(POKE_LINES, pokes);
		panel.classList.toggle('poked', pokes > 0);
		if (pokes > 0 && animates(context)) replay(poke, 'jolt');
	});
}

function setupCompiler(context: Context): void {
	const boss = find(context.root, '[data-boss]', HTMLElement);
	const golem = find(boss, '[data-golem]', HTMLButtonElement);
	const shout = find(boss, '[data-shout]', HTMLElement);
	const shoutWrap = find(boss, '[data-shout-wrap]', HTMLElement);
	const counter = find(boss, '[data-hits]', SVGTextElement);

	let hits = 0;
	let errorIndex = 0;
	let relapseTimer: number | undefined;

	const say = (headline: string, detail: string): void => {
		const line = document.createElement('span');
		const code = document.createElement('b');
		code.textContent = headline;
		line.append(code, ` ${detail}`);
		shout.replaceChildren(line);
	};
	const count = (fixed: 0 | 1): void => {
		counter.textContent = `hits ${hits} · fixed ${fixed}`;
	};
	const nextError = (): void => {
		errorIndex += 1;
		const [code, message] = at(TS_ERRORS, errorIndex);
		say(code, message);
		count(0);
	};
	const jolt = (className: string): void => {
		if (!animates(context)) return;
		replay(golem, className);
		replay(shoutWrap, 'hit');
	};
	const relapse = (): void => {
		relapseTimer = undefined;
		boss.dataset.tsc = 'angry';
		nextError();
		jolt('relapse');
	};

	golem.addEventListener('click', () => {
		// While stunned, extra clicks are ignored so "Found 0 errors." gets its full beat.
		if (relapseTimer !== undefined) return;
		hits += 1;
		if (hits % HITS_PER_FIX === 0) {
			boss.dataset.tsc = 'fixed';
			say('Found 0 errors.', 'Watching for file changes.');
			count(1);
			relapseTimer = window.setTimeout(relapse, FIX_HOLD_MS);
		} else {
			nextError();
		}
		jolt('hit');
	});
}

function setupCat(context: Context): void {
	const button = find(context.root, '[data-cat]', HTMLButtonElement);
	const bubble = find(button, '[data-cat-say]', HTMLElement);
	const excuse = find(button, '[data-excuse]', HTMLElement);
	const counter = find(button, '[data-excuse-n]', HTMLElement);
	let index = 0;

	button.addEventListener('click', () => {
		index = (index + 1) % EXCUSES.length;
		const line = at(EXCUSES, index);
		excuse.textContent = line;
		counter.textContent = `${index + 1}/${EXCUSES.length}`;
		context.announce(line);
		if (animates(context)) {
			replay(bubble, 'pop');
			replay(button, 'pop');
		}
	});
}

function setupPanic(context: Context): void {
	const panel = find(context.root, '[data-panic-panel]', HTMLElement);
	const button = find(panel, '[data-panic]', HTMLButtonElement);
	const hint = find(panel, '[data-panic-hint]', HTMLElement);

	button.addEventListener('click', () => {
		const calm = panel.dataset.state === 'panic';
		panel.dataset.state = calm ? 'calm' : 'panic';
		button.setAttribute('aria-pressed', String(calm));
		hint.textContent = calm ? 'click to panic again' : 'click to calm down';
		context.announce(calm ? 'status: XD' : 'Oh god, I hate frontend');
	});
}

function setupAlarm(context: Context): void {
	const panel = find(context.root, '[data-alarm-panel]', HTMLElement);
	const button = find(panel, '[data-alarm]', HTMLButtonElement);
	const caption = find(panel, '[data-alarm-cap]', HTMLElement);

	button.addEventListener('click', () => {
		const silenced = panel.classList.toggle('whacked');
		button.setAttribute('aria-pressed', String(silenced));
		const line = silenced ? 'silenced. 5 more hours.' : 'it’s back. 7:00 a.m., again.';
		caption.textContent = line;
		context.announce(line);
	});
}

function setupCake(context: Context): void {
	const panel = find(context.root, '[data-cake-panel]', HTMLElement);
	const button = find(panel, '[data-cake]', HTMLButtonElement);
	const caption = find(panel, '[data-cake-cap]', HTMLElement);
	const mogu = find(panel, '[data-mogu]', HTMLElement);
	let bites = 0;

	button.addEventListener('click', () => {
		bites = (bites + 1) % CAKE_LINES.length;
		panel.dataset.bites = String(bites);
		const line = at(CAKE_LINES, bites);
		caption.textContent = line;
		context.announce(line);
		button.setAttribute(
			'aria-label',
			bites === CAKE_LINES.length - 1 ? 'Get another slice of cake' : 'Take a bite of cake'
		);
		if (bites > 0 && animates(context)) replay(mogu, 'on');
	});
}

function confetti(context: Context, origin: Element): void {
	if (!animates(context)) return;
	const layer = find(context.root, '[data-fx]', HTMLElement);
	const area = layer.getBoundingClientRect();
	const source = origin.getBoundingClientRect();
	const x0 = source.left + source.width / 2 - area.left;
	const y0 = source.top + source.height / 2 - area.top;

	for (let i = 0; i < 30; i += 1) {
		const bit = document.createElement('span');
		const isStrip = i % 3 === 0;
		bit.className = 'bit';
		bit.classList.toggle('strip', isStrip);
		bit.classList.toggle('red', i % 4 === 1);
		if (!isStrip) {
			bit.textContent = at(CONFETTI_GLYPHS, i);
			bit.style.fontSize = `${12 + Math.random() * 16}px`;
		}
		const angle = Math.random() * Math.PI * 2;
		const distance = 60 + Math.random() * 120;
		bit.style.setProperty('--x0', `${x0}px`);
		bit.style.setProperty('--y0', `${y0}px`);
		bit.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
		bit.style.setProperty('--dy', `${Math.sin(angle) * distance - 30}px`);
		bit.style.setProperty('--rot', `${(Math.random() - 0.5) * 540}deg`);
		bit.style.animationDelay = `${Math.random() * 120}ms`;
		bit.addEventListener('animationend', () => bit.remove(), { once: true });
		layer.append(bit);
	}
}

function setupCalendar(context: Context): void {
	const panel = find(context.root, '[data-cal-panel]', HTMLElement);
	const button = find(panel, '[data-cal]', HTMLButtonElement);
	const card = find(panel, '[data-cal-card]', HTMLElement);

	const celebrate = (): void => {
		panel.classList.add('bday');
		button.setAttribute('aria-label', 'Birthday mode is active — celebrate again');
		context.announce('Birthday mode: activated');
		confetti(context, card);
	};

	button.addEventListener('click', celebrate);
	if (isBirthday(new Date()) || location.hash === '#birthday') celebrate();
}

export function initMangaPage(): void {
	const root = find(document, '[data-manga]', HTMLElement);
	const announcer = find(root, '[data-announcer]', HTMLElement);
	const context: Context = {
		root,
		motion: window.matchMedia('(prefers-reduced-motion: reduce)'),
		announce: (line) => {
			announcer.textContent = line;
		}
	};

	setupEdition(context);
	setupSpeedlines(context);
	setupSplash(context);
	setupCompiler(context);
	setupCat(context);
	setupPanic(context);
	setupAlarm(context);
	setupCake(context);
	setupCalendar(context);
}
