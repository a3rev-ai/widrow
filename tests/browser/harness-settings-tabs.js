/*
 * Digital Employees → Settings: the tabs, the way to the Tenant Portal (v8.2.3),
 * and the Connection status line (v8.2.4).
 *
 * The Knowledge Base tab shipped in 2026-03 with a "Knowledge Base Sync Status"
 * card whose status box was filled by nothing — no JS, no PHP, anywhere in the
 * plugin — so every owner who opened it read "Loading sync status..." forever.
 * Content sync is the tenant portal's Knowledge page. The tab is gone; the one
 * thing on it that worked, the Open Tenant Portal button, moved to Connection,
 * which is where a site owner already goes for the portal — and is the only
 * place on the page the portal is linked at all.
 *
 * Read off the shipped template, so the checks bite by editing it.
 *
 * Check 6 is the one that outlives this PR: it names no tab — it ENUMERATES the
 * $tabs keys and insists each one has a panel to open, so the next tab removed
 * without its panel (or added without one) is caught here.
 *
 * Checks 7-9 are the status line beside the green dot. It read "Last sync: 2
 * months ago" off widrow_ai_conn_last_sync_at — an option written only when the
 * connection is established (the OAuth callback, or a manual save) and deleted
 * on disconnect. Nothing about the content sync touches it, so the label named
 * the wrong event: it is the date the site was connected, and now says so.
 *
 * Check 9 is the cost of a bare "since": it has no sentence of its own, so it
 * reads off the label beside it. On a salt-rotated site that label is
 * "Credentials error — reconnect", which $is_connected alone does not exclude —
 * the line is held to the same condition $status_class is built from.
 *
 * Checks 10-21 run the shipped admin script in jsdom (v12.1.3): which tab opens,
 * and the line that says the website is being read, which asks every 5 seconds
 * only while the Connection tab is on screen, stops at an end state or when the
 * count has not moved for 10 minutes, and is painted as text.
 *
 * 21 checks.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const TEMPLATE = 'templates/admin-settings.php';
const SRC = fs.readFileSync(path.join(extract.REPO, TEMPLATE), 'utf8');

let pass = 0, fail = 0;
const results = [];
function check(n, label, cond, detail) {
	if (cond) { pass++; results.push('  ok   ' + String(n).padStart(2) + '. ' + label); }
	else { fail++; results.push('  FAIL ' + String(n).padStart(2) + '. ' + label + (detail ? ' -- ' + detail : '')); }
}

// ── Reading the template ────────────────────────────────────────────────────
//
// The nav renders one button per $tabs key (id="tab-<key>", aria-controls
// "panel-<key>"), so the keys ARE the tabs.
const tabsBlock = /\$tabs\s*=\s*array\(([\s\S]*?)\);/.exec(SRC);
const tabIds = tabsBlock
	? Array.from(tabsBlock[1].matchAll(/'([a-z0-9-]+)'\s*=>/g)).map(m => m[1]) : [];

// One panel's markup: from its id to the next panel's, or the end of the file.
function panel(id) {
	const start = SRC.indexOf('id="panel-' + id + '"');
	if (start === -1) return '';
	const next = SRC.indexOf('id="panel-', start + 1);
	return SRC.slice(start, next === -1 ? SRC.length : next);
}

let n = 0;

// ── 1-3. The tab is gone, and so is the box that never filled ───────────────
check(++n, 'the tab list has no Knowledge Base entry',
	tabIds.length > 0 && !tabIds.includes('knowledge-base'),
	tabIds.length === 0 ? 'no $tabs array found at all' : 'tabs: ' + tabIds.join(', '));

check(++n, 'no Knowledge Base panel is left behind for a stale link to open',
	!/panel-knowledge-base|tab-knowledge-base/.test(SRC));

check(++n, 'the status box nothing ever filled is gone with it',
	!/widrow-ai-kb-status|widrow-ai-kb-loading|Loading sync status/.test(SRC));

// ── 4-5. The Open Tenant Portal button, on Connection ───────────────────────
//
// Held to the PANEL, not the file: the point of the move is where it renders.
const connection = panel('connection');

check(++n, 'the Connection panel carries the Open Tenant Portal link',
	/Open Tenant Portal/.test(connection),
	connection === '' ? 'no #panel-connection found at all'
		: 'the only mention in the file is outside the panel');

check(++n, 'the link is the site\'s own Tenant Portal address, rendered only when there is one',
	/Widrow_AI_OAuth::get_tenant_portal_url\(\)/.test(connection) &&
	/if \( ! empty\( \$defho_url \) \)/.test(connection) &&
	/href="<\?php echo esc_url\( \$defho_url \); \?>"/.test(connection));

// ── 6. Every tab still opens something ──────────────────────────────────────
const orphans = tabIds.filter(id => panel(id) === '');
check(++n, 'every tab in the list has a panel to open (' + tabIds.length + ' tabs)',
	tabIds.length > 0 && orphans.length === 0,
	tabIds.length === 0 ? 'no $tabs array found at all'
		: 'no panel for: ' + orphans.join(', '));

// ── 7-9. The status line says when the site was connected ───────────────────
check(++n, 'the status line says "since <date>", and nothing says "Last sync"',
	/esc_html__\( 'since %s', 'widrow-ai' \)/.test(connection) &&
	!/Last sync/.test(SRC),
	/Last sync/.test(SRC) ? 'the old label is still in the template'
		: 'no "since %s" in the Connection panel');

check(++n, 'the date is the site\'s own date format, not a time-ago',
	/date_i18n\( get_option\( 'date_format' \), strtotime\( \$conn_last_sync \) \)/.test(connection) &&
	!/human_time_diff/.test(connection));

// A bare "since" has to attach to the word beside it, so the line renders only
// where that word is "Connected" — the SAME condition $status_class is built
// from, credential error and all, not just $is_connected.
check(++n, 'the line is held to the connected state $status_class is built from',
	/if \( \$is_connected && ! \$has_encryption_error && ! empty\( \$conn_last_sync \) \)/.test(connection) &&
	/\$status_class = \( \$is_connected && ! \$has_encryption_error \)/.test(SRC));

// ── 10-21. The shipped script: the tab that opens, and the status line ───────
const ADMIN = fs.readFileSync(extract.ADMIN_PATH, 'utf8');

// The page as PHP marks it: `selected` is the tab with aria-selected="true".
function boot(selected, opts) {
	const dom = new JSDOM('<!doctype html><html><body>' + tabIds.map(id =>
		'<button class="widrow-ai-tab" id="tab-' + id + '" aria-selected="' + (id === selected) + '"></button>' +
		'<div class="widrow-ai-panel" id="panel-' + id + '" hidden>' +
		(id === 'connection' ? '<div id="widrow-ai-read-status"></div>' : '') + '</div>').join('') +
		'</body></html>', { url: 'https://site.test/wp-admin/admin.php?page=widrow-ai' + (opts.url || ''), runScripts: 'outside-only' });
	const w = dom.window;
	const p = { w: w, sent: [], timers: new Map(), now: 1e12, hidden: false };
	w.Date.now = () => p.now;
	w.setTimeout = (fn, ms) => { p.timers.set(p.timers.size + 1, { fn, ms }); return p.timers.size; };
	w.clearTimeout = id => { if (p.timers.has(id)) p.timers.get(id).fn = null; };
	Object.defineProperty(w.document, 'hidden', { get: () => p.hidden });
	if (opts.remembered) w.localStorage.setItem('widrow_ai_active_tab', opts.remembered);
	w.widrowAiAdmin = { ajaxUrl: '/ajax', testNonce: 'n' };
	w.fetch = (url, req) => {
		p.sent.push(Object.fromEntries(req.body.entries()));
		const answer = opts.answers.length > 1 ? opts.answers.shift() : opts.answers[0];
		return answer ? Promise.resolve({ json: () => Promise.resolve(answer) }) : Promise.reject(new Error('down'));
	};
	w.eval(ADMIN);
	w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
	p.settle = () => new Promise(r => setTimeout(r, 5));
	// Runs the timers waiting now; returns their delays.
	p.tick = async () => {
		const due = Array.from(p.timers.values()).filter(t => t.fn);
		due.forEach(t => { const fn = t.fn; t.fn = null; p.now += t.ms; fn(); });
		await p.settle();
		return due.map(t => t.ms);
	};
	p.open = () => tabIds.filter(id => !w.document.getElementById('panel-' + id).hasAttribute('hidden')).join();
	p.el = w.document.getElementById('widrow-ai-read-status');
	p.line = () => p.el.textContent;
	return p;
}
const portal = { before: 'Still being read. See your ', link: 'Tenant Portal', url: 'https://portal.test/', after: '.' };
const reading = (text, done) => ({ success: true, data: { before: text, done: done || 0, stalled: portal } });
const ready = text => ({ success: true, data: { before: text, link: 'Open', url: 'https://site.test/', after: '' } });
const IMG = '<img src=x onerror=alert(1)>';

(async function () {
	const none = [{ success: false }];
	check(++n, 'with no hash and nothing remembered, the tab the page marks as open is the one open',
		boot('connection', { answers: none }).open() === 'connection' &&
		boot('branding', { answers: none }).open() === 'branding');
	check(++n, 'a hash wins, then a remembered tab',
		boot('connection', { answers: none, url: '#escalation', remembered: 'chat-settings' }).open() === 'escalation' &&
		boot('connection', { answers: none, remembered: 'chat-settings' }).open() === 'chat-settings');

	let p = boot('connection', { answers: [reading('Reading'), reading('Reading 9', 9), ready('Read: 2 ' + IMG + '. ')] });
	await p.settle();
	const first = p.line();
	const delays = await p.tick();
	check(++n, 'while reading, the line is painted and asked for again after 5 seconds',
		first === 'Reading' && p.line() === 'Reading 9' && delays.join() === '5000' &&
		p.sent.length === 2 && p.sent[0].action === 'widrow_ai_read_status' && p.sent[0].nonce === 'n');
	await p.tick();
	const atReady = p.sent.length;
	await p.tick();
	p.w.document.dispatchEvent(new p.w.Event('visibilitychange'));
	p.w.document.getElementById('tab-connection').click();
	await p.settle();
	check(++n, 'at ready it stops asking, also when the tab or page is shown again',
		p.line() === 'Read: 2 ' + IMG + '. Open' && atReady === 3 && p.sent.length === 3, 'asked ' + p.sent.length + ' times');
	const a = p.el.querySelector('a');
	check(++n, 'a content type named as markup is shown as inert text, and the link opens a new tab',
		p.el.children.length === 1 && a && a.href === 'https://site.test/' && a.target === '_blank' && a.rel === 'noopener');

	let stopped = true;
	for (const answer of [{ success: false }, null]) {
		p = boot('connection', { answers: [reading('Reading'), answer] });
		await p.settle();
		await p.tick();
		await p.tick();
		stopped = stopped && p.line() === '' && p.sent.length === 2;
	}
	check(++n, 'an error or a failed request clears the line and stops', stopped);

	p = boot('branding', { answers: [reading('Reading')] });
	await p.settle();
	const unopened = p.sent.length;
	p.w.document.getElementById('tab-connection').click();
	await p.settle();
	const opened = p.sent.length;
	p.w.document.getElementById('tab-branding').click();
	await p.tick();
	await p.tick();
	check(++n, 'it asks only while the Connection tab is the open one',
		unopened === 0 && opened === 1 && p.sent.length === 1, [unopened, opened, p.sent.length].join());

	p = boot('connection', { answers: [reading('Reading')] });
	await p.settle();
	p.hidden = true;
	await p.tick();
	await p.tick();
	const whileHidden = p.sent.length;
	p.hidden = false;
	p.w.document.dispatchEvent(new p.w.Event('visibilitychange'));
	await p.settle();
	check(++n, 'a hidden page is not asked for; shown again, it is', whileHidden === 1 && p.sent.length === 2);

	p = boot('connection', { answers: [reading('Starting')], url: '&def_oauth=success#connection' });
	await p.settle();
	p.now += 170000;
	await p.tick();
	await p.tick();
	await p.tick();
	check(++n, 'it says the person has just arrived for 3 minutes after connecting, and not after',
		p.sent.map(s => s.arrived || '0').join() === '1,1,0,0',
		p.sent.map(s => s.arrived || '0').join());

	// Ten minutes of asking: 120 ticks of 5 seconds.
	p = boot('connection', { answers: [reading('Reading 3', 3)] });
	await p.settle();
	for (let i = 0; i < 119; i++) await p.tick();
	const almost = p.line();
	await p.tick();
	const asked = p.sent.length;
	await p.tick();
	check(++n, 'a count that has not moved for 10 minutes: it says so, with the portal link, and stops',
		almost === 'Reading 3' && p.line() === 'Still being read. See your Tenant Portal.' &&
		p.el.querySelector('a').href === 'https://portal.test/' && asked === 121 && p.sent.length === 121,
		[almost, p.line(), asked, p.sent.length].join(' | '));

	const moving = Array(100).fill(reading('Reading 3', 3)).concat([reading('Reading 4', 4)]);
	p = boot('connection', { answers: moving });
	await p.settle();
	for (let i = 0; i < 219; i++) await p.tick();
	const restarted = p.line();
	await p.tick();
	check(++n, 'a count that moves starts the 10 minutes again',
		restarted === 'Reading 4' && p.line() === 'Still being read. See your Tenant Portal.', restarted + ' | ' + p.line());

	check(++n, 'after an error the connect button gets its own label back',
		(ADMIN.match(/btn\.textContent = 'Start free or connect';/g) || []).length === 2 && !/Connect to DEFHO/.test(ADMIN));

	console.log('\n' + results.join('\n'));
	console.log('\n=== ' + pass + ' passed, ' + fail + ' failed (of ' + (pass + fail) + ') ===');
	process.exit(fail > 0 ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
