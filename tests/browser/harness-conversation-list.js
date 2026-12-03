/*
 * The history list keeps its place — behavioural harness (v8.1.2).
 *
 * renderConversationList() redraws the list whole on every change: it removes
 * every .conversation-item and appends them again. A scroller whose children all
 * leave is a scroller at 0, so opening a conversation from far down the history
 * threw the list back to the top while it loaded — and the row just tapped was
 * off the screen. The redraw now reads the offset before the rows go and puts it
 * back once they are all returned.
 *
 * Runs the SHIPPED renderConversationList (sliced by marker, tests/browser/
 * extract.js) inside jsdom against the SHIPPED markup of the list and its
 * placeholder. jsdom does no layout, so scrollTop is instrumented on the element
 * itself: that is what lets a check see WHEN it was read and written, and not
 * only what it ends up as.
 *
 *  1. The place is kept: a redraw leaves the offset where the reader left it.
 *  2. Every way the list is redrawn: a conversation opened, loaded, renamed,
 *     deleted, and the empty list. And the two halves of the rule: a send
 *     re-fetches the list and the open chat comes back at the TOP, where keeping
 *     the offset would hide it, so it is brought back on screen — while a distant
 *     rename, with the open chat where it was, leaves the reader untouched. The
 *     reveal is conditional on the open row having MOVED, and that is the half a
 *     bite must catch: make it unconditional and the distant-rename case fails.
 *  3. The redraw still does its job: the rows are the conversations, in order,
 *     and the open one is the row marked .active (which is what the CSS paints).
 *
 * Bite check: point the env var at the block as it stood in 8.1.1 —
 *   git show origin/main:assets/js/staff-ai.js | sed -n '/^\tfunction renderConversationList/,/Chat Options: the row/p' > /tmp/old.js
 *   CONVERSATION_LIST=/tmp/old.js node tests/browser/harness-conversation-list.js
 *
 *  4. The list says it is loading (W82, 9.6.1): the shipped placeholder reads
 *     "Loading conversations…" with a spinner, and "No conversations yet" shows only
 *     once the fetch has ended with an empty list.
 *  5. The list is honest when it fails (11.6.5): a failed load says the conversations
 *     could not be loaded, with Retry, and never "No conversations yet"; Retry and a
 *     return to the front load it again; and only the newest of two overlapping loads
 *     is drawn, so an older answer landing last cannot empty a list that loaded.
 *
 * Bite check for 5 — the load and the redraw as they stand on origin/main:
 *   git show origin/main:assets/js/staff-ai.js | sed -n '/^	async function loadConversations() {/,/^	function renderConversationList() {/p' | sed '$d' > /tmp/old-load.js
 *   git show origin/main:assets/js/staff-ai.js | sed -n '/^	function renderConversationList/,/Chat Options: the row/p' | sed '$d' > /tmp/old-list.js
 *   CONVERSATION_LOAD=/tmp/old-load.js CONVERSATION_LIST=/tmp/old-list.js node tests/browser/harness-conversation-list.js
 *
 *  6. Opening a conversation from the list takes down the could-not-be-opened line
 *     (11.6.7): a row tapped or opened with Enter clears it before the chat loads; its
 *     ⋮ menu does not.
 *
 * 25 checks.
 */
const { JSDOM } = require('jsdom');
const extract = require('./extract');
const BLOCK = extract.conversationList();

// One row's height and the list's, for the modelled scroller below.
const ROW = 60, VIEWPORT = 120;

let pass = 0, fail = 0;
const results = [];
function check(label, cond, detail) {
	if (cond) { pass++; results.push('  ok   ' + label); }
	else { fail++; results.push('  FAIL ' + label + (detail ? ' -- ' + detail : '')); }
}

// The SHIPPED markup: the list is a <nav> and the placeholder is the child every
// row is inserted before.
const HTML = `<!doctype html><html><body>
<nav class="conversation-list" id="conversationList" aria-label="Conversations">
	<div class="conversation-list-placeholder" id="conversationPlaceholder">No conversations yet</div>
</nav>
</body></html>`;

function boot(conversations, currentConversationId) {
	const dom = new JSDOM(HTML);
	const calls = [];
	const window = dom.window, document = window.document;
	const list = document.getElementById('conversationList');

	// jsdom has no layout, so scrollTop would answer 0 to every question and a
	// harness built on it would pass on the broken code too. Stand a real scroller
	// on the element: rows of a fixed height inside a fixed viewport, and — this is
	// the whole of the bug — an offset CLAMPED to the content as a browser clamps
	// it, the moment a row leaves. Empty the list and the offset is 0 and stays 0;
	// nothing but writing it back puts the reader where they were.

	let offset = 0;
	const rows = () => list.querySelectorAll('.conversation-item').length;
	const ceiling = () => Math.max(0, rows() * ROW - VIEWPORT);
	const clamp = () => { offset = Math.max(0, Math.min(offset, ceiling())); };
	Object.defineProperty(list, 'scrollTop', {
		configurable: true,
		get() { return offset; },
		set(v) { offset = Math.max(0, Math.min(v, ceiling())); },
	});
	// A browser re-clamps on the mutation itself, not at the next read: the rows
	// are removed one at a time, and by the last one the ceiling is 0.
	const remove = window.Element.prototype.remove;
	window.Element.prototype.remove = function () { remove.call(this); clamp(); };
	const insertBefore = list.insertBefore;
	list.insertBefore = function (node, ref) { const r = insertBefore.call(list, node, ref); clamp(); return r; };
	// jsdom has no scrollIntoView either. 'nearest' scrolls the least it can: a row
	// above the fold comes to the top edge, one below it to the bottom edge, and a
	// row already in view does not move the list at all.
	window.Element.prototype.scrollIntoView = function () {
		const all = Array.from(list.querySelectorAll('.conversation-item'));
		const i = all.indexOf(this);
		if (i < 0) return;
		const top = i * ROW, bottom = top + ROW;
		if (top < offset) offset = top;
		else if (bottom > offset + VIEWPORT) offset = bottom - VIEWPORT;
	};

	// currentConversationId is a parameter, and a parameter is a binding the
	// returned setter can write: that is how a check taps a row and redraws.
	const api = new window.Function(
		'window', 'document', 'conversationList', 'conversationPlaceholder', 'conversationsLoaded', 'conversationsFailed',
		'conversations', 'currentConversationId', 'closeChatMenu', 't', 'formatTime',
		'loadConversation', 'openChatMenu', 'clearCrashedLine',
		BLOCK + '\nreturn { render: renderConversationList,'
		+ ' open: function (id) { currentConversationId = id; } };'
	)(
		window, document, list, document.getElementById('conversationPlaceholder'), true, false,
		conversations, currentConversationId, function () {},
		function (key, def) { return def; },
		function (at) { return String(at || ''); },
		function (id) { calls.push('load ' + id); }, function () {}, function () { calls.push('clear'); }
	);

	return {
		window, document, list, render: api.render, open: api.open, calls,
		titles: () => Array.from(list.querySelectorAll('.conversation-item-title')).map(el => el.textContent),
		active: () => Array.from(list.querySelectorAll('.conversation-item.active')).map(el => el.dataset.id),
	};
}

const history = () => Array.from({ length: 12 }, (_, i) => ({
	id: 'c' + i, title: 'Conversation ' + i, updated_at: '2026-09-14T08:0' + (i % 10) + ':00Z',
}));

// ---- 1. the place is kept --------------------------------------------------
{
	const t = boot(history(), null);
	t.render();
	t.list.scrollTop = 420;            // the reader scrolls down the history
	t.render();

	check('a redraw leaves the offset where the reader left it', t.list.scrollTop === 420,
		'scrollTop=' + t.list.scrollTop);
}

// ---- 2. every way the list is redrawn --------------------------------------
{
	// Opened: the reader scrolls down the history and taps a row. It becomes the
	// current conversation and the list is redrawn under it while it loads — the
	// one Steve reported. c7 and not c9: at this offset c7 is the row actually on
	// screen, and a reader cannot tap a row they cannot see.
	const t = boot(history(), null);
	t.render();
	t.list.scrollTop = 380;
	t.open('c7');
	t.render();
	check('a conversation opened from far down the list: the list does not jump to the top',
		t.list.scrollTop === 380, 'scrollTop=' + t.list.scrollTop);
	check('and the open conversation is the row marked active',
		t.active().join(',') === 'c7', t.active().join(','));
}
{
	// Loaded: more history arrives and is appended to the same array.
	const rows = history();
	const t = boot(rows, null);
	t.render();
	t.list.scrollTop = 300;
	rows.push({ id: 'c12', title: 'Conversation 12', updated_at: '2026-09-14T09:00:00Z' });
	t.render();
	check('more history loaded: the place is kept and the new row is there',
		t.list.scrollTop === 300 && t.titles().length === 13,
		'scrollTop=' + t.list.scrollTop + ' rows=' + t.titles().length);
}
{
	// Renamed: one title changes, the list is redrawn whole.
	const rows = history();
	const t = boot(rows, null);
	t.render();
	t.list.scrollTop = 260;
	rows[4].title = 'The quote for the shed';
	t.render();
	check('a chat renamed: the place is kept and the new name is on the row',
		t.list.scrollTop === 260 && t.titles()[4] === 'The quote for the shed',
		'scrollTop=' + t.list.scrollTop + ' title=' + t.titles()[4]);
}
{
	// The reader has a chat open near the top, has scrolled away from it, and
	// renames something far down the list. The open chat has NOT moved, so the
	// place is still theirs — the reveal must not fire and drag the list back to
	// a row they scrolled away from on purpose.
	const rows = history();
	const t = boot(rows, null);
	t.render();
	t.open('c1');
	t.render();
	t.list.scrollTop = 380;   // scrolled well away from the open chat
	rows[9].title = 'The quote for the shed';
	t.render();
	check('a distant chat renamed while another is open and off screen: the reader keeps their place',
		t.list.scrollTop === 380 && t.active().join(',') === 'c1',
		'scrollTop=' + t.list.scrollTop + ' active=' + t.active().join(','));
}
{
	// Deleted: a row goes and the list is redrawn whole.
	const rows = history();
	const t = boot(rows, null);
	t.render();
	t.list.scrollTop = 240;
	rows.splice(2, 1);
	t.render();
	check('a chat deleted: the place is kept and the row is gone',
		t.list.scrollTop === 240 && t.titles().length === 11 && t.titles().indexOf('Conversation 2') === -1,
		'scrollTop=' + t.list.scrollTop + ' rows=' + t.titles().length);
}
{
	// The empty list takes the same rule out of the function.
	const rows = history();
	const t = boot(rows, null);
	t.render();
	t.list.scrollTop = 200;
	rows.length = 0;
	t.render();
	const placeholder = t.document.getElementById('conversationPlaceholder');
	check('the last chat deleted: the placeholder is shown and the list is at its top',
		placeholder.style.display === 'block' && t.titles().length === 0 && t.list.scrollTop === 0,
		'display=' + placeholder.style.display + ' scrollTop=' + t.list.scrollTop);
}

{
	// A send re-fetches the list (loadConversations runs on every send) and the
	// thread just used comes back FIRST. Keeping the offset would then hold the
	// list where that row no longer is, with the open chat off the top of it —
	// worse than the jump this whole change removes.
	const rows = history();
	const t = boot(rows, null);
	t.render();
	t.list.scrollTop = 380;
	t.open('c7');
	t.render();
	const keptWhileInView = t.list.scrollTop;

	rows.unshift(rows.splice(7, 1)[0]);   // the server returns it newest-first
	t.render();
	check('a send moves the open chat to the top of the list: it is brought back on screen, not left above it',
		t.list.scrollTop === 0 && t.active().join(',') === 'c7',
		'scrollTop=' + t.list.scrollTop + ' active=' + t.active().join(','));
	check('and a redraw that does NOT move the open chat leaves the offset exactly alone',
		keptWhileInView === 380, 'scrollTop=' + keptWhileInView);
}

// ---- 3. the redraw still does its job --------------------------------------
{
	const t = boot(history(), 'c3');
	t.render();
	t.render();   // twice: the rows are replaced, not doubled
	check('the rows are the conversations, in order, once each',
		t.titles().length === 12 && t.titles()[0] === 'Conversation 0' && t.titles()[11] === 'Conversation 11',
		t.titles().length + ' rows');
	check('one row is active — the open conversation, and only it',
		t.active().join(',') === 'c3', t.active().join(','));
}

// ---- 6. opening a conversation takes down the could-not-be-opened line ------
{
	const t = boot(history(), null);
	t.render();
	const row = id => t.list.querySelector('.conversation-item[data-id="' + id + '"]');
	row('c2').dispatchEvent(new t.window.MouseEvent('click', { bubbles: true }));
	// Enter on the row's open button is that button's click (11.7.1: a real button).
	row('c4').querySelector('button.conversation-item-main').click();
	check('a row tapped, and a row opened with Enter, clear the line before the chat loads',
		t.calls.join(',') === 'clear,load c2,clear,load c4', t.calls.join(','));
	t.calls.length = 0;
	row('c5').querySelector('.conversation-menu-btn').dispatchEvent(new t.window.MouseEvent('click', { bubbles: true }));
	check('the row\'s ⋮ menu opens no conversation and leaves the line alone', t.calls.length === 0, t.calls.join(','));
}

// ---- 4. the list says it is loading ----------------------------------------
(async function () {
	const fs = require('fs');
	const LOAD = extract.slice('loadConversations',
		l => l.startsWith('\tasync function loadConversations() {'),
		l => l.startsWith('\tfunction renderConversationList() {'),
		['conversationsLoaded = true'], 'CONVERSATION_LOAD');
	// The SHIPPED placeholder, with its PHP strings as WordPress prints them untranslated.
	const php = fs.readFileSync(extract.TEMPLATE_PATH, 'utf8');
	const placeholder = php.match(/<div class="conversation-list-placeholder"[\s\S]*?<\/div>/)[0]
		.replace(/<\?php echo esc_html__\( '([^']*)', 'widrow-ai' \); \?>/g, '$1');

	function bootLoad(answer) {
		const dom = new JSDOM('<!doctype html><nav id="conversationList">' + placeholder + '</nav>');
		const document = dom.window.document;
		const list = document.getElementById('conversationList');
		const ph = document.getElementById('conversationPlaceholder');
		let error = '', restores = 0, asks = 0;
		const ask = function () { asks++; return answer.apply(null, arguments); };
		const api = new dom.window.Function(
			'window', 'document', 'conversationList', 'conversationPlaceholder', 'apiRequest',
			'closeChatMenu', 't', 'formatTime', 'loadConversation', 'openChatMenu', 'hideError', 'showError', 'console',
			'restoreConversation',
			'let conversations = [], currentConversationId = null, conversationsLoaded = false, conversationsFailed = false, listLoad = 0;\n' + LOAD + '\n' + BLOCK +
			'\nreturn { load: loadConversations, render: renderConversationList };'
		)(dom.window, document, list, ph, ask, function () {}, function (k, d) { return d; },
			function () { return ''; }, function () {}, function () {},
			function () { error = ''; }, function (m) { error = m; }, { error() {} }, function () { restores++; });
		return {
			api, error: () => error, asks: () => asks, restores: () => restores,
			set: fn => { answer = fn; },
			text: () => ph.textContent.trim(), spinning: () => !!ph.querySelector('.share-loading-spinner'),
			shown: () => ph.style.display !== 'none',
			rows: () => list.querySelectorAll('.conversation-item').length,
			retry: () => Array.from(ph.querySelectorAll('a')).find(a => a.textContent === 'Retry') || null,
			click: el => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true })),
			front: () => {
				Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
				document.dispatchEvent(new dom.window.Event('visibilitychange'));
			},
		};
	}
	const settle = () => new Promise(r => setTimeout(r, 5));
	const one = [{ id: 'c1', title: 'One', updated_at: '' }];

	let release;
	const t = bootLoad(() => new Promise(r => { release = r; }));
	const loading = t.api.load();
	t.api.render();   // New Chat, a rename: a redraw before the fetch ends
	check('before the list has loaded it says so, with a spinner, even through a redraw',
		t.text() === 'Loading conversations…' && t.spinning() && t.shown(), t.text());
	release({ conversations: [] });
	await loading;
	check('a loaded, empty list says "No conversations yet", and the spinner is gone',
		t.text() === 'No conversations yet' && !t.spinning() && t.shown(), t.text());

	const rows = bootLoad(async () => ({ conversations: [{ id: 'c1', title: 'One', updated_at: '' }] }));
	await rows.api.load();
	check('a loaded list with rows hides the placeholder', !rows.shown());

	// ---- 5. the list is honest when it fails -------------------------------
	const failed = bootLoad(async () => { throw new Error('Backend down.'); });
	await failed.api.load();
	check('a failed fetch says the conversations could not be loaded, never "No conversations yet", with the error showing',
		failed.text() === 'Your conversations could not be loaded. Retry' && !failed.spinning() && failed.shown()
		&& failed.error().indexOf('Backend down.') === 0, failed.text() + ' | ' + failed.error());
	check('and it offers Retry', !!failed.retry());
	failed.api.render();   // a redraw while it is still failed (a chat opened) keeps saying so
	check('a redraw while the list is still failed keeps the could-not-load text', failed.text().indexOf('could not be loaded') !== -1, failed.text());
	failed.set(async () => ({ conversations: one }));
	if (failed.retry()) failed.click(failed.retry());
	await settle();
	check('Retry loads the list again, and the chat the tab had open is restored from it',
		failed.asks() === 2 && failed.rows() === 1 && !failed.shown() && failed.restores() === 1,
		'asks=' + failed.asks() + ' rows=' + failed.rows() + ' restores=' + failed.restores());

	const away = bootLoad(async () => { throw new Error('Backend down.'); });
	await away.api.load();
	away.set(async () => ({ conversations: one }));
	away.front();
	await settle();
	check('back at the front after a failed load, the list loads again by itself',
		away.asks() === 2 && away.rows() === 1 && away.restores() === 1, 'asks=' + away.asks() + ' rows=' + away.rows());
	away.front();
	await settle();
	check('and a return to the front after a load that worked asks for nothing', away.asks() === 2, 'asks=' + away.asks());

	// Two loads overlap (a start, then a turn finishing): the older answers LAST.
	let holdOld;
	const race = bootLoad(() => new Promise((ok, no) => { holdOld = no; }));
	const older = race.api.load();
	race.set(async () => ({ conversations: one }));
	await race.api.load();
	holdOld(new Error('Load failed'));
	await older;
	check('an older load failing after a newer one loaded does not empty the list',
		race.rows() === 1 && !race.shown() && race.error() === '', 'rows=' + race.rows() + ' text=' + race.text());
	let holdStale;
	const stale = bootLoad(() => new Promise(ok => { holdStale = ok; }));
	const first = stale.api.load();
	stale.set(async () => ({ conversations: one }));
	await stale.api.load();
	holdStale({ conversations: [] });
	await first;
	check('nor does an older answer that came back empty', stale.rows() === 1 && !stale.shown(), 'rows=' + stale.rows() + ' text=' + stale.text());
})().then(function () {
	console.log('harness-conversation-list: ' + pass + ' passed, ' + fail + ' failed');
	results.forEach(r => console.log(r));
	process.exit(fail ? 1 : 0);
}, function (e) { console.error(e); process.exit(1); });
