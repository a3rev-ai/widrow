/*
 * The Staff AI console from the keyboard and a screen reader (v11.7.1).
 *
 * Runs the WHOLE console as it ships: bin/export-staff-ai-console.php renders the
 * shell, and its index.html, config.js and scripts boot inside jsdom over a fake
 * host network (StaffAIConfig.host, as the exported console is served). Every
 * check drives real clicks and keys and reads the DOM a screen reader reads:
 * roles, names, aria-* state, focus, and the one announcer's lines.
 *
 *  - The three dialogs (Share, Create, the task editor): role, aria-modal, named
 *    by a heading; the close button named for its dialog; focus moves in, Tab
 *    wraps at the ends, Escape and the close button hand focus back.
 *  - A conversation row: no control inside another, the open one aria-current,
 *    focus kept on it once opened; its ⋮ menu is the console's shared menu.
 *  - The drawer and the header's overflow menu: aria-expanded, Escape, focus.
 *  - The theme buttons state their state.
 *  - The Share picker from the keyboard alone.
 *  - The composer's name, an upload's remove and its failure, the picture button.
 *  - The announcer: a streamed reply said once at its end, an error once, and a
 *    past conversation opened in silence.
 *  - A checkbox's target is at least 24 by 24 (the stylesheet, read as text).
 *
 * Needs `php` on the path (the export). Bite: on 11.7.0, 52 of the 54 checks it
 * reaches fail; the two that pass are Create moving focus in, which it always did.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'console-a11y-'));
execFileSync('php', [path.join(extract.REPO, 'bin/export-staff-ai-console.php'), OUT]);
const PAGE = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8').replace(/<script\b[^>]*><\/script>/g, '');
const CONFIG = fs.readFileSync(path.join(OUT, 'config.js'), 'utf8');
const SCRIPTS = ['vendor/marked.min.js', 'vendor/purify.min.js', 'def-persona.js', 'widrow-ai-product-cards.js',
	'widrow-ai-voice.js', 'staff-ai.js'].map(f => fs.readFileSync(path.join(OUT, 'assets/js', f), 'utf8'));
const CSS = fs.readFileSync(path.join(OUT, 'assets/css/staff-ai.css'), 'utf8');
fs.rmSync(OUT, { recursive: true, force: true });

let pass = 0, fail = 0, n = 0;
const results = [];
function check(label, cond, detail) {
	n++;
	if (cond) { pass++; results.push('  ok   ' + String(n).padStart(2) + '. ' + label); }
	else { fail++; results.push('  FAIL ' + String(n).padStart(2) + '. ' + label + (detail ? ' -- ' + detail : '')); }
}
const wait = ms => new Promise(r => setTimeout(r, ms || 0));

const API = 'https://console.test/api';
const STREAM = 'https://console.test/stream';
const json = (body, status) => new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json' } });
const PNG = { file_id: 'f1', mime_type: 'image/png', filename: 'chart.png', has_thumbnail: true };
const ROUTES = {
	'/conversations': { conversations: [{ id: 'c1', title: 'Quarterly plan' }, { id: 'c2', title: 'Supplier list' }] },
	'/conversations/c1': { messages: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello **there**.' }] },
	'/conversations/c2': { messages: [{ role: 'user', content: 'Look', attachments: [PNG] }, { role: 'assistant', content: 'A chart.' }] },
	'/share-settings': { recipient_options: [{ email: 'ann@example.test', name: 'Ann' }, { email: 'bob@example.test', name: 'Bob' }] },
	'/conversations/c1/summarize': { suggested_subject: 'Plan', summary: 'The plan.' },
};

function boot(extra) {
	const dom = new JSDOM(PAGE, { url: 'https://console.test/', runScripts: 'outside-only', pretendToBeVisual: true });
	const w = dom.window;
	w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
	w.ResizeObserver = class { observe() {} disconnect() {} };
	Object.assign(w, { Response, ReadableStream, TextDecoder, TextEncoder });
	w.eval(CONFIG + '\nwindow.StaffAIConfig = StaffAIConfig;');
	const routes = Object.assign({}, ROUTES, (extra || {}).routes);
	const t = { w, d: w.document, stream: null };
	Object.assign(w.StaffAIConfig, { apiBase: API, chatStreamUrl: STREAM });
	w.StaffAIConfig.host = {
		share: true,
		fetch: async (url) => {
			if (url === STREAM) return t.stream.response;
			const r = routes[url.replace(API, '').split('?')[0]];
			if (typeof r === 'function') return r();
			return json(r || {});
		},
		fileUrl: u => u, attachmentUrl: (th, f, v) => 'https://console.test/att/' + f + (v ? '/' + v : ''),
	};
	SCRIPTS.forEach(s => w.eval(s));
	t.$ = sel => t.d.querySelector(sel);
	t.all = sel => Array.from(t.d.querySelectorAll(sel));
	t.focused = () => t.d.activeElement;
	t.click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
	t.key = (el, key, opts) => el.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key, bubbles: true, cancelable: true }, opts)));
	// A button pressed from the keyboard: it has focus, then it clicks.
	t.press = el => { el.focus(); t.click(el); };
	t.row = id => t.$('.conversation-item[data-id="' + id + '"]');
	t.said = () => { const a = announcer(t); return a ? Array.from(a.children).map(c => c.textContent) : null; };
	return t;
}

// The accessible name, as far as these controls need it: aria-labelledby (an id
// naming the element itself reads its aria-label), aria-label, a <label for>, text.
function nameOf(el) {
	const doc = el.ownerDocument;
	const ids = el.getAttribute('aria-labelledby');
	if (ids) {
		return ids.split(/\s+/).map(id => {
			const ref = doc.getElementById(id);
			return !ref ? '' : ref === el ? (el.getAttribute('aria-label') || '') : ref.textContent.trim();
		}).join(' ').trim();
	}
	if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
	const label = el.id && doc.querySelector('label[for="' + el.id + '"]');
	return (label || el).textContent.trim();
}
// What aria-describedby points at, as text (hidden text counts, as in a browser).
const describedBy = el => (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
	.map(id => { const r = el.ownerDocument.getElementById(id); return r ? r.textContent.trim() : ''; }).join(' ');

// Every live region on the page, and the announcer among them: visually hidden,
// polite, and not one of the two regions the composer already had.
const OWN_REGIONS = ['confirmChips', 'uploadStagedArea'];
function liveRegions(t) {
	return t.all('[aria-live], [role="status"], [role="alert"], [role="log"]')
		.filter(el => el.getAttribute('aria-live') !== 'off' && OWN_REGIONS.indexOf(el.id) === -1);
}
function announcer(t) {
	const live = liveRegions(t);
	return live.length === 1 && live[0].classList.contains('sr-only') ? live[0] : null;
}

const INTERACTIVE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="combobox"]';
const nested = root => Array.from(root.querySelectorAll(INTERACTIVE)).filter(el => el.parentElement.closest(INTERACTIVE));

function sse() {
	let ctrl = null;
	const enc = new TextEncoder();
	const body = new ReadableStream({ start(c) { ctrl = c; } });
	return {
		response: new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }),
		send: evt => ctrl.enqueue(enc.encode('data: ' + JSON.stringify(evt) + '\n\n')),
		end: () => ctrl.close(),
	};
}
async function send(t, text) {
	const box = t.$('#composerInput');
	box.value = text;
	box.dispatchEvent(new t.w.Event('input', { bubbles: true }));
	t.key(box, 'Enter');
	await wait(10);
}

(async function () {
	// ── The three dialogs ──────────────────────────────────────────────────────
	const DIALOGS = [
		['shareModal', 'Share Conversation', async t => { t.press(t.row('c1').querySelector('.conversation-item-main')); await wait(10); return t.$('#shareBtn'); }],
		['createModal', 'Create', async t => t.$('#createBtn')],
		['scheduleModal', null, async t => t.$('#taskCreateBtn')],
	];
	for (const [id, title, opener] of DIALOGS) {
		const t = boot();
		await wait(10);
		const overlay = t.$('#' + id);
		const box = overlay.querySelector('.modal');
		const heading = overlay.querySelector('.modal-title');
		const named = title || heading.textContent.trim();
		check(id + ': a dialog, aria-modal, named by its heading',
			box.getAttribute('role') === 'dialog' && box.getAttribute('aria-modal') === 'true' &&
			/^H[1-6]$/.test(heading.tagName) && nameOf(box) === named,
			'role=' + box.getAttribute('role') + ' modal=' + box.getAttribute('aria-modal') + ' tag=' + heading.tagName + ' name=' + nameOf(box));
		const x = overlay.querySelector('.modal-close');
		check(id + ': the close button says what it closes', nameOf(x) === 'Close ' + named, 'name=' + nameOf(x));

		for (const how of ['Escape', 'close']) {
			const btn = await opener(t);
			t.press(btn);
			await wait(10);
			check(id + ': opening moves focus inside (' + how + ' round)',
				overlay.classList.contains('visible') && box.contains(t.focused()), 'focus=' + t.focused().outerHTML.slice(0, 60));
			if (how === 'Escape') {
				const stops = Array.from(box.querySelectorAll('button, input, select, textarea, [href]'))
					.filter(el => !el.disabled && !el.closest('[style*="display: none"], [style*="display:none"], [hidden]'));
				const first = stops[0], last = stops[stops.length - 1];
				last.focus(); t.key(last, 'Tab');
				const wrapped = t.focused() === first;
				first.focus(); t.key(first, 'Tab', { shiftKey: true });
				check(id + ': Tab and Shift+Tab wrap at the ends', wrapped && t.focused() === last,
					'after Tab=' + wrapped + ' after Shift+Tab=' + t.focused().outerHTML.slice(0, 60));
				t.key(t.focused(), 'Escape');
			} else {
				t.press(x);
			}
			await wait(10);
			check(id + ': ' + how + ' closes it and focus goes back to the opener',
				!overlay.classList.contains('visible') && t.focused() === btn, 'focus=' + t.focused().outerHTML.slice(0, 60));
		}
	}

	// ── A conversation row and its ⋮ menu ──────────────────────────────────────
	{
		const t = boot();
		await wait(10);
		check('a row holds no control inside another, and is no control itself',
			t.all('.conversation-item').length === 2 && nested(t.$('#conversationList')).length === 0 &&
			!t.row('c1').hasAttribute('role') && !t.row('c1').hasAttribute('tabindex'),
			nested(t.$('#conversationList')).map(e => e.outerHTML.slice(0, 50)).join(' | '));
		const open = t.row('c1').querySelector('.conversation-item-main');
		check('the row opens from a button named by its title', open && open.tagName === 'BUTTON' && /^Quarterly plan/.test(nameOf(open)));
		t.press(open);
		await wait(10);
		const now = t.row('c1').querySelector('.conversation-item-main');
		check('the open conversation is aria-current, and only it',
			now.getAttribute('aria-current') === 'true' && t.all('[aria-current="true"]').length === 1);
		check('focus stays on the conversation just opened', t.focused() === now, 'focus=' + t.focused().outerHTML.slice(0, 60));
		check('opening a past conversation says nothing', !!t.said() && t.said().length === 0, JSON.stringify(t.said()));

		const dots = t.row('c2').querySelector('.conversation-menu-btn');
		check('the ⋮ button names its menu and says it is closed',
			dots.getAttribute('aria-haspopup') === 'menu' && dots.getAttribute('aria-expanded') === 'false');
		t.press(dots);
		const menu = t.$('[role="menu"]');
		const items = menu ? Array.from(menu.querySelectorAll('[role="menuitem"]')) : [];
		check('Enter on ⋮ opens a menu of menu items, focus on the first, aria-expanded true',
			items.length === 3 && t.focused() === items[0] && dots.getAttribute('aria-expanded') === 'true',
			'items=' + items.length);
		if (items.length) {
			t.key(items[0], 'ArrowDown');
			const down = t.focused() === items[1];
			t.key(items[1], 'ArrowUp'); t.key(items[0], 'ArrowUp');
			check('arrow keys move through the items and wrap', down && t.focused() === items[2]);
			t.key(t.focused(), 'Escape');
		}
		check('Escape closes the menu and focus goes back to ⋮',
			!t.$('[role="menu"]') && t.focused() === dots && dots.getAttribute('aria-expanded') === 'false');
	}

	// ── The drawer, the overflow menu and the theme ────────────────────────────
	{
		const t = boot();
		await wait(10);
		for (const [toggleId, panel, label] of [['menuToggle', '#sidebar', 'drawer'], ['headerOverflowToggle', '#headerOverflowMenu', 'overflow menu']]) {
			const toggle = t.$('#' + toggleId), box = t.$(panel);
			const closed = toggle.getAttribute('aria-expanded') === 'false';
			t.press(toggle);
			check('the ' + label + ': its button says closed, then open, and focus moves into it',
				closed && toggle.getAttribute('aria-expanded') === 'true' && box.contains(t.focused()),
				'expanded=' + toggle.getAttribute('aria-expanded') + ' focus=' + t.focused().outerHTML.slice(0, 60));
			t.key(t.focused(), 'Escape');
			check('the ' + label + ': Escape closes it and focus goes back to its button',
				toggle.getAttribute('aria-expanded') === 'false' && t.focused() === toggle &&
				!box.classList.contains('open'));
		}
		const theme = t.$('#themeToggle'), item = t.$('#overflowThemeToggle');
		const before = [theme.getAttribute('aria-pressed'), item.getAttribute('aria-pressed')].join();
		t.press(theme);
		check('both theme buttons say whether the dark theme is on, and follow a change',
			before === 'false,false' && theme.getAttribute('aria-pressed') === 'true' &&
			item.getAttribute('aria-pressed') === 'true' && nameOf(theme) === 'Dark theme' && nameOf(item) === 'Dark theme',
			'before=' + before + ' after=' + theme.getAttribute('aria-pressed') + ',' + item.getAttribute('aria-pressed') + ' names=' + nameOf(theme) + ',' + nameOf(item));

		// A dialog whose opener a redraw took away hands focus to something that exists.
		const gone = t.d.body.appendChild(t.d.createElement('button'));
		gone.focus();
		t.click(t.$('#createBtn'));
		await wait(10);
		gone.remove();
		t.key(t.focused(), 'Escape');
		await wait(10);
		check('a dialog whose opener is gone gives focus to the composer when it closes',
			!t.$('#createModal').classList.contains('visible') && t.focused() === t.$('#composerInput'),
			'focus=' + t.focused().outerHTML.slice(0, 60));

		// One Escape, one layer: a dialog opened over the open drawer closes alone.
		t.press(t.$('#menuToggle'));
		t.press(t.$('#createBtn'));
		await wait(10);
		t.key(t.focused(), 'Escape');
		await wait(10);
		check('Escape in a dialog opened over the drawer closes the dialog and leaves the drawer open',
			!t.$('#createModal').classList.contains('visible') && t.$('#sidebar').classList.contains('open'));
	}

	// ── The Share picker, keyboard alone ───────────────────────────────────────
	{
		const t = boot();
		await wait(10);
		t.press(t.row('c1').querySelector('.conversation-item-main'));
		await wait(10);
		t.press(t.$('#shareBtn'));
		await wait(20);
		const group = t.$('#shareRecipientTokens');
		const box = t.$('#shareRecipientPlaceholder');
		const list = t.$('#shareRecipientDropdown');
		check('the picker is a group holding a combobox, both named "Share with"; the combobox in the Tab order, collapsed',
			group.getAttribute('role') === 'group' && nameOf(group) === 'Share with' && !group.hasAttribute('tabindex') &&
			box.getAttribute('role') === 'combobox' && box.tabIndex === 0 && nameOf(box) === 'Share with' &&
			box.getAttribute('aria-expanded') === 'false' && list.getAttribute('role') === 'listbox');
		t.click(group);
		const clickOpens = box.getAttribute('aria-expanded') === 'true' && list.classList.contains('open');
		t.click(group);
		check('a click anywhere in the box still opens and closes the list',
			clickOpens && box.getAttribute('aria-expanded') === 'false' && !list.classList.contains('open'));
		box.focus();
		t.key(box, 'ArrowDown');
		const active = () => t.d.getElementById(box.getAttribute('aria-activedescendant') || 'none');
		check('ArrowDown opens the suggestions and makes the first one active',
			box.getAttribute('aria-expanded') === 'true' && active() && active().textContent.startsWith('Ann'));
		t.key(box, 'b');
		check('typing a letter moves to the person whose name starts with it', active() && active().textContent.startsWith('Bob'));
		t.key(box, 'Enter');
		const chip = t.$('.token-select-chip');
		const remove = chip && chip.querySelector('.token-select-chip-remove');
		check('Enter chooses them; their remove is a button named for them',
			chip && /Bob/.test(chip.textContent) && remove && remove.tagName === 'BUTTON' && nameOf(remove) === 'Remove Bob (bob@example.test)',
			chip ? chip.outerHTML.slice(0, 160) : 'no chip');
		check('with a person chosen, the combobox is still there and in the Tab order, and no control in the dialog sits inside another',
			box.isConnected && box.tabIndex === 0 && box.style.display !== 'none' && nested(t.$('#shareModal')).length === 0,
			nested(t.$('#shareModal')).map(e => e.outerHTML.slice(0, 60)).join(' | '));
		t.key(box, 'ArrowDown');
		const reopened = box.getAttribute('aria-expanded') === 'true';
		t.key(box, 'Escape');
		check('Escape closes the suggestions and leaves the dialog open', reopened &&
			box.getAttribute('aria-expanded') === 'false' && t.$('#shareModal').classList.contains('visible'));
		if (remove) { t.press(remove); }
		check('removing the person from the keyboard takes their chip and keeps focus in the picker',
			!t.$('.token-select-chip') && t.focused() === box);
	}

	// ── The composer, an upload, a picture ─────────────────────────────────────
	{
		const t = boot({ routes: { '/uploads/init': () => json({ message: 'This file is larger than the site allows.' }, 413) } });
		await wait(10);
		check('the message box has a name', nameOf(t.$('#composerInput')) === 'Message');
		const input = t.$('#uploadFileInput');
		Object.defineProperty(input, 'files', { configurable: true, value: [new t.w.File(['%PDF'], 'report.pdf', { type: 'application/pdf' })] });
		input.dispatchEvent(new t.w.Event('change', { bubbles: true }));
		await wait(20);
		const remove = t.$('.upload-chip-remove');
		check('an upload\'s remove names its file', remove && nameOf(remove) === 'Remove report.pdf', remove && nameOf(remove));
		check('a failed upload\'s reason is in the accessibility tree, on its remove button',
			remove && describedBy(remove) === 'This file is larger than the site allows.', remove && describedBy(remove));
		check('and it is said once', JSON.stringify(t.said()) === JSON.stringify(['Could not upload report.pdf. This file is larger than the site allows.']),
			JSON.stringify(t.said()));

		t.press(t.row('c2').querySelector('.conversation-item-main'));
		await wait(20);
		const pic = t.$('.message-image-thumb');
		const btn = pic && pic.closest('button');
		check('a picture that opens is a button named for the file', btn && nameOf(btn) === 'Open chart.png' && pic.alt === 'chart.png',
			btn ? btn.outerHTML.slice(0, 100) : 'no button');
	}

	// ── The announcer ──────────────────────────────────────────────────────────
	{
		const t = boot();
		await wait(10);
		const a = announcer(t);
		check('one visually hidden, polite announcer; the message list is not live',
			a && a.getAttribute('aria-live') === 'polite' && !t.$('#messagesContainer').closest('[aria-live]') &&
			!t.$('#messagesContainer [aria-live]'), liveRegions(t).map(e => e.id || e.className).join());
		t.stream = sse();
		await send(t, 'What is on today?');
		t.stream.send({ type: 'thinking', message: 'Looking' });
		t.stream.send({ type: 'tool_start', tool: 'retrieve', label: 'Working on it...' });
		t.stream.send({ type: 'text_delta', text: 'Two meetings, ' });
		await wait(400);
		t.stream.send({ type: 'text_delta', text: 'and **one** call.\n\nThat is all.' });
		await wait(400);
		const during = t.said();
		t.stream.send({ type: 'done', thread_id: 'c1', choices: [{ message: { content: '' } }] });
		t.stream.end();
		await wait(400);
		check('a streamed reply is said once, when it ends, as the words its bubble shows',
			during && during.length === 0 && JSON.stringify(t.said()) === JSON.stringify(['Two meetings, and one call.\nThat is all.']),
			'during=' + JSON.stringify(during) + ' after=' + JSON.stringify(t.said()));

		t.stream = sse();
		await send(t, 'And tomorrow?');
		check('a new turn starts the announcer empty', (t.said() || ['x']).length === 0, JSON.stringify(t.said()));
		t.stream.send({ type: 'error', message: 'The assistant is busy. Try again shortly.' });
		t.stream.end();
		await wait(200);
		check('an error mid-conversation is said once',
			JSON.stringify(t.said()) === JSON.stringify(['The assistant is busy. Try again shortly.']), JSON.stringify(t.said()));
	}

	// ── Targets ────────────────────────────────────────────────────────────────
	{
		// Each checkbox sits in a <label> that is its target: the label must reach 24px.
		const labelled = ['share-toggle-label', 'share-document-row'];
		const tall = labelled.every(c => /min-height:\s*(2[4-9]|[3-9]\d)px/.test(extract.ruleBody(CSS, '.' + c)));
		const archived = /inset:\s*-[5-9]px\s+0/.test(extract.ruleBody(CSS, '.projects-archived-toggle::before'));
		check('every checkbox\'s label is a target at least 24px high (Show archived reaches it invisibly)', tall && archived,
			'labels=' + tall + ' archived=' + archived);
	}

	console.log('harness-console-a11y: the Staff AI console from the keyboard and a screen reader (v11.7.1)');
	results.forEach(r => console.log(r));
	console.log(pass + ' passed, ' + fail + ' failed');
	process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
