/*
 * Pull a block out of a SHIPPED widget script (the customer-chat widget, the
 * Setup Assistant drawer, the draft cards) by marker, so a harness exercises the
 * real code text rather than a copy that can drift.
 *
 * A widget's JS is one long IIFE over a shared closure — it cannot be
 * `require`d, and there is no build step to hook. Slicing the file by the
 * comment markers the code already carries is what lets a harness run the
 * shipped lines: change the code and the harness runs the change; delete the
 * marker and the extraction fails loudly rather than testing a stale copy.
 *
 * Every extractor asserts the names it expects to find, so a rename that moves
 * a function out of the block is a hard error here and not a silent pass.
 *
 * Each also honours an override env var (ATTACH_GATE, UPLOAD_STAGED,
 * CHAT_VOICE, CHAT_STRINGS, CREATOR, CC_LOADER, CC_MODULE) naming a file to load instead — that is how a "bite check" is run: put the OLD code back in
 * a scratch file, point the env var at it, and watch the checks that are meant
 * to catch the regression actually fail.
 */
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..', '..');
const CC_PATH = path.join(REPO, 'assets/js/widrow-ai-customer-chat.js');
const CC_LOADER_PATH = path.join(REPO, 'assets/js/widrow-ai-customer-chat-loader.js');
const VOICE_PATH = path.join(REPO, 'assets/js/widrow-ai-voice.js');
const ADMIN_PATH = path.join(REPO, 'assets/js/widrow-ai-admin.js');

function slice(label, startMatch, endMatch, needs, envVar, file) {
	if (envVar && process.env[envVar]) {
		return fs.readFileSync(path.resolve(process.env[envVar]), 'utf8');
	}
	const src = fs.readFileSync(file, 'utf8').split(/\r?\n/);
	const start = src.findIndex(startMatch);
	const end = src.findIndex((l, i) => i > start && endMatch(l));
	if (start < 0 || end < 0 || end <= start) {
		throw new Error(label + ': MARKERS NOT FOUND (start=' + start + ' end=' + end + ')');
	}
	const block = src.slice(start, end).join('\n').replace(/\s+$/, '');
	for (const need of needs) {
		if (!block.includes(need)) throw new Error(label + ': BLOCK MISSING ' + need);
	}
	return block;
}

// The SSE stream handler of Customer Chat — the streaming state, the renderer
// and the event switch (V-S7b: `step_superseded` moves a superseded round out
// of the bubble).
function customerChatStream() {
	return slice('customer-chat stream',
		l => l.includes('// Progressive text rendering state.'),
		l => l.includes('var sentAt = Date.now();'),
		['function drainNextWord', 'function handleSSEEvent'],
		'CCSTREAM', CC_PATH);
}

// Customer Chat's voice section, out of the widget's own file.
function chatVoice() {
	return slice('customer chat voice',
		l => l.includes('6b. VOICE'),
		l => l.startsWith('\tfunction sendMessageSync('),
		['function endOnSpokenStop', 'function endConversation', 'function dropUnfilledTranscript'],
		'CHAT_VOICE', CC_PATH);
}

// The widget's shipped English strings — the i18n map a phrase set has to live
// in for a translator to ever see it.
function chatStrings() {
	return slice('customer chat strings',
		l => l.includes('var DEFAULT_STRINGS = {'),
		l => l.includes('var SANITIZE_CONFIG = {'),
		['voiceStopPhrases', 'micStart'],
		'CHAT_STRINGS', CC_PATH);
}

// ── Customer Chat (U-1b) ────────────────────────────────────────────────

// The attach gate: the control's visibility, the thread setter every
// assignment goes through, and the drop/paste path that has no button to hide.
function attachGate() {
	return slice('attach gate',
		l => l.includes('── The attach gate (U-1b)'),
		l => l.includes('── end attach gate'),
		['function setUploadEligible', 'function setThreadId',
			'function refreshAttachControl', 'function stageAttachedFiles'],
		'ATTACH_GATE', CC_PATH);
}

// renderOpeningMessage(): the chat's first message, a site's own or the built-in one (8.6.0).
function chatOpening() {
	return slice('chat opening message',
		l => l.includes('── Opening message (8.6.0)'),
		l => l.includes('── end opening message'),
		['function renderOpeningMessage'],
		'CHAT_OPENING', CC_PATH);
}

// ask(): a page trigger's question sent the way a welcome chip sends one (8.5.0).
function chatAsk() {
	return slice('chat ask',
		l => l.includes('── Ask on the visitor\'s behalf (8.5.0)'),
		l => l.includes('── end ask'),
		['function ask(text)'],
		'CHAT_ASK', CC_PATH);
}

// The staged-upload path, which is what actually names the conversation.
function uploadStaged() {
	return slice('uploadStagedFiles',
		l => l.startsWith('\tfunction uploadStagedFiles() {'),
		l => l.includes('// Server copy renders ONLY for known-safe refusal codes'),
		['function uploadedFileIds', 'uploadSingleFile('],
		'UPLOAD_STAGED', CC_PATH);
}

function customerChatSource() {
	return fs.readFileSync(process.env.CC_MODULE ? path.resolve(process.env.CC_MODULE) : CC_PATH, 'utf8');
}

// The Customer Chat LOADER, whole (8.7.1). It is one self-starting IIFE with no
// markers to slice by, and the focus, trap and scroll-lock code is spread across
// its open/close path — so a harness runs the entire shipped file in the page.
function customerChatLoader() {
	const src = process.env.CC_LOADER
		? fs.readFileSync(path.resolve(process.env.CC_LOADER), 'utf8')
		: fs.readFileSync(CC_LOADER_PATH, 'utf8');
	for (const need of ['function openPanel', 'function closePanel', 'function createGreetingBubble']) {
		if (!src.includes(need)) throw new Error('customer chat loader: MISSING ' + need);
	}
	return src;
}

// ── Setup Assistant: the desktop column collapses to a rail (S4) ────
// The remembered state, the paint, the two-ended disclosure and the breakpoint
// sync - out of the SHIPPED drawer script by the S4 markers, so a harness runs
// the collapse the admin gets. `needs` names every function in the block: a
// rename that moves one out of it is a hard error here rather than a check that
// quietly stops covering anything.
const DRAWER_JS_PATH = path.join(REPO, 'assets/js/setup-assistant-drawer.js');

function setupAssistantCollapse() {
	return slice('setup assistant collapse',
		l => l.includes('S4: the desktop column collapses to a rail'),
		l => l.includes('end S4: the desktop column collapses to a rail'),
		['var LS_COLLAPSED_KEY', 'function readCollapsed', 'function writeCollapsed',
			'function paintCollapsed', 'function setCollapsed', 'function bootCollapsed',
			'function bindCollapse', 'function syncCollapsedToViewport'],
		'SA_COLLAPSE', DRAWER_JS_PATH);
}

// ── Content Drafts: the page is Carol's (8.2.6) ─────────────────────────
// The Creator's name off a content list response, and the title + tab copy it
// repaints. Out of the DRAFT CARDS bundle, which owns both for the page: the
// Clusters bundle calls into the same block through window.DefCreator.
const DRAFT_CARDS_PATH = path.join(REPO, 'assets/js/widrow-ai-draft-cards.js');

function creator() {
	return slice('creator name',
		l => l.includes("── The page is Carol's"),
		l => l.includes("end the page is Carol's"),
		['function withName', 'function setCreatorName', 'window.DefCreator'],
		'CREATOR', DRAFT_CARDS_PATH);
}

// Slice one balanced element by its opening tag, counting nesting so a child of
// the same kind added later cannot truncate the slice.
function element(src, tag, openMatch, label) {
	const lines = src.split(/\r?\n/);
	const start = lines.findIndex(openMatch);
	if (start < 0) throw new Error(label + ': OPENING TAG NOT FOUND');
	const open = new RegExp('<' + tag + '[\\s>]', 'g');
	const close = new RegExp('</' + tag + '>', 'g');
	let depth = 0;
	for (let i = start; i < lines.length; i++) {
		depth += (lines[i].match(open) || []).length;
		depth -= (lines[i].match(close) || []).length;
		if (depth === 0) return lines.slice(start, i + 1).join('\n');
	}
	throw new Error(label + ': UNBALANCED <' + tag + '>');
}

// ── The stylesheet, as rules ────────────────────────────────────────────
// Comments stripped, then each rule's simple class names mapped to the rules
// they take part in. Two names that always appear in the SAME rules are the
// same styling by construction — the card kit's proof (C5, C6).
//
// The limit, stated so it is not mistaken for more than it is: this compares
// MEMBERSHIP, not position within a selector. It proves a kit name and the name
// it replaced take part in the same rules with the same declarations; it would
// not catch a kit name wired into the wrong half of a descendant pair. Every
// such pair in the kit is one line apart from its twin, which is what makes
// that readable by eye.
// One @media block by BRACE DEPTH, so the rules inside a breakpoint can be told
// from the rules outside it. cssRules() below indexes by class and drops the
// at-rule, which cannot answer "at which breakpoint" - and for a stylesheet
// whose desktop and phone halves say opposite things about the same selectors,
// that is the whole question.
function mediaBlock(css, mediaRe) {
	const start = css.search(mediaRe);
	if (start < 0) throw new Error('media query not found: ' + mediaRe);
	let depth = 0;
	for (let j = css.indexOf('{', start); j < css.length; j++) {
		if (css[j] === '{') depth++;
		else if (css[j] === '}' && --depth === 0) return { start: start, end: j, text: css.slice(start, j) };
	}
	throw new Error('unterminated media query: ' + mediaRe);
}

// A rule's declarations by its EXACT selector. Anchored at a rule boundary, so
// `#wpcontent` does not also match the `body.def-sa-collapsed #wpcontent` that
// overrides it - the two are a pair whose values must differ.
const RULE_START = '(?:^|[}\\n])\\s*';
function ruleBody(css, selector) {
	const m = new RegExp(RULE_START + selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
		'\\s*\\{([^}]*)\\}').exec(css);
	return m ? m[1] : null;
}

function cssRules(css) {
	const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
	const byClass = new Map();
	const rules = [];
	const RULE = /([^{}]+)\{([^{}]*)\}/g;
	let m;
	while ((m = RULE.exec(src)) !== null) {
		const selector = m[1].trim();
		if (!selector || selector.startsWith('@')) continue;
		const id = rules.length;
		rules.push({ selector: selector, body: m[2].trim() });
		const CLS = /\.([A-Za-z0-9_-]+)/g;
		let c;
		while ((c = CLS.exec(selector)) !== null) {
			if (!byClass.has(c[1])) byClass.set(c[1], new Set());
			byClass.get(c[1]).add(id);
		}
	}
	return { rules: rules, byClass: byClass };
}

// jsdom has no matchMedia, and Customer Chat asks it whether this is a phone
// (W58). Answers the width, height and pointer features the chat's queries use
// from the window's innerWidth/innerHeight and `w.pointer` ('fine' unless a check
// sets 'coarse'); an "a, b" list matches when either side does.
function stubMatchMedia(w) {
	w.pointer = w.pointer || 'fine';
	const holds = f => {
		const m = /\(\s*([\w-]+)\s*:\s*(\w+?)(px)?\s*\)/.exec(f);
		if (!m) throw new Error('stubMatchMedia: cannot read ' + f);
		if (m[1] === 'max-width') return w.innerWidth <= +m[2];
		if (m[1] === 'max-height') return w.innerHeight <= +m[2];
		if (m[1] === 'pointer') return w.pointer === m[2];
		if (m[1] === 'prefers-reduced-motion') return (w.reducedMotion || 'no-preference') === m[2];
		throw new Error('stubMatchMedia: no feature ' + m[1]);
	};
	w.matchMedia = q => ({ media: q, matches: q.split(',').some(part => part.split(/\band\b/).every(holds)) });
}

module.exports = { REPO, stubMatchMedia, CC_PATH, VOICE_PATH, ADMIN_PATH, creator, DRAFT_CARDS_PATH, slice, element,
	cssRules, mediaBlock, ruleBody, RULE_START,
	setupAssistantCollapse, DRAWER_JS_PATH, customerChatStream,
	attachGate, uploadStaged, chatAsk, chatOpening, customerChatSource, customerChatLoader, chatVoice, chatStrings };
