/*
 * A multi-step reply is shown once (V-S7b / v7.8.4) — behavioural harness.
 * Runs the SHIPPED SSE stream block of Customer Chat (extracted by marker from
 * assets/js/widrow-ai-customer-chat.js) inside jsdom
 * and drives it through real event sequences: a superseded round's text
 * leaves the reply bubble for the working line, a later delta on the same step
 * (the cap-hit summary) stays, a step-0 notice survives every cut, and a server
 * that never sends the frame renders as before. 4 checks.
 */
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const CC = extract.customerChatStream();

const PERSONA = { createController: () => ({ handleEvent() {}, formatThinkingLabel: m => m, reset() {} }) };

// ── Customer Chat ───────────────────────────────────────────────────────
const CC_HTML = `<!doctype html><html><body>
<div id="ccMessages"></div><textarea id="ccInput"></textarea>
</body></html>`;

const CC_HEAD = `
	var els = { messages: document.getElementById('ccMessages'), input: document.getElementById('ccInput') };
	var SSE_TOOL_PACING_MS = 0;
	var eventQueue = [], processing = false, lastToolTime = 0;
	var requestAnimationFrame = window.requestAnimationFrame.bind(window);
	var toolStatusEls = {}, transcribingEl = null, currentEscalationSubject = null;
	var thinkingEl = null, lastUserText = '', text = 'how much do I owe?';
	var streamTerminated = false, dirtyInput = false, conversationOn = false;
	var lastSuggestion = null, speaker = null, persisted = null;
	function el(tag, cls) { var d = document.createElement(tag); if (cls) d.className = cls; return d; }
	function scrollToBottom() {}
	function isAtEnd() { return true; }
	function renderMarkdown(s) { return s; }
	function hideThinking() {}
	function renderToolStatusForStream() {
		var d = el('div', 'cc-tool-status');
		d.innerHTML = '<span class="cc-tool-label">tool</span>';
		els.messages.appendChild(d);
		return d;
	}
	function completeToolStatus() {}
	function deferAsyncTick() {}
	function setState(node, cls, on) { if (node) node.classList.toggle(cls, !!on); }
	function appendMessage() {}
	function announce() {}   // 8.7.3: what is spoken is harness-cc-announce.js's
	function t(k) { return k; }
	function setComposerDisabled() {}
	function endConversation() {}
	function dropUnfilledTranscript() {}
	function autoResizeInput() {}
	function updateSendButton() {}
	function processChatResponseMeta(evt) { persisted = evt.choices[0].message.content; }
`;

const CC_TAIL = `
	return {
		push: function (evts) {
			for (var i = 0; i < evts.length; i++) eventQueue.push(evts[i]);
			processEventQueue();
		},
		idle: function () { return eventQueue.length === 0 && !processing; },
		bubble: function () {
			var b = els.messages.querySelector('.def-cc-message-content');
			return b ? b.textContent : null;
		},
		rows: function () {
			return Array.prototype.map.call(els.messages.querySelectorAll('.cc-tool-status'),
				function (r) { return r.textContent; });
		},
		persisted: function () { return persisted; }
	};`;

function bootCC() {
	const dom = new JSDOM(CC_HTML, { url: 'https://e.test/', pretendToBeVisual: true });
	dom.window.DefPersona = PERSONA;
	const factory = new dom.window.Function('window', 'document', 'spokenTurn',
		CC_HEAD + CC + CC_TAIL);
	const api = factory(dom.window, dom.window.document, false);
	// One event per processEventQueue() call, re-scheduled through rAF: drive it
	// to quiet before asserting.
	api.settle = async function () {
		for (let i = 0; i < 200 && !api.idle(); i++) {
			await new Promise(r => dom.window.setTimeout(r, 5));
		}
	};
	return api;
}

// ── The streams ─────────────────────────────────────────────────────────
const LEAD = 'Checking FreshBooks now.';
const ANSWER = 'Your oldest unpaid invoice is #1042, due 12 August.';
const CAPPED = 'I stopped after ten steps. Here is what I found.';
// The M-E budget / D13 billing notice DEF streams at step 0, ahead of round 1.
const NOTICE = 'You have used 80% of this week\'s tokens.';
const delta = (text, step) => ({ type: 'text_delta', text: text, step: step });
const sup = step => ({ type: 'step_superseded', step: step });
const TOOL = [{ type: 'tool_start', tool: 'freshbooks' }, { type: 'tool_done', tool: 'freshbooks', status: 'success' }];
const done = content => ({ type: 'done', choices: [{ message: { content: content, tool_outputs: [] } }], thread_id: 'th-1' });

let pass = 0, fail = 0;
const results = [];
function check(label, cond, detail) {
	if (cond) { pass++; results.push('  ok   ' + String(pass + fail).padStart(2) + '. ' + label); }
	else { fail++; results.push('  FAIL ' + String(pass + fail).padStart(2) + '. ' + label + (detail ? ' -- ' + detail : '')); }
}

(async () => {
	// 7. Customer Chat, two rounds — and the next round clears the working line.
	{
		const t = bootCC();
		t.push([delta(LEAD, 1), sup(1)].concat(TOOL));
		await t.settle();
		const midBubble = t.bubble(), midRows = t.rows().join('|');
		t.push([delta(ANSWER, 2)]);
		await t.settle();
		const afterRows = t.rows().join('|');
		t.push([done(ANSWER)]);
		await t.settle();
		check('Customer Chat: a superseded round leaves the bubble for the working line, the next round clears that row (no stale second row), and the bubble and the persisted turn end at the final round',
			midBubble === '' && midRows === LEAD + '|tool' && afterRows === 'tool'
			&& t.bubble() === ANSWER && t.persisted() === ANSWER,
			'mid=' + JSON.stringify(midBubble) + ' rows=' + JSON.stringify(midRows)
			+ ' afterRows=' + JSON.stringify(afterRows) + ' end=' + JSON.stringify(t.bubble())
			+ ' persisted=' + JSON.stringify(t.persisted()));
	}
	// 8. Customer Chat, the cut marker.
	{
		const t = bootCC();
		t.push([delta(LEAD, 1), sup(1), delta(CAPPED, 1), done('')]);
		await t.settle();
		check('Customer Chat: a cap-hit summary streaming on the superseded step is kept',
			t.bubble() === CAPPED && t.persisted() === CAPPED,
			'bubble=' + JSON.stringify(t.bubble()));
	}
	// 9. Customer Chat against a server that never sends the frame — the
	//    segment break between the two rounds is the one that already shipped.
	{
		const t = bootCC();
		t.push([delta(LEAD, 1)].concat(TOOL).concat([delta(ANSWER, 2), done(ANSWER)]));
		await t.settle();
		check('Customer Chat: a stream with no step_superseded renders exactly as before (both rounds, segment break between)',
			t.bubble() === LEAD + '\n\n' + ANSWER,
			'bubble=' + JSON.stringify(t.bubble()));
	}
	// 10. Customer Chat: the step-0 notice sits below every cut.
	{
		const t = bootCC();
		t.push([delta(NOTICE, 0), delta(LEAD, 1), sup(1)].concat(TOOL)
			.concat([delta(ANSWER, 2), done(ANSWER)]));
		await t.settle();
		check('Customer Chat: a step-0 budget notice survives the cut — the bubble keeps the notice and the final round',
			t.bubble() === NOTICE + '\n\n' + ANSWER,
			'bubble=' + JSON.stringify(t.bubble()));
	}

	console.log(results.join('\n'));
	console.log('\n=== ' + pass + ' passed, ' + fail + ' failed (of ' + (pass + fail) + ') ===');
	process.exit(fail ? 1 : 0);
})();
