/*
 * Save, save to a project, or delete a file the person attached (v11.8.0).
 *
 * Runs the WHOLE console as it ships (bin/export-staff-ai-console.php, as
 * harness-console-a11y.js does) over a fake host network that records every
 * request's method and body.
 *
 *  - Every file the person sent, picture and document, live and reopened, has an
 *    options button named for the file; an AI-created document card has none, nor
 *    does a conversation shared with them.
 *  - The menu is the console's shared menu: arrows, Escape, focus back on the button.
 *  - Save to Documents POSTs {thread_id} and says where it went; a refusal shows
 *    the server's own words.
 *  - Save to a Project opens the "Move to project" picker's list (archived hidden)
 *    and POSTs {thread_id, project_id}; the chat row's own Move to project still PUTs.
 *  - Delete asks first; a cancel sends nothing; a confirmed delete DELETEs with the
 *    thread, and its success or a 404 leaves "File deleted" in the file's place,
 *    with focus on it; a save answering 404 does the same; any other failure shows
 *    the server's words and keeps the file.
 *  - Before a new chat's reply names it, the options send nothing and say so.
 *  - A reopened conversation whose picture answers 404 shows "File deleted".
 *
 * Needs `php` on the path (the export).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'file-actions-'));
execFileSync('php', [path.join(extract.REPO, 'bin/export-staff-ai-console.php'), OUT]);
const PAGE = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8').replace(/<script\b[^>]*><\/script>/g, '');
const CONFIG = fs.readFileSync(path.join(OUT, 'config.js'), 'utf8');
const SCRIPTS = ['vendor/marked.min.js', 'vendor/purify.min.js', 'def-persona.js', 'widrow-ai-product-cards.js',
	'widrow-ai-voice.js', 'staff-ai.js'].map(f => fs.readFileSync(path.join(OUT, 'assets/js', f), 'utf8'));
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
const ATT = 'https://console.test/att/';
const json = (body, status) => new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json' } });
const PNG = { file_id: 'f1', mime_type: 'image/png', filename: 'chart.png', has_thumbnail: true };
const PDF = { file_id: 'f2', mime_type: 'application/pdf', filename: 'brief.pdf' };
const GONE = { file_id: 'f9', mime_type: 'image/png', filename: 'old.png', has_thumbnail: true };
const DOC_CARD = { file_name: 'plan.docx', file_type: 'docx', download_url: '/api/files/t1/plan.docx' };
const ROUTES = {
	'/conversations': { conversations: [{ id: 'c2', title: 'Files' }, { id: 'c3', title: 'Old' }, { id: 'c4', title: 'Shared', is_shared: true }] },
	'/conversations/c2': { messages: [{ role: 'user', content: 'Look', attachments: [PNG, PDF] }, { role: 'assistant', content: 'Made one.', tool_outputs: [DOC_CARD] }] },
	'/conversations/c3': { messages: [{ role: 'user', content: 'Old', attachments: [GONE] }, { role: 'assistant', content: 'Ok.' }] },
	'/conversations/c4': { messages: [{ role: 'user', content: 'Theirs', attachments: [PNG] }, { role: 'assistant', content: 'Ok.' }] },
	'/projects': { projects: [{ project_id: 'p1', name: 'Launch' }, { project_id: 'p2', name: 'Old work', status: 'archived' }] },
	'/uploads/f1/save': () => json({ document_id: 'd1', file_name: 'chart.png' }),
	'/uploads/f2/save': () => json({ document_id: 'd2', file_name: 'brief (2).pdf' }),
	'/uploads/f1': () => json({ success: true }),
};

function boot(extra) {
	const dom = new JSDOM(PAGE, { url: 'https://console.test/', runScripts: 'outside-only', pretendToBeVisual: true });
	const w = dom.window;
	w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
	w.ResizeObserver = class { observe() {} disconnect() {} };
	Object.assign(w, { Response, ReadableStream, TextDecoder, TextEncoder });
	w.eval(CONFIG + '\nwindow.StaffAIConfig = StaffAIConfig;');
	const routes = Object.assign({}, ROUTES, (extra || {}).routes);
	const t = { w, d: w.document, calls: [], confirms: [], answer: true, stream: null };
	w.confirm = msg => { t.confirms.push(msg); return t.answer; };
	Object.assign(w.StaffAIConfig, { apiBase: API, chatStreamUrl: STREAM });
	w.StaffAIConfig.host = {
		share: true,
		fetch: async (url, init) => {
			if (url === STREAM) return t.stream.response;
			if (url.startsWith(ATT)) {
				return url.indexOf('/f9') !== -1 ? new Response('gone', { status: 404 })
					: new Response(new Blob(['png'], { type: 'image/png' }), { status: 200, headers: { 'content-type': 'image/png' } });
			}
			const rel = url.replace(API, '');
			t.calls.push({ url: rel, method: (init && init.method) || 'GET', body: init && init.body ? JSON.parse(init.body) : null });
			const r = routes[rel.split('?')[0]];
			if (typeof r === 'function') return r(init);
			return json(r || {});
		},
		fileUrl: u => u, attachmentUrl: (th, f, v) => ATT + f + (v ? '/' + v : ''),
	};
	// jsdom draws no pictures: the companion is skipped, as when a browser cannot make one.
	w.Image = class { set src(v) { setTimeout(() => this.onerror && this.onerror()); } };
	// The blob store the upload rail PUTs to.
	w.fetch = async () => new Response('', { status: 201 });
	SCRIPTS.forEach(s => w.eval(s));
	t.$ = sel => t.d.querySelector(sel);
	t.all = sel => Array.from(t.d.querySelectorAll(sel));
	t.focused = () => t.d.activeElement;
	t.click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
	t.key = (el, key) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
	t.press = el => { if (!el) return; el.focus(); t.click(el); };
	t.open = async id => { t.press(t.$('.conversation-item[data-id="' + id + '"] .conversation-item-main')); await wait(30); };
	t.optionsFor = name => t.all('.attachment-menu-btn').find(b => b.getAttribute('aria-label') === 'Options for ' + name);
	t.items = () => t.all('[role="menu"] [role="menuitem"]');
	t.pick = async label => { const it = t.items().find(i => i.textContent === label); t.press(it); await wait(30); return it; };
	t.writes = () => t.calls.filter(c => c.method !== 'GET');
	t.info = () => t.$('#infoBanner').classList.contains('visible') ? t.$('#infoBanner').textContent : '';
	t.error = () => t.$('#errorBanner').classList.contains('visible') ? t.$('#errorBanner').textContent : '';
	return t;
}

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

(async function () {
	// ── Which files carry the button ──────────────────────────────────────────
	{
		const t = boot();
		await wait(10);
		await t.open('c2');
		const png = t.optionsFor('chart.png'), pdf = t.optionsFor('brief.pdf');
		check('a reopened picture and a reopened document each have an options button named for the file',
			!!png && !!pdf && png.closest('.message-image-preview') && pdf.closest('.message-file-indicator'),
			t.all('.attachment-menu-btn').map(b => b.getAttribute('aria-label')).join(', '));
		check('the button says it opens a menu, closed',
			png && png.getAttribute('aria-haspopup') === 'menu' && png.getAttribute('aria-expanded') === 'false');
		check('an AI-created document card has none',
			!!t.$('.tool-output-card') && !t.$('.tool-output-card .attachment-menu-btn') && t.all('.attachment-menu-btn').length === 2);

		await t.open('c4');
		check('a conversation shared with the person carries no options on its files',
			!!t.$('.message-image-preview') && t.all('.attachment-menu-btn').length === 0);
	}

	// ── A live turn: the file just sent ───────────────────────────────────────
	{
		let inits = 0;
		const t = boot({ routes: {
			'/uploads/init': () => json({ file_id: inits++ ? 'f8' : 'f7', upload_url: 'https://blob.test/o' }),
			'/uploads/commit': () => json({ status: 'ready' }),
			'/uploads/f7/save': () => json({ document_id: 'd7', file_name: 'notes.pdf' }),
		} });
		await wait(10);
		const input = t.$('#uploadFileInput');
		Object.defineProperty(input, 'files', { configurable: true, value: [
			new t.w.File(['%PDF'], 'notes.pdf', { type: 'application/pdf' }),
			new t.w.File([new Uint8Array([137, 80, 78, 71])], 'photo.png', { type: 'image/png' }),
		] });
		input.dispatchEvent(new t.w.Event('change', { bubbles: true }));
		await wait(30);
		t.stream = sse();
		const box = t.$('#composerInput');
		box.value = 'Read this';
		box.dispatchEvent(new t.w.Event('input', { bubbles: true }));
		t.key(box, 'Enter');
		await wait(30);
		const before = t.writes().length;
		t.press(t.optionsFor('notes.pdf'));
		await wait(10);
		check('before the reply names the new chat, the options send nothing and say to try again',
			!t.$('[role="menu"]') && t.writes().length === before && t.info() === 'Try again once the reply has started.',
			JSON.stringify({ info: t.info(), writes: t.writes().slice(before) }));
		t.stream.send({ type: 'done', thread_id: 'c9', choices: [{ message: { content: 'Read it.' } }] });
		t.stream.end();
		await wait(50);
		const live = t.optionsFor('notes.pdf');
		check('the document just sent has an options button', !!live, t.$('#messagesList') && t.$('#messagesList').innerHTML.slice(0, 300));
		const livePic = t.optionsFor('photo.png');
		check('the picture just sent has one too, on its tile', !!livePic && !!livePic.closest('.message-image-preview'),
			t.$('.message-user') && t.$('.message-user').innerHTML.slice(0, 400));
		if (live) {
			t.press(live);
			await t.pick('Save to Documents');
			const save = t.writes().find(c => c.url === '/uploads/f7/save');
			check('the live file saves under the conversation it was sent in', save && save.body.thread_id === 'c9', JSON.stringify(t.writes()));
		}
	}

	// ── The menu from the keyboard ─────────────────────────────────────────────
	{
		const t = boot();
		await wait(10);
		await t.open('c2');
		const btn = t.optionsFor('chart.png');
		t.press(btn);
		const menu = t.$('[role="menu"]');
		const items = t.items();
		check('the menu offers Save to Documents, Save to a Project and Delete, focus on the first',
			JSON.stringify(items.map(i => i.textContent)) === '["Save to Documents","Save to a Project","Delete"]'
				&& t.focused() === items[0] && btn.getAttribute('aria-expanded') === 'true',
			JSON.stringify(items.map(i => i.textContent)));
		check('the menu is named for files', menu && menu.getAttribute('aria-label') === 'File options', menu && menu.getAttribute('aria-label'));
		if (items.length === 3) {
			t.key(items[0], 'ArrowDown');
			const down = t.focused() === items[1];
			t.key(items[1], 'ArrowUp'); t.key(items[0], 'ArrowUp');
			check('arrow keys move through the items and wrap', down && t.focused() === items[2]);
		}
		t.key(t.focused(), 'Escape');
		check('Escape closes the menu and focus goes back to the button',
			!t.$('[role="menu"]') && t.focused() === btn && btn.getAttribute('aria-expanded') === 'false');
	}

	// ── Save to Documents ──────────────────────────────────────────────────────
	{
		const t = boot();
		await wait(10);
		await t.open('c2');
		t.press(t.optionsFor('brief.pdf'));
		await t.pick('Save to Documents');
		const w = t.writes();
		check('Save to Documents POSTs the conversation and nothing else',
			w.length === 1 && w[0].url === '/uploads/f2/save' && w[0].method === 'POST' && JSON.stringify(w[0].body) === '{"thread_id":"c2"}',
			JSON.stringify(w));
		check('and says where it went, under the name it was saved as', t.info() === 'Saved to Documents as brief (2).pdf.', t.info());

		const r = boot({ routes: { '/uploads/f2/save': () => json({ detail: { error: 'too_large', message: 'This file is too large to keep.' } }, 413) } });
		await wait(10);
		await r.open('c2');
		r.press(r.optionsFor('brief.pdf'));
		await r.pick('Save to Documents');
		check('a refusal shows the server\'s own words', r.error() === 'This file is too large to keep.' && !r.info(), r.error());
	}

	// ── Save to a Project ──────────────────────────────────────────────────────
	{
		const t = boot();
		await wait(10);
		await t.open('c2');
		t.press(t.optionsFor('chart.png'));
		await t.pick('Save to a Project');
		const items = t.items().map(i => i.textContent);
		check('the project picker lists the active projects only', JSON.stringify(items) === '["Launch"]', JSON.stringify(items));
		await t.pick('Launch');
		const w = t.writes();
		check('picking one POSTs the conversation and the project',
			w.length === 1 && w[0].url === '/uploads/f1/save' && JSON.stringify(w[0].body) === '{"thread_id":"c2","project_id":"p1"}',
			JSON.stringify(w));
		check('and says which project it went to', t.info() === 'Saved to Launch as chart.png.', t.info());
		check('the menu has closed', !t.$('[role="menu"]'));

		// The chat row's own "Move to project", through the same picker.
		const c = boot();
		await wait(10);
		c.press(c.$('.conversation-item[data-id="c2"] .conversation-menu-btn'));
		await c.pick('Add to project…');
		await c.pick('Launch');
		const moved = c.writes();
		check('the chat row\'s Add to project still moves the chat, and the menu closes',
			moved.length === 1 && moved[0].method === 'PUT' && moved[0].url === '/conversations/c2/project'
				&& JSON.stringify(moved[0].body) === '{"project_id":"p1"}' && !c.$('[role="menu"]'),
			JSON.stringify(moved));

		const e = boot({ routes: { '/projects': { projects: [] } } });
		await wait(10);
		await e.open('c2');
		e.press(e.optionsFor('chart.png'));
		await e.pick('Save to a Project');
		check('no projects: the picker\'s own empty line', !!e.$('.chat-menu-empty') && e.writes().length === 0);
	}

	// ── Delete ─────────────────────────────────────────────────────────────────
	{
		const t = boot();
		await wait(10);
		await t.open('c2');
		t.answer = false;
		t.press(t.optionsFor('chart.png'));
		await t.pick('Delete');
		check('Delete asks first, in the agreed words',
			t.confirms[0] === 'Delete this file? It is removed now, and Staff AI can no longer open it. Copies saved to Documents or a project stay.',
			t.confirms[0]);
		check('a cancelled confirm sends nothing and keeps the file', t.writes().length === 0 && !!t.optionsFor('chart.png'));

		t.answer = true;
		t.press(t.optionsFor('chart.png'));
		await t.pick('Delete');
		const w = t.writes();
		check('a confirmed delete DELETEs the file with its conversation',
			w.length === 1 && w[0].method === 'DELETE' && w[0].url === '/uploads/f1?thread_id=c2', JSON.stringify(w));
		const msg = t.$('.message-user');
		check('the file\'s place reads "File deleted", plain text, no link and no options',
			!!msg && !msg.querySelector('img') && !t.optionsFor('chart.png') && !!msg.querySelector('.message-file-deleted')
				&& msg.querySelector('.message-file-deleted').textContent === 'File deleted' && !msg.querySelector('.message-file-deleted a, .message-file-deleted button'),
			msg && msg.innerHTML.slice(0, 400));
		check('focus moves to "File deleted"', t.focused() === msg.querySelector('.message-file-deleted'),
			t.focused() && t.focused().outerHTML.slice(0, 80));
		check('the other file stays as it was', !!t.optionsFor('brief.pdf'));
		await t.open('c3');
		await t.open('c2');
		check('"File deleted" stays when the conversation is drawn again', !!t.$('.message-file-deleted') && !t.optionsFor('chart.png'));

		const g = boot({ routes: { '/uploads/f2': () => json({ detail: 'Not found' }, 404) } });
		await wait(10);
		await g.open('c2');
		g.press(g.optionsFor('brief.pdf'));
		await g.pick('Delete');
		check('a 404 (already gone) also reads "File deleted", with no error',
			!g.optionsFor('brief.pdf') && g.all('.message-file-deleted').length === 1 && !g.error(), g.error());

		const s = boot({ routes: { '/uploads/f2/save': () => json({ detail: 'Not found' }, 404) } });
		await wait(10);
		await s.open('c2');
		s.press(s.optionsFor('brief.pdf'));
		await s.pick('Save to Documents');
		check('a save that answers 404 turns the file into "File deleted"',
			!s.optionsFor('brief.pdf') && s.all('.message-file-deleted').length === 1);

		const f = boot({ routes: { '/uploads/f2': () => json({ detail: { message: 'The file store did not answer. Try again.' } }, 502) } });
		await wait(10);
		await f.open('c2');
		f.press(f.optionsFor('brief.pdf'));
		await f.pick('Delete');
		check('any other failure shows the server\'s words and leaves the file',
			f.error() === 'The file store did not answer. Try again.' && !!f.optionsFor('brief.pdf') && !f.$('.message-file-deleted'), f.error());
	}

	// ── Already gone when the conversation opens ───────────────────────────────
	{
		const t = boot();
		await wait(10);
		await t.open('c3');
		await wait(30);
		const msg = t.$('.message-user');
		check('a reopened picture whose fetch answers 404 shows "File deleted"',
			!!msg && !msg.querySelector('img') && !!msg.querySelector('.message-file-deleted') && !t.optionsFor('old.png'),
			msg && msg.innerHTML.slice(0, 300));
	}

	console.log('harness-attached-file-actions: save or delete a file the person attached (v11.8.0)');
	results.forEach(r => console.log(r));
	console.log(pass + ' passed, ' + fail + ' failed');
	process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
