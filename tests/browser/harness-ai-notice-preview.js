/*
 * Settings → Chat → AI Disclosure Notice: the preview shows what a visitor sees (12.1.1), 5 checks.
 *
 * Runs the SHIPPED refreshAiNoticePreview (sliced from assets/js/widrow-ai-admin.js)
 * over the preview markup as the shipped template draws it, and reads the
 * template for where the first sentence comes from.
 *
 * What it holds: the page draws the chat's fixed first sentence, named by the
 * service's name when the identity cache already holds one (else the site's
 * branding name), before the site's own text and link; a rebuild after a
 * save keeps that sentence first and as text, then the site's text and link (or
 * the placeholders when the fields are empty), and there is no "disabled" state.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const extract = require('./extract');

const FN = extract.slice('AI notice preview',
	l => l.startsWith('\tfunction refreshAiNoticePreview() {'),
	l => l.startsWith('\tfunction collectTabData('),
	['widrow-ai-ai-notice-line', 'function safeAdminLinkHref'], 'ADMIN_PREVIEW', extract.ADMIN_PATH);
const TEMPLATE = fs.readFileSync(path.join(extract.REPO, 'templates/admin-settings.php'), 'utf8');

const LINE = '<b>Shop</b> & Co is AI and can make mistakes.';

function page(fields) {
	const dom = new JSDOM('<!doctype html><html><body>' +
		'<textarea id="widrow_ai_chat_compliance_text" placeholder="By using this assistant, you agree to our"></textarea>' +
		'<input id="widrow_ai_chat_privacy_link_label" placeholder="Terms &amp; Conditions">' +
		'<input id="widrow_ai_chat_privacy_url">' +
		'<div id="widrow-ai-ai-notice-preview"><p><strong>Preview:</strong> <span class="widrow-ai-ai-notice-line"></span> old</p></div>' +
		'</body></html>');
	const d = dom.window.document;
	d.querySelector('.widrow-ai-ai-notice-line').textContent = LINE;
	d.getElementById('widrow_ai_chat_compliance_text').value = fields.text || '';
	d.getElementById('widrow_ai_chat_privacy_link_label').value = fields.label || '';
	d.getElementById('widrow_ai_chat_privacy_url').value = fields.url || '';
	new dom.window.Function('document', FN + '\nrefreshAiNoticePreview();')(d);
	return d.querySelector('#widrow-ai-ai-notice-preview p');
}

let pass = 0, fail = 0;
const results = [];
function check(n, label, cond, detail) {
	if (cond) { pass++; results.push('  ok   ' + String(n).padStart(2) + '. ' + label); }
	else { fail++; results.push('  FAIL ' + String(n).padStart(2) + '. ' + label + (detail ? ' -- ' + detail : '')); }
}

(function () {
	const preview = TEMPLATE.slice(TEMPLATE.indexOf('id="widrow-ai-ai-notice-preview"'));
	const lineAt = preview.indexOf('widrow-ai-ai-notice-line');
	check(1, 'the page draws the first sentence, named by the cached service name or else the branding name, escaped, before the site\'s text',
		lineAt > 0 && lineAt < preview.indexOf("$chat_settings['compliance_text']") &&
		/<span class="widrow-ai-ai-notice-line"><\?php echo esc_html\( Widrow_AI_Admin::ai_notice_line\( Widrow_AI_Tools::get_cached_customer_assistant_name\(\) \?: \(string\) \$branding\['display_name'\] \) \); \?><\/span>/.test(preview),
		preview.slice(0, 400));

	let p = page({ text: 'By chatting you accept our', label: 'Terms', url: 'https://example.com/terms' });
	const line = p.querySelector('.widrow-ai-ai-notice-line');
	const a = p.querySelector('a');
	check(2, 'after a save: Preview:, the sentence, the site\'s text, then its link',
		p.textContent === 'Preview: ' + LINE + ' By chatting you accept our Terms' && !!line &&
		p.children[1] === line && !!a && a.getAttribute('href') === 'https://example.com/terms', p.innerHTML);
	check(3, 'the sentence stays text', !!line && !line.querySelector('b') && line.textContent === LINE, line && line.outerHTML);

	p = page({});
	check(4, 'empty fields: the sentence, then the placeholders, as the chat draws them',
		p.textContent === 'Preview: ' + LINE + ' By using this assistant, you agree to our Terms & Conditions', p.innerHTML);
	check(5, 'there is no "disabled" state', !/disabled/i.test(p.textContent) && !p.querySelector('em'), p.innerHTML);

	console.log('AI notice settings preview harness');
	console.log(results.join('\n'));
	console.log(pass + ' passed, ' + fail + ' failed');
	process.exit(fail ? 1 : 0);
})();
