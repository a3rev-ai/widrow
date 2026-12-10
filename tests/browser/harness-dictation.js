/*
 * Dictation on the microphone (v11.6.0) — Customer Chat.
 *
 * Customer Chat runs its SHIPPED module whole in jsdom (as harness-cc-conversation.js does).
 * It gets a fake recorder per createRecorder call, so a check
 * can hold a recording open and hand back what it heard: live words, or a clip.
 *
 * What it holds: the microphone shows wherever the voice is on, named for
 * dictation; a tap records on the mic's own recorder, which no pause ends (it is given no
 * silence stop) and whose live socket asks for no turn signal; a second tap puts the words
 * in the box at the cursor, a space from the words around them, the box focused, and sends
 * nothing; what is then sent is a typed message (no via_voice, no audio, no speech_out) and
 * no recorder opens again after its reply; a recording with no live words is posted to the
 * transcribe request (the widget: direct on its stream token, through the site on a 401 or
 * 403 or with no token) and its text goes in the box; each
 * refusal says its own line and leaves the box as it was; the round button starts
 * and ends the older hands-free voice where conversation mode is off, and during it the mic
 * is that voice's mic, as before.
 */
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const extract = require('./extract');

let pass = 0, fail = 0;
const results = [];
function check(label, cond, detail) {
	if (cond) { pass++; results.push('  ok   ' + String(pass + fail).padStart(2) + '. ' + label); }
	else { fail++; results.push('  FAIL ' + String(pass + fail).padStart(2) + '. ' + label + (detail ? ' -- ' + detail : '')); }
}
async function run(label, fn) {
	try { await fn(); } catch (e) { check(label, false, 'threw ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' ')); }
}
const show = v => JSON.stringify(v);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// One fake recorder per createRecorder call. The mic's own is the one with no silence stop.
function fakeRecorders() {
	const list = [];
	return {
		list,
		create: o => {
			const r = { opts: o, recording: false, starts: [], stops: 0, releases: 0, finish: null };
			r.start = live => { r.starts.push(live); r.recording = true; return Promise.resolve(true); };
			r.isRecording = () => r.recording;
			r.stop = () => { r.recording = false; r.stops++; return new Promise(res => { r.finish = res; }); };
			r.release = () => { r.recording = false; r.releases++; };
			list.push(r);
			return r;
		},
		mic: () => list.find(r => typeof r.opts.onSilence !== 'function'),
		handsFree: () => list.find(r => typeof r.opts.onSilence === 'function'),
	};
}
const VOICE_SRC = fs.readFileSync(extract.VOICE_PATH, 'utf8');
// The shared module's own insert and wave, taken from the SHIPPED widrow-ai-voice.js in each page.
function realInsert(w) { w.eval(VOICE_SRC); const f = w.DefVoice.insertAtCursor; w.realWave = w.DefVoice.createWave; delete w.DefVoice; return f; }
// A real recorder stays recording until the browser's onstop fires; a second stop() meanwhile finds it inactive and resolves null.
function lagging(r) {
	const stop = r.stop;
	let asked = false;
	r.stop = () => {
		if (asked) { r.lateStops = (r.lateStops || 0) + 1; return Promise.resolve(null); }
		asked = true;
		const p = stop();
		r.recording = true;
		return p;
	};
}
const SAID = { transcript: 'book a table for two', spoke: true, seconds: 2.4, mime: 'audio/webm', blob: {} };
const CLIP = { spoke: true, seconds: 3.2, mime: 'audio/mp4', blob: {} };

// ── Customer Chat ────────────────────────────────────────────────────────
const MODULE = extract.customerChatSource();
const VENDOR = ['assets/js/def-persona.js', 'assets/js/vendor/marked.min.js', 'assets/js/vendor/purify.min.js',
	'assets/js/widrow-ai-product-cards.js'].map(f => fs.readFileSync(path.join(extract.REPO, f), 'utf8'));
const CC = {
	apiBaseUrl: 'https://api.example.test',
	chatStreamUrl: 'https://shop.test/wp-json/widrow-ai/v1/chat/stream',
	streamTokenUrl: 'https://shop.test/wp-json/widrow-ai/v1/chat/stream-token',
	wpRestUrl: 'https://shop.test/wp-json/widrow-ai/v1/',
	wpRestRoot: 'https://shop.test/wp-json/',
	restUrl: 'https://shop.test/wp-json/widrow-ai/v1/context-token',
	loginUrl: 'https://shop.test/wp-admin/admin-ajax.php',
	nonce: 'n0nce', wpRestNonce: 'n0nce', assistantName: 'Joe', isLoggedIn: false,
};
const DIRECT = 'https://api.example.test/api/chat/stream';
const DIRECT_TRANSCRIBE = 'https://api.example.test/api/customer/voice/transcribe';
const SITE_TRANSCRIBE = CC.wpRestUrl + 'chat/voice/transcribe';

async function bootWidget(opts) {
	opts = opts || {};
	const dom = new JSDOM('<!doctype html><html><head></head><body><div id="host"></div></body></html>',
		{ url: 'https://shop.test/', runScripts: 'outside-only', pretendToBeVisual: true });
	const w = dom.window;
	extract.stubMatchMedia(w);
	if (opts.reduced) w.reducedMotion = 'reduce';
	const realST = w.setTimeout.bind(w);
	w.setTimeout = (fn, ms) => realST(fn, Math.min(ms || 0, 1));
	for (const src of VENDOR) w.eval(src);
	w.ReadableStream = function () {};
	w.WidrowAiPageContextHelper = { build: () => ({ canonical_path: '/' }), markShipped() {} };
	const recs = fakeRecorders();
	const h = { w, recs, sent: [], transcribes: [], mints: 0,
		direct: opts.direct || (() => ({ status: 200, body: { text: 'from the clip' } })),
		site: opts.site || (() => ({ status: 200, body: { text: 'from the site' } })) };
	const res = (body, status) => Promise.resolve({ ok: status >= 200 && status < 300, status,
		headers: { get: () => null }, json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) });
	function sse(events) {
		const enc = new w.TextEncoder();
		const chunks = events.map(e => enc.encode('data: ' + JSON.stringify(e) + '\n\n'));
		return Promise.resolve({ ok: true, status: 200, body: { getReader: () => ({
			read: () => Promise.resolve(chunks.length ? { done: false, value: chunks.shift() } : { done: true }) }) } });
	}
	w.fetch = function (url, init) {
		url = String(url); init = init || {};
		if (url === CC.streamTokenUrl) {
			h.mints++;
			if (opts.noToken) return res({}, 503);
			return res({ token: 'tok-' + h.mints, exp: Math.floor(Date.now() / 1000) + 600, stream_url: DIRECT, live_url: 'wss://api.example.test/api/customer/voice/live' }, 200);
		}
		if (url === CC.wpRestUrl + 'chat/voice') return res({ enabled: true, conversation: !!opts.conversation }, 200);
		if (url === DIRECT_TRANSCRIBE || url === SITE_TRANSCRIBE) {
			const call = { road: url === DIRECT_TRANSCRIBE ? 'direct' : 'site', body: JSON.parse(init.body), headers: init.headers, credentials: init.credentials, method: init.method };
			h.transcribes.push(call);
			const a = (call.road === 'direct' ? h.direct : h.site)(call);
			return res(a.body, a.status);
		}
		if (url.indexOf('/api/customer/employee-tools') !== -1) return res({ tools: [] }, 200);
		if (url === DIRECT || url === CC.chatStreamUrl) {
			const body = JSON.parse(init.body);
			h.sent.push(body);
			return sse([{ type: 'text_delta', text: 'Typed reply.' }, { type: 'done', thread_id: 'thr-1', choices: [{ message: { content: 'Typed reply.' } }] }]);
		}
		return res({}, 200);
	};
	const insertAtCursor = realInsert(w);
	w.DefVoice = {
		supported: () => true, micAllowedBySite: () => true, isStopPhrase: () => false, insertAtCursor, createWave: w.realWave,
		createSpeaker: () => ({ stop() {}, unlock() {}, end() {}, speak() {}, discard() {}, whenIdle: () => Promise.resolve() }),
		createRecorder: recs.create,
		toBase64: () => Promise.resolve('QUFBQQ=='), log: () => [], note() {},
	};
	const root = w.document.getElementById('host').attachShadow({ mode: 'open' });
	root.innerHTML = '<div class="def-cc-panel"><button class="def-cc-panel-close" aria-label="Close chat"></button></div>';
	w.eval(MODULE);
	w.DEFCustomerChat.init(root, Object.assign({}, CC));
	await sleep(40);
	const $ = sel => root.querySelector(sel);
	Object.assign(h, {
		root,
		mic: () => $('.def-cc-composer-mic'), box: () => $('.def-cc-composer-input'), btn: () => $('.def-cc-composer-send'),
		waveShown: () => $('.def-cc-composer-form').classList.contains('def-cc-composer-form--dictating') && !!$('.def-cc-dictation-wave'),
		bars: () => Array.from(root.querySelectorAll('.def-cc-dictation-wave span')).map(b => b.style.height),
		bubbles: () => Array.from(root.querySelectorAll('.def-cc-message--assistant .def-cc-message-content')).map(b => b.textContent.trim()),
		role: () => ['start', 'end'].find(r => h.btn().classList.contains('def-cc-composer-send--' + r)) ||
			(h.btn().classList.contains('def-cc-composer-send--talk') ? 'send' : 'today'),
		micShown: () => h.mic().style.display !== 'none',
		type: (text, cursor) => {
			h.box().value = text;
			h.box().dispatchEvent(new w.Event('input', { bubbles: true }));
			if (cursor !== undefined) h.box().setSelectionRange(cursor, cursor);
		},
		// Tap, speak, tap: the mic's recorder hands back `heard`.
		dictate: async heard => {
			h.mic().click();
			await sleep(10);
			h.mic().click();
			await sleep(5);
			const r = recs.mic();
			if (r && r.finish) r.finish(heard);
			await sleep(30);
		},
	});
	return h;
}

(async function () {
	// ════ Customer Chat ════
	await run('widget: the controls, conversation off', async () => {
		const h = await bootWidget();
		check('widget, conversation off: the mic shows, named "Dictate"; the round button is Start voice',
			h.micShown() && h.mic().getAttribute('aria-label') === 'Dictate' && h.role() === 'start' &&
				h.btn().getAttribute('aria-label') === 'Start voice',
			show({ mic: h.micShown(), label: h.mic().getAttribute('aria-label'), role: h.role() }));
	});
	await run('widget: the controls, conversation on', async () => {
		const h = await bootWidget({ conversation: true });
		check('widget, conversation on: Start voice as before, and the mic now shows beside it, named "Dictate"',
			h.micShown() && h.mic().getAttribute('aria-label') === 'Dictate' && h.role() === 'start',
			show({ mic: h.micShown(), role: h.role() }));
	});

	await run('widget: tap, speak, tap', async () => {
		const h = await bootWidget();
		h.mic().click();
		await sleep(10);
		const r = h.recs.mic();
		const live = r && r.starts[0];
		check('widget — a tap records on the mic\'s own recorder (no silence stop), live on the stream token with no turn signal, nothing sent',
			!!r && r.recording && !!live && live.turn === false && live.token === 'tok-1' && h.mic().dataset.state === 'listening' &&
				h.sent.length === 0 && h.recs.handsFree().starts.length === 0,
			show({ recorders: h.recs.list.map(x => Object.keys(x.opts)), live, state: h.mic().dataset.state }));
		h.mic().click();
		await sleep(5);
		r.finish(SAID);
		await sleep(30);
		check('widget — the second tap: the words in the box, the box focused, nothing sent, the mic at rest',
			h.box().value === 'book a table for two' && h.root.activeElement === h.box() && h.sent.length === 0 &&
				h.mic().dataset.state === 'idle' && h.role() === 'send',
			show({ value: h.box().value, sent: h.sent.length, state: h.mic().dataset.state, role: h.role() }));
		h.btn().click();
		await sleep(80);
		const body = h.sent[0] || {};
		check('widget — Send sends it as a typed message: no via_voice, no audio, no speech_out; the box empties',
			h.sent.length === 1 && body.messages.slice(-1)[0].content === 'book a table for two' && !('via_voice' in body) &&
				!('audio_base64' in body) && !('speech_out' in body) && h.box().value === '',
			show(body));
		await sleep(40);
		check('widget — after its written reply no recorder opens again',
			h.recs.mic().starts.length === 1 && h.recs.handsFree().starts.length === 0,
			show({ mic: h.recs.mic().starts.length, handsFree: h.recs.handsFree().starts.length }));
	});

	await run('widget: the cursor', async () => {
		const h = await bootWidget();
		h.type('Hello there', 5);
		await h.dictate({ transcript: 'big', spoke: true, seconds: 1 });
		const mid = h.box().value;
		h.type('Hi', 2);
		await h.dictate({ transcript: 'again', spoke: true, seconds: 1 });
		check('widget — the words go in at the cursor, a space from the words around them',
			mid === 'Hello big there' && h.box().value === 'Hi again', show([mid, h.box().value]));
		h.type('Before the tap', 6);
		h.mic().click();
		await sleep(10);
		const during = [h.waveShown(), h.box().value];
		h.mic().click();
		await sleep(5);
		h.recs.mic().finish({ transcript: 'and said', spoke: true, seconds: 1 });
		await sleep(30);
		check('widget — while it records the wave has the box (no typing); its earlier text is back after, the words where the cursor was',
			during[0] === true && during[1] === 'Before the tap' && !h.waveShown() && h.box().value === 'Before and said the tap',
			show({ during, value: h.box().value }));
	});

	await run('widget: a pause', async () => {
		const h = await bootWidget();
		h.mic().click();
		await sleep(10);
		const r = h.recs.mic();
		check('widget — no pause ends it: the mic\'s recorder is given no silence stop, only the two-minute and nothing-heard ones',
			typeof r.opts.onSilence !== 'function' && typeof r.opts.onAutoStop === 'function' && typeof r.opts.onIdle === 'function' && r.recording,
			show(Object.keys(r.opts)));
	});

	await run('widget: the clip, direct', async () => {
		const h = await bootWidget();
		h.type('Note:', 5);
		await h.dictate(CLIP);
		const c = h.transcribes[0] || {};
		check('widget — a clip: POST direct beside the token\'s stream, credentials omitted, the token as a Bearer, the clip and the token\'s thread',
			h.transcribes.length === 1 && c.road === 'direct' && c.method === 'POST' && c.credentials === 'omit' &&
				c.headers.Authorization === 'Bearer tok-1' && c.headers['Content-Type'] === 'application/json' &&
				show(c.body) === show({ audio_base64: 'QUFBQQ==', audio_mime: 'audio/mp4', audio_seconds: 3.2, thread_id: '' }),
			show(c));
		check('widget — its text goes in the box, nothing sent', h.box().value === 'Note: from the clip' && h.sent.length === 0, h.box().value);
	});

	for (const status of [401, 403]) {
		await run('widget: direct ' + status, async () => {
			const h = await bootWidget({ direct: () => ({ status, body: { detail: { error: 'stream_token_denied', message: 'no' } } }) });
			await h.dictate(CLIP);
			const site = h.transcribes[1] || {};
			check('widget — direct refused ' + status + ': through the site, with the nonce, the clip as it was; the token re-minted',
				h.transcribes.length === 2 && site.road === 'site' && site.method === 'POST' && site.headers['X-WP-Nonce'] === 'n0nce' &&
					site.body.audio_base64 === 'QUFBQQ==' && site.body.audio_mime === 'audio/mp4' && site.body.audio_seconds === 3.2 &&
					h.box().value === 'from the site' && h.mints === 2,
				show({ calls: h.transcribes.map(c => c.road), site, mints: h.mints, value: h.box().value }));
		});
	}
	await run('widget: no token', async () => {
		const h = await bootWidget({ noToken: true });
		await h.dictate(CLIP);
		check('widget — no stream token: no live socket, the clip goes through the site',
			h.recs.mic().starts[0] === null && h.transcribes.length === 1 && h.transcribes[0].road === 'site' && h.box().value === 'from the site',
			show({ live: h.recs.mic().starts[0], calls: h.transcribes.map(c => c.road) }));
	});

	const LINES = {
		nothingHeard: 'Nothing was heard. Try again a little closer to the microphone.',
		transcribeFailed: 'That recording could not be transcribed. Please try again.',
		voiceUnavailable: "Voice isn't available right now. You can type your message below instead.",
		rateLimited: 'Please wait a moment before sending another message',
	};
	for (const [why, answer, line] of [
		['422 nothing_heard', { status: 422, body: { detail: { error: 'nothing_heard', message: 'x' } } }, LINES.nothingHeard],
		['429', { status: 429, body: { detail: 'Too many messages' } }, LINES.rateLimited],
		['502 voice_unavailable', { status: 502, body: { detail: { error: 'voice_unavailable', message: 'x' } } }, LINES.voiceUnavailable],
		['502 transcription_failed', { status: 502, body: { detail: { error: 'transcription_failed', message: 'x' } } }, LINES.transcribeFailed],
		['415 not_audio', { status: 415, body: { detail: { error: 'not_audio', message: 'x' } } }, LINES.transcribeFailed],
	]) {
		await run('widget: refusal ' + why, async () => {
			const h = await bootWidget({ direct: () => answer });
			h.type('Keep this', 9);
			await h.dictate(CLIP);
			check('widget — refusal ' + why + ': its line, and the box left as it was',
				h.bubbles().slice(-1)[0] === line && h.box().value === 'Keep this' && h.sent.length === 0 && h.mic().dataset.state === 'idle',
				show({ last: h.bubbles().slice(-1)[0], value: h.box().value }));
		});
	}
	await run('widget: nothing heard, voice refused live', async () => {
		let h = await bootWidget();
		h.type('Keep this', 9);
		await h.dictate({ spoke: false, seconds: 3, mime: 'audio/webm', blob: {} });
		const quiet = [h.bubbles().slice(-1)[0], h.box().value, h.transcribes.length];
		h = await bootWidget();
		h.type('Keep this', 9);
		await h.dictate({ spoke: true, seconds: 3, unavailable: true, mime: 'audio/webm', blob: {} });
		check('widget — nothing heard, or the live socket saying voice_unavailable: the line, nothing posted, the box kept',
			show(quiet) === show([LINES.nothingHeard, 'Keep this', 0]) && h.bubbles().slice(-1)[0] === LINES.voiceUnavailable &&
				h.box().value === 'Keep this' && h.transcribes.length === 0,
			show({ quiet, last: h.bubbles().slice(-1)[0] }));
	});

	await run('widget: the page hides mid-dictation', async () => {
		const h = await bootWidget();
		h.type('Note:', 5);
		h.mic().click();
		await sleep(10);
		const r = h.recs.mic();
		Object.defineProperty(h.w.document, 'visibilityState', { value: 'hidden', configurable: true });
		h.w.document.dispatchEvent(new h.w.Event('visibilitychange'));
		await sleep(5);
		const stopped = r.stops === 1 && !r.recording;
		if (r.finish) r.finish({ transcript: 'call me back', spoke: true, seconds: 2 });
		await sleep(30);
		check('widget — the page hides mid-dictation: the mic closes at once, and what was said still arrives in the box, unsent',
			stopped && h.box().value === 'Note: call me back' && h.sent.length === 0 && h.recs.handsFree().starts.length === 0,
			show({ stops: r.stops, value: h.box().value, sent: h.sent.length }));
	});

	await run('widget: the round button, conversation off', async () => {
		const h = await bootWidget();
		h.btn().click();
		await sleep(10);
		const hf = h.recs.handsFree();
		check('widget, conversation off — Start voice starts today\'s hands-free voice (its recorder, not the mic\'s); the button is End voice, the mic stays as that voice\'s mic',
			hf.starts.length === 1 && h.recs.mic().starts.length === 0 && h.role() === 'end' && h.micShown() &&
				h.mic().dataset.state === 'listening',
			show({ hf: hf.starts.length, mic: h.recs.mic().starts.length, role: h.role(), state: h.mic().dataset.state }));
		h.mic().click();
		await sleep(5);
		check('widget — during hands-free a tap on the mic is that voice\'s tap (the turn is sent), not dictation',
			hf.stops === 1 && h.recs.mic().starts.length === 0, show({ stops: hf.stops }));
		hf.finish(null);
		await sleep(10);
		h.btn().click();
		await sleep(10);
		h.btn().click();
		await sleep(10);
		check('widget — End voice ends it: the recorder released, back to Start voice',
			hf.releases >= 1 && h.role() === 'start' && h.mic().dataset.state === 'idle', show({ releases: hf.releases, role: h.role() }));
	});

	// ════ While a dictation records (11.6.2): the wave, a stop square, and Send in one tap ════
	const screens = {
		widget: {
			boot: async o => {
				const h = await bootWidget(o);
				h.tapMic = () => h.mic().click();
				h.tapSend = () => h.btn().click();
				h.micName = () => h.mic().getAttribute('aria-label');
				h.sendOn = () => !h.btn().disabled;
				h.sendName = () => h.btn().getAttribute('aria-label');
				h.lastSent = () => { const b = h.sent[0]; return b && { text: b.messages.slice(-1)[0].content, voice: 'via_voice' in b || 'audio_base64' in b || 'speech_out' in b }; };
				h.sentCount = () => h.sent.length;
				h.line = () => h.bubbles().slice(-1)[0] || '';
				return h;
			},
			refusal: why => ({ direct: () => why }),
		},
	};
	for (const [name, sc] of Object.entries(screens)) {
		await run(name + ': while it records', async () => {
			const h = await sc.boot();
			h.type('Note:', 5);
			h.tapMic();
			await sleep(10);
			const r = h.recs.mic();
			const flat = h.bars();
			r.opts.onLevel && r.opts.onLevel(0.9);
			r.opts.onLevel && r.opts.onLevel(0.2);
			const moved = h.bars();
			check(name + ' — while it records: the wave across the box, the mic named "Stop dictating", the round button Send and enabled, the box text kept',
				h.waveShown() && flat.length >= 16 && h.micName() === 'Stop dictating' && h.role() === 'send' && h.sendOn() &&
					h.sendName() === 'Send message' && h.box().value === 'Note:',
				show({ wave: h.waveShown(), bars: flat.length, mic: h.micName(), role: h.role(), on: h.sendOn(), send: h.sendName(), value: h.box().value }));
			check(name + ' — the wave moves with the mic\'s level: the newest bars at the right, louder taller',
				typeof r.opts.onLevel === 'function' && show(moved) !== show(flat) &&
					parseFloat(moved[moved.length - 2]) > parseFloat(moved[moved.length - 1]) && parseFloat(moved[moved.length - 1]) > parseFloat(flat[0]),
				show({ flat: flat.slice(-3), moved: moved.slice(-3) }));
			h.tapMic();
			await sleep(5);
			check(name + ' — the stop tap: the wave comes down at once, the box and its text back while the words are transcribed',
				!h.waveShown() && h.box().value === 'Note:', show({ wave: h.waveShown(), value: h.box().value }));
			r.finish(SAID);
			await sleep(30);
			check(name + ' — the stop tap: the words in the box after its text, nothing sent, the wave gone, the mic "Dictate" again',
				h.box().value === 'Note: book a table for two' && h.sentCount() === 0 && !h.waveShown() && h.micName() === 'Dictate',
				show({ value: h.box().value, sent: h.sentCount(), wave: h.waveShown(), mic: h.micName() }));
		});

		await run(name + ': Send while it records', async () => {
			const h = await sc.boot();
			h.type('Hello there', 5);
			h.tapMic();
			await sleep(10);
			const r = h.recs.mic();
			h.tapSend();
			await sleep(5);
			const stopped = r.stops === 1 && h.sentCount() === 0 && !h.waveShown();
			r.finish(SAID);
			await sleep(80);
			const got = h.lastSent();
			check(name + ' — Send finishes the dictation and sends ONE typed message: the box text and the words, where a stop puts them; no voice flag',
				stopped && h.sentCount() === 1 && got.text === 'Hello book a table for two there' && !got.voice,
				show({ stopped, sent: h.sentCount(), got }));
			await sleep(30);
			check(name + ' — after it the box is empty, the wave gone, and no recorder opens again',
				h.box().value === '' && !h.waveShown() && r.starts.length === 1 && h.recs.handsFree().starts.length === 0,
				show({ value: h.box().value, wave: h.waveShown(), starts: r.starts.length }));
		});

		await run(name + ': Send twice, or stop then Send', async () => {
			for (const first of ['send', 'stop']) {
				const h = await sc.boot();
				h.type('Hello there', 5);
				h.tapMic();
				await sleep(10);
				const r = h.recs.mic();
				lagging(r);
				if (first === 'send') h.tapSend(); else h.tapMic();
				h.tapSend();
				await sleep(5);
				r.finish(SAID);
				await sleep(80);
				const got = h.lastSent();
				check(name + ' — ' + first + ' then Send before the recording has finished: ONE stop, and ONE message with the words',
					r.stops === 1 && !r.lateStops && h.sentCount() === 1 && got.text === 'Hello book a table for two there',
					show({ stops: r.stops, late: r.lateStops, sent: h.sentCount(), got }));
			}
		});

		await run(name + ': stop tapped twice', async () => {
			const h = await sc.boot();
			h.type('Hello there', 5);
			h.tapMic();
			await sleep(10);
			const r = h.recs.mic();
			lagging(r);
			h.tapMic();
			h.tapMic();
			await sleep(5);
			r.finish(SAID);
			await sleep(80);
			check(name + ' — stop tapped twice before the recording has finished: ONE stop, the words in the box, nothing sent',
				r.stops === 1 && !r.lateStops && h.box().value === 'Hello book a table for two there' && h.sentCount() === 0,
				show({ stops: r.stops, late: r.lateStops, value: h.box().value, sent: h.sentCount() }));
		});

		const REFUSED = [
			['nothing heard', null, { spoke: false, seconds: 3, mime: 'audio/webm', blob: {} }, 'Nothing was heard. Try again a little closer to the microphone.'],
			['voice refused live', null, { spoke: true, seconds: 3, unavailable: true, mime: 'audio/webm', blob: {} }, "Voice isn't available right now. You can type your message below instead."],
			['an empty transcript', null, { transcript: '', spoke: true, seconds: 2, mime: 'audio/webm', blob: {} }, ''],
			['a transcription failure', { status: 502, body: { detail: { error: 'transcription_failed', message: 'x' }, error: 'transcription_failed', code: 'staff_ai_service_error' } }, CLIP, 'That recording could not be transcribed. Please try again.'],
			['voice unavailable', { status: 502, body: { detail: { error: 'voice_unavailable', message: 'x' }, error: 'voice_unavailable', code: 'staff_ai_service_error' } }, CLIP, "Voice isn't available right now. You can type your message below instead."],
			['a refused request (422)', { status: 422, body: { detail: { error: 'nothing_heard', message: 'x' } } }, CLIP, 'Nothing was heard. Try again a little closer to the microphone.'],
		];
		for (const [why, answer, heard, line] of REFUSED) {
			await run(name + ': Send, then ' + why, async () => {
				const h = await sc.boot(answer ? sc.refusal(answer) : undefined);
				h.type('Keep this', 9);
				h.tapMic();
				await sleep(10);
				h.tapSend();
				await sleep(5);
				h.recs.mic().finish(heard);
				await sleep(80);
				check(name + ' — Send, then ' + why + ': nothing sent, the box as it was' + (line ? ', and its line' : ''),
					h.sentCount() === 0 && h.box().value === 'Keep this' && !h.waveShown() && (!line || h.line().indexOf(line) !== -1),
					show({ sent: h.sentCount(), value: h.box().value, line: h.line() }));
			});
		}

		await run(name + ': reduced motion', async () => {
			const h = await sc.boot({ reduced: true });
			h.tapMic();
			await sleep(10);
			const r = h.recs.mic();
			const still = h.bars();
			r.opts.onLevel && r.opts.onLevel(0.9);
			r.opts.onLevel && r.opts.onLevel(0.1);
			check(name + ' — reduced motion: the wave shows as a still pattern that does not move with the level',
				h.waveShown() && still.length >= 16 && new Set(still).size > 1 && show(h.bars()) === show(still),
				show({ wave: h.waveShown(), still: still.slice(0, 6), after: h.bars().slice(0, 6) }));
		});
	}

	// The wave's look: the widget's own colours, and still under reduced motion.
	const CC_CSS = fs.readFileSync(path.join(extract.REPO, 'assets/css/widrow-ai-customer-chat.css'), 'utf8');
	const reducedBlocks = css => (css.match(/@media[^{]*prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\n\}/g) || []).join('\n');
	check('look — the widget\'s wave bars are its own primary colour; under reduced motion they have no transition',
		/\.def-cc-dictation-wave span\s*\{[^}]*background:\s*var\(--def-cc-primary\)/.test(CC_CSS) &&
			/\.def-cc-dictation-wave span\s*\{[^}]*transition:\s*none/.test(reducedBlocks(CC_CSS)));

	console.log('harness-dictation: ' + pass + ' passed, ' + fail + ' failed');
	console.log(results.join('\n'));
	process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
