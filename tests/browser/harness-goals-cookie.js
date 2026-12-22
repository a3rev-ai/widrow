/*
 * The chat reference (Goals) cookie and the page report, 24 checks.
 *
 * Runs the SHIPPED Goals cookie block (goalsCookieAllowed, setChatRefCookie and
 * the consent listeners, customer-chat widget) and reportPageReached with its
 * consent check (the loader, which runs on every page) in a jsdom page on https.
 *
 * What it holds: the cookie mirrors the thread id host-only on Path=/ for 30 days
 * under a name page caches do not bypass on, and is cleared; the page report sends
 * the path without its query string or fragment, and only while a cookie of DEF's
 * shape exists. Since 12.1.1 the cookie waits for consent: on a page whose consent
 * tool speaks the WP Consent API it is set only once the visitor allows the
 * `statistics` category, set the moment they allow it, and cleared when they
 * withdraw it; with no tool it is set as before, unless the site's filter
 * requires consent; clearing always works. The loader, on every page, applies
 * the same rule to a cookie left from before: it clears it and sends no report
 * where the rule says no, and waits (neither clears nor reports) while a tool
 * that sets its consent type in the browser has not yet.
 *
 * The fake consent tool below uses the API's own names (wp_has_consent,
 * wp_set_consent, window.wp_consent_type, window.wp_fallback_consent_type,
 * window.waitfor_consent_hook, the wp_consent_<category> cookie, and the
 * wp_listen_for_consent_change and wp_consent_type_defined events), and its
 * wp_has_consent follows the API's own rule: no consent type means no consent
 * manager (always true); opt-out with no answer is true; otherwise only 'allow'.
 */
const path = require('path');
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const COOKIE_FN = extract.slice('Goals cookie',
	l => l.startsWith('\tfunction goalsCookieAllowed() {'),
	l => l.startsWith('\tfunction t(key) {'),
	['document.cookie', "wp_has_consent('statistics')", 'function setChatRefCookie(id)',
		"'wp_listen_for_consent_change'", "'wp_consent_type_defined'"], 'CC_MODULE', extract.CC_PATH);
const PAGE_FN = extract.slice('reportPageReached',
	l => l.startsWith('\tfunction reportPageReached() {'),
	l => l.includes('─── Init'),
	['goals/page', "wp_has_consent('statistics')", "'wp_listen_for_consent_change'", "'wp_consent_type_defined'",
		'goalsCookieRequiresConsent'], 'CC_LOADER',
	path.join(extract.REPO, 'assets/js/widrow-ai-customer-chat-loader.js'));

const REF = 'orch-0123456789abcdef';
const REF2 = 'orch-fedcba9876543210';

// A consent tool as the WP Consent API presents one to the page. `type` is the
// consent type the API passes from the server (consent_api.consent_type).
function installTool(w, opts) {
	opts = opts || {};
	w.wp_fallback_consent_type = 'type' in opts ? opts.type : 'optin';
	w.waitfor_consent_hook = opts.waitfor ? '1' : '';
	const read = name => {
		const m = new RegExp('(?:^|;\\s*)' + name + '=([^;]*)').exec(w.document.cookie);
		return m ? m[1] : '';
	};
	w.wp_has_consent = function (category) {
		const type = typeof w.wp_consent_type !== 'undefined' ? w.wp_consent_type : w.wp_fallback_consent_type;
		const value = read('wp_consent_' + category);
		if (!type) return true;
		if (type.indexOf('optout') !== -1 && value === '') return true;
		return value === 'allow';
	};
	w.wp_set_consent = function (category, value) {
		const previous = read('wp_consent_' + category);
		w.document.cookie = 'wp_consent_' + category + '=' + value + ';path=/';
		if (previous === value) return;
		const detail = {};
		detail[category] = value;
		w.document.dispatchEvent(new w.CustomEvent('wp_listen_for_consent_change', { detail: detail }));
	};
}

function page(opts) {
	opts = opts || {};
	const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: opts.url || 'https://shop.example/thank-you/?email=a%40b.c&name=Ann#done' });
	const w = dom.window;
	if (opts.tool) installTool(w, opts.tool);
	const posts = [];
	w.fetch = (u, o) => { posts.push({ url: u, opts: o }); return Promise.resolve({}); };
	const chat = opts.noChat ? null : new w.Function('window', 'document', 'CHAT_REF_COOKIE', 'config',
		'var threadId = null;\n' + COOKIE_FN +
		'\nreturn { set: setChatRefCookie, thread: function (id) { threadId = id; } };')(
		w, w.document, 'def_chat_ref', opts.config || {});
	const report = new w.Function('window', 'document', 'fetch', 'config', PAGE_FN + '\nreturn reportPageReached;')(
		w, w.document, w.fetch, Object.assign({ wpRestUrl: 'https://shop.example/wp-json/a3-ai/v1/' }, opts.config));
	const ref = () => { const m = /(?:^|;\s*)def_chat_ref=([^;]*)/.exec(w.document.cookie); return m ? m[1] : ''; };
	return { w, posts, setCookie: chat && chat.set, thread: chat && chat.thread, report, ref, jar: dom.cookieJar };
}

let pass = 0, fail = 0;
const results = [];
function check(n, label, cond, detail) {
	if (cond) { pass++; results.push('  ok   ' + String(n).padStart(2) + '. ' + label); }
	else { fail++; results.push('  FAIL ' + String(n).padStart(2) + '. ' + label + (detail ? ' -- ' + detail : '')); }
}

(function () {
	let p = page();
	p.setCookie(REF);
	const c = p.jar.getCookiesSync('https://shop.example/any/page')[0];
	check(1, 'no consent tool: the thread id is mirrored host-only, Path=/, Secure, SameSite=Lax, 30 days, readable by JS',
		c && c.key === 'def_chat_ref' && c.value === REF && c.hostOnly === true && c.path === '/' &&
		c.secure === true && c.sameSite === 'lax' && c.httpOnly === false && c.maxAge === 2592000,
		JSON.stringify(c));
	check(2, 'the name carries no prefix a page cache bypasses on',
		!/^(wordpress_|wp-|woocommerce_|comment_author)/.test(c.key));

	p.report();
	const body = p.posts[0] && JSON.parse(p.posts[0].opts.body);
	check(3, 'a page load with the cookie reports the path only — no query string, no fragment',
		p.posts.length === 1 && p.posts[0].url.endsWith('/goals/page') && body.path === '/thank-you/' &&
		Object.keys(body).length === 1, JSON.stringify(p.posts));
	check(4, 'the report is same-origin with the cookie, and carries no nonce',
		p.posts[0].opts.credentials === 'same-origin' && !('X-WP-Nonce' in p.posts[0].opts.headers));

	p.setCookie(null);
	check(5, 'clearing removes the cookie', p.w.document.cookie === '', p.w.document.cookie);
	p.report();
	check(6, 'no cookie, no report', p.posts.length === 1);

	p = page();
	p.w.document.cookie = 'def_chat_ref=orch-NOT-HEX; Path=/';
	p.report();
	check(7, 'a cookie not of DEF\'s shape sends nothing', p.posts.length === 0);

	// ── Consent (12.1.1) ──
	p = page({ tool: { type: 'optin' } });
	p.setCookie(REF);
	check(8, 'a consent tool, statistics not answered yet: not set', p.ref() === '', p.w.document.cookie);

	p = page({ tool: { type: 'optin' } });
	p.w.document.cookie = 'wp_consent_statistics=deny; path=/';
	p.w.document.cookie = 'def_chat_ref=' + REF + '; Path=/';
	p.setCookie(REF);
	check(9, 'statistics refused: not set, and one left from before is cleared', p.ref() === '', p.w.document.cookie);

	p = page({ tool: { type: 'optin' } });
	p.w.document.cookie = 'wp_consent_statistics=allow; path=/';
	p.setCookie(REF);
	check(10, 'statistics allowed: set', p.ref() === REF, p.w.document.cookie);

	p = page({ tool: { type: 'optin' } });
	p.w.document.cookie = 'wp_consent_marketing=allow; path=/';
	p.setCookie(REF);
	check(11, 'another category allowed is not statistics: not set', p.ref() === '', p.w.document.cookie);

	p = page({ tool: { type: 'optin' } });
	p.thread(REF); p.setCookie(REF);
	p.thread(REF2);
	p.w.wp_set_consent('statistics', 'allow');
	check(12, 'allowed later: set at that moment, with the current conversation id', p.ref() === REF2, p.w.document.cookie);
	p.w.wp_set_consent('statistics', 'deny');
	check(13, 'withdrawn: cleared', p.ref() === '', p.w.document.cookie);

	p = page({ tool: { type: 'optin' } });
	p.w.wp_set_consent('statistics', 'allow');
	check(14, 'allowed with no conversation yet: nothing is set', p.ref() === '', p.w.document.cookie);

	p = page({ config: { goalsCookieRequiresConsent: '1' } });
	p.setCookie(REF);
	check(15, 'the site requires consent and has no consent tool: not set', p.ref() === '', p.w.document.cookie);
	p = page({ config: { goalsCookieRequiresConsent: '1' }, tool: { type: 'optin' } });
	p.w.document.cookie = 'wp_consent_statistics=allow; path=/';
	p.setCookie(REF);
	check(16, 'the site requires consent and has a consent tool: the visitor\'s yes sets it', p.ref() === REF, p.w.document.cookie);

	const cleared = [];
	for (const opts of [{ tool: { type: 'optin' } }, { config: { goalsCookieRequiresConsent: '1' } }, {}]) {
		p = page(opts);
		p.w.document.cookie = 'def_chat_ref=' + REF + '; Path=/';
		p.setCookie(null);
		cleared.push(p.ref());
	}
	check(17, 'clearing always works: with a tool, with the filter, with neither', cleared.join('') === '', JSON.stringify(cleared));

	p = page({ tool: { type: '' } });
	p.setCookie(REF);
	const p2 = page({ tool: { type: 'optout' } });
	p2.setCookie(REF);
	check(18, 'the API with no consent type (no consent manager) sets it as today; opt-out with no answer sets it, as the API rules',
		p.ref() === REF && p2.ref() === REF, p.w.document.cookie + ' | ' + p2.w.document.cookie);

	p = page({ tool: { type: '', waitfor: true } });
	p.w.document.cookie = 'wp_consent_statistics=allow; path=/';
	p.thread(REF);
	p.setCookie(REF);
	const before = p.ref();
	p.w.wp_consent_type = 'optin';
	p.w.document.dispatchEvent(new p.w.CustomEvent('wp_consent_type_defined'));
	check(19, 'a tool that sets its consent type in the browser: nothing until it has, then the visitor\'s answer',
		before === '' && p.ref() === REF, before + ' -> ' + p.ref());

	p = page({ tool: { type: 'optin' }, noChat: true });
	p.w.document.cookie = 'wp_consent_statistics=deny; path=/';
	p.w.document.cookie = 'def_chat_ref=' + REF + '; Path=/';
	p.report();
	const reported = p.posts.length;
	const p3 = page({ tool: { type: 'optin' }, noChat: true });
	p3.w.document.cookie = 'wp_consent_statistics=allow; path=/';
	p3.w.document.cookie = 'def_chat_ref=' + REF + '; Path=/';
	p3.w.wp_set_consent('statistics', 'deny');
	check(20, 'a page where the chat was never opened: statistics refused clears the cookie and sends no report; withdrawn clears it',
		reported === 0 && p.ref() === '' && p3.ref() === '', reported + ' ' + p.w.document.cookie + ' | ' + p3.w.document.cookie);

	// ── The loader holds a cookie left from before to the same rule ──
	const old = o => { const q = page(Object.assign({ noChat: true }, o)); q.w.document.cookie = 'def_chat_ref=' + REF + '; Path=/'; return q; };
	p = old({ config: { goalsCookieRequiresConsent: '1' } });
	p.report();
	check(21, 'the site requires consent, no consent tool, a cookie from before: a page load clears it and sends nothing',
		p.ref() === '' && p.posts.length === 0, p.posts.length + ' ' + p.w.document.cookie);
	p = old({ config: { goalsCookieRequiresConsent: '1' }, tool: { type: '' } });
	p.report();
	check(22, 'the same with the API installed and no consent type set: cleared, nothing sent',
		p.ref() === '' && p.posts.length === 0, p.posts.length + ' ' + p.w.document.cookie);
	p = old({ tool: { type: '', waitfor: true } });
	p.w.document.cookie = 'wp_consent_statistics=deny; path=/';
	p.report();
	const waited = p.ref() === REF && p.posts.length === 0;
	p.w.wp_consent_type = 'optin';
	p.w.document.dispatchEvent(new p.w.CustomEvent('wp_consent_type_defined'));
	check(23, 'a tool that sets its type in the browser: nothing sent and nothing cleared before it has; then statistics refused: cleared, nothing sent',
		waited && p.ref() === '' && p.posts.length === 0, waited + ' ' + p.posts.length + ' ' + p.w.document.cookie);
	p = old({ tool: { type: '', waitfor: true } });
	p.w.document.cookie = 'wp_consent_statistics=allow; path=/';
	p.report();
	const none = p.posts.length;
	p.w.wp_consent_type = 'optin';
	p.w.document.dispatchEvent(new p.w.CustomEvent('wp_consent_type_defined'));
	check(24, 'the same with statistics allowed: kept, and the page is reported once the type is set',
		none === 0 && p.ref() === REF && p.posts.length === 1, none + ' ' + p.posts.length + ' ' + p.w.document.cookie);

	console.log('W75 G2 chat reference cookie + page report harness');
	console.log(results.join('\n'));
	console.log(pass + ' passed, ' + fail + ' failed');
	process.exit(fail ? 1 : 0);
})();
