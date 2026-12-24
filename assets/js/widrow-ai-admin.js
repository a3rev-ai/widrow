/**
 * Digital Employee Framework - Core - Admin Scripts
 * Phase 7 D-I/D-II: Tab switching, AJAX save, connection status test, keyboard navigation,
 * media uploader, escalation test, chat mode toggle.
 */
(function () {
	'use strict';

	var STORAGE_KEY = 'widrow_ai_active_tab';
	var TOAST_DURATION = 4000;
	var tabs, panels;

	document.addEventListener('DOMContentLoaded', init);

	function init() {
		tabs = document.querySelectorAll('.widrow-ai-tab');
		panels = document.querySelectorAll('.widrow-ai-panel');

		if (!tabs.length) {
			return;
		}

		initTabs();
		initSaveButtons();
		initConnectionTest();
		document.addEventListener('visibilitychange', askReadStatus);
		initManualConnection();
		initCopyButtons();
		initToggleSwitches();
		autoTestConnection();
		// D-II features.
		initMediaUploader();
		initTestEmail();
		initChatMode();
		initButtonAppearance();
		initOAuth();

		// Bridge for Setup Assistant drawer.
		window.DEFAdmin = {
			switchTab: switchTab,
			showToast: showToast
		};
	}

	// ─── Tab Switching ────────────────────────────────────────────

	function initTabs() {
		// Determine initial tab.
		var initialTab = getInitialTab();

		tabs.forEach(function (tab) {
			tab.addEventListener('click', function () {
				switchTab(tab.id.replace('tab-', ''));
			});

			tab.addEventListener('keydown', function (e) {
				handleTabKeydown(e, tab);
			});
		});

		switchTab(initialTab);
	}

	function getInitialTab() {
		// 1. URL hash.
		if (window.location.hash) {
			var hash = window.location.hash.substring(1);
			if (document.getElementById('panel-' + hash)) {
				return hash;
			}
		}
		// 2. localStorage.
		try {
			var stored = localStorage.getItem(STORAGE_KEY);
			if (stored && document.getElementById('panel-' + stored)) {
				return stored;
			}
		} catch (e) {
			// localStorage not available.
		}
		// 3. The tab the page marks as open.
		return document.querySelector('.widrow-ai-tab[aria-selected="true"]').id.replace('tab-', '');
	}

	function switchTab(tabId) {
		tabs.forEach(function (tab) {
			var isActive = tab.id === 'tab-' + tabId;
			tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
			tab.setAttribute('tabindex', isActive ? '0' : '-1');
		});

		panels.forEach(function (panel) {
			var isActive = panel.id === 'panel-' + tabId;
			if (isActive) {
				panel.removeAttribute('hidden');
			} else {
				panel.setAttribute('hidden', '');
			}
		});

		// Update URL hash without scrolling.
		if (history.replaceState) {
			history.replaceState(null, null, '#' + tabId);
		}

		// Update localStorage.
		try {
			localStorage.setItem(STORAGE_KEY, tabId);
		} catch (e) {
			// Ignore.
		}

		askReadStatus();
	}

	function handleTabKeydown(e, currentTab) {
		var tabsArray = Array.prototype.slice.call(tabs);
		var index = tabsArray.indexOf(currentTab);
		var newIndex;

		switch (e.key) {
			case 'ArrowRight':
			case 'ArrowDown':
				e.preventDefault();
				newIndex = (index + 1) % tabsArray.length;
				tabsArray[newIndex].focus();
				switchTab(tabsArray[newIndex].id.replace('tab-', ''));
				break;
			case 'ArrowLeft':
			case 'ArrowUp':
				e.preventDefault();
				newIndex = (index - 1 + tabsArray.length) % tabsArray.length;
				tabsArray[newIndex].focus();
				switchTab(tabsArray[newIndex].id.replace('tab-', ''));
				break;
			case 'Home':
				e.preventDefault();
				tabsArray[0].focus();
				switchTab(tabsArray[0].id.replace('tab-', ''));
				break;
			case 'End':
				e.preventDefault();
				tabsArray[tabsArray.length - 1].focus();
				switchTab(tabsArray[tabsArray.length - 1].id.replace('tab-', ''));
				break;
		}
	}

	// ─── AJAX Save ────────────────────────────────────────────────

	function initSaveButtons() {
		document.querySelectorAll('.widrow-ai-save-btn').forEach(function (btn) {
			btn.addEventListener('click', function () {
				saveTab(btn.dataset.tab, btn);
			});
		});
	}

	function saveTab(tabId, btn) {
		var panel = document.getElementById('panel-' + tabId);
		if (!panel || !widrowAiAdmin) {
			return;
		}

		var spinner = btn.parentElement.querySelector('.spinner');
		btn.disabled = true;
		if (spinner) {
			spinner.classList.add('is-active');
		}

		var formData = new FormData();
		formData.append('action', 'widrow_ai_save_settings');
		formData.append('nonce', widrowAiAdmin.saveNonce);
		formData.append('tab', tabId);

		// Collect settings from this tab.
		collectTabData(tabId, panel, formData);

		fetch(widrowAiAdmin.ajaxUrl, {
			method: 'POST',
			body: formData,
			credentials: 'same-origin',
		})
			.then(function (res) {
				return res.json();
			})
			.then(function (data) {
				if (data.success) {
					showToast(data.data.message || 'Settings saved.', 'success');
					// Rebuild the AI Disclosure Notice preview from current
					// form values so the admin sees the saved state without
					// reloading. Only relevant for the chat-settings tab —
					// the helper is a no-op on other tabs.
					if (tabId === 'chat-settings') {
						refreshAiNoticePreview();
					}
				} else {
					showToast(
						(data.data && data.data.message) || 'Save failed.',
						'error'
					);
				}
			})
			.catch(function () {
				showToast('Network error. Please try again.', 'error');
			})
			.finally(function () {
				btn.disabled = false;
				if (spinner) {
					spinner.classList.remove('is-active');
				}
			});
	}

	// Rebuilds the AI Disclosure Notice preview block from the current
	// form values. Mirrors the chat widget's footer-render logic:
	//   - the fixed first sentence, then
	//   - non-empty disclosure text ⇒ render text + label
	//     (label as link if URL set, plain text otherwise)
	//   - empty text + empty label ⇒ fall back to placeholder
	//     defaults so the preview always shows what the chat will render
	// The preview is rebuilt via DOM APIs (createElement / textContent)
	// — never innerHTML on user-supplied strings — so admin-entered text
	// can't break out into HTML. URL is run through the same scheme
	// allowlist used by the widget runtime (http/https/same-origin path,
	// not protocol-relative, ≤2048 chars) before being assigned to .href.
	function refreshAiNoticePreview() {
		var preview = document.getElementById('widrow-ai-ai-notice-preview');
		if (!preview) return;
		var p = preview.querySelector('p');
		if (!p) return;

		var textInput = document.getElementById('widrow_ai_chat_compliance_text');
		var labelInput = document.getElementById('widrow_ai_chat_privacy_link_label');
		var urlInput = document.getElementById('widrow_ai_chat_privacy_url');
		// The chat's fixed first sentence, drawn by the page; nothing on this tab changes it.
		var aiLine = p.querySelector('.widrow-ai-ai-notice-line');

		// Clear preview, keep the leading "Preview:" strong tag.
		while (p.firstChild) {
			p.removeChild(p.firstChild);
		}
		var heading = document.createElement('strong');
		heading.textContent = 'Preview:';
		p.appendChild(heading);
		p.appendChild(document.createTextNode(' '));
		if (aiLine) {
			p.appendChild(aiLine);
			p.appendChild(document.createTextNode(' '));
		}

		// Compose text + label, falling back to placeholders so preview
		// matches what an empty-config chat would render at runtime.
		var text = (textInput && textInput.value.trim())
			|| (textInput && textInput.placeholder)
			|| '';
		var label = (labelInput && labelInput.value.trim())
			|| (labelInput && labelInput.placeholder)
			|| '';
		var url = urlInput ? safeAdminLinkHref(urlInput.value) : '';

		p.appendChild(document.createTextNode(text));
		if (label) {
			p.appendChild(document.createTextNode(' '));
			if (url) {
				var a = document.createElement('a');
				a.href = url;
				a.target = '_blank';
				a.rel = 'noopener noreferrer';
				a.textContent = label;
				p.appendChild(a);
			} else {
				p.appendChild(document.createTextNode(label));
			}
		}
	}

	// Same scheme allowlist the chat widget enforces at runtime — kept
	// here as a small duplicate so the preview can't ever attach a
	// hostile href even if a future admin entry slips past server-side
	// validation. Returns '' to signal "render as plain text".
	function safeAdminLinkHref(url) {
		if (typeof url !== 'string') return '';
		var trimmed = url.trim();
		if (!trimmed || trimmed.length > 2048) return '';
		if (trimmed.charAt(0) === '/' && trimmed.charAt(1) !== '/') return trimmed;
		if (/^https?:\/\//i.test(trimmed)) return trimmed;
		return '';
	}

	function collectTabData(tabId, panel, formData) {
		// Generic data-setting handler for all tabs.
		// Handles text, url, password, hidden, number, checkbox, radio, textarea.
		panel
			.querySelectorAll('[data-setting]')
			.forEach(function (input) {
				var key = input.dataset.setting;
				if (input.type === 'radio') {
					if (input.checked) {
						formData.append('settings[' + key + ']', input.value);
					}
				} else if (input.type === 'checkbox') {
					formData.append(
						'settings[' + key + ']',
						input.checked ? '1' : '0'
					);
				} else {
					formData.append('settings[' + key + ']', input.value);
				}
			});
	}

	// ─── Connection Test ──────────────────────────────────────────

	function initConnectionTest() {
		var btn = document.getElementById('widrow-ai-test-connection');
		if (btn) {
			btn.addEventListener('click', testConnection);
		}
	}

	function testConnection() {
		var btn = document.getElementById('widrow-ai-test-connection');
		var resultEl = document.getElementById('widrow-ai-connection-result');
		if (!btn || !resultEl || !widrowAiAdmin) {
			return;
		}

		btn.disabled = true;
		btn.textContent = 'Testing...';
		resultEl.className = 'widrow-ai-connection-result';
		resultEl.innerHTML = '';

		var formData = new FormData();
		formData.append('action', 'widrow_ai_test_connection');
		formData.append('nonce', widrowAiAdmin.testNonce);

		fetch(widrowAiAdmin.ajaxUrl, {
			method: 'POST',
			body: formData,
			credentials: 'same-origin',
		})
			.then(function (res) {
				return res.json();
			})
			.then(function (data) {
				var result = data.data || {};
				showConnectionResult(resultEl, result);
			})
			.catch(function () {
				showConnectionResult(resultEl, {
					status: 'error',
					message: 'Network error',
				});
			})
			.finally(function () {
				btn.disabled = false;
				btn.textContent = 'Test Connection';
			});
	}

	function showConnectionResult(el, result) {
		var isOk = result.status === 'ok';
		el.className = 'widrow-ai-connection-result ' + (isOk ? 'ok' : 'error');

		var icon = isOk ? 'dashicons-yes-alt' : 'dashicons-dismiss';
		var text = result.message || (isOk ? 'Connected' : 'Failed');
		var extra = '';

		if (result.response_time) {
			extra += ' (' + result.response_time + 'ms)';
		}
		if (result.timestamp) {
			var date = new Date(result.timestamp);
			if (!isNaN(date.getTime())) {
				extra +=
					' &middot; ' +
					date.toLocaleTimeString([], {
						hour: '2-digit',
						minute: '2-digit',
					});
			}
		}

		el.innerHTML =
			'<span class="dashicons ' +
			icon +
			'"></span> ' +
			escapeHtml(text) +
			extra;
	}

	function autoTestConnection() {
		if (!widrowAiAdmin) {
			return;
		}

		var resultEl = document.getElementById('widrow-ai-connection-result');
		if (!resultEl) {
			return;
		}

		// If cached result exists, show it.
		if (widrowAiAdmin.cachedConnection) {
			showConnectionResult(resultEl, widrowAiAdmin.cachedConnection);
		}
	}

	// ─── Is the website read yet? ─────────────────────────────────

	var READ_STATUS_EVERY = 5000;
	var JUST_CONNECTED_FOR = 3 * 60 * 1000;
	var STALLED_AFTER = 10 * 60 * 1000;
	var pageOpenedAt = Date.now();
	var readStatusTimer = null;
	var readStatusAsking = false;
	var readStatusSettled = false;
	var readStatusCount = null;
	var readStatusMovedAt = 0;

	// Paints the line under "Connected", and asks again while the website is being
	// read. Asks only while the Connection tab is on screen: switchTab() and
	// visibilitychange call this when it is shown again.
	function askReadStatus() {
		var el = document.getElementById('widrow-ai-read-status');
		clearTimeout(readStatusTimer);
		if (
			!el ||
			readStatusSettled ||
			readStatusAsking ||
			document.hidden ||
			document.getElementById('panel-connection').hasAttribute('hidden')
		) {
			return;
		}
		readStatusAsking = true;

		var formData = new FormData();
		formData.append('action', 'widrow_ai_read_status');
		formData.append('nonce', widrowAiAdmin.testNonce);
		if (
			/[?&]def_oauth=success(&|$)/.test(window.location.search) &&
			Date.now() - pageOpenedAt < JUST_CONNECTED_FOR
		) {
			formData.append('arrived', '1');
		}

		fetch(widrowAiAdmin.ajaxUrl, {
			method: 'POST',
			body: formData,
			credentials: 'same-origin',
		})
			.then(function (res) {
				return res.json();
			})
			.catch(function () {
				return { success: false };
			})
			.then(function (data) {
				var line = data.success ? data.data : { before: '' };
				readStatusAsking = false;
				if (line.stalled && line.done !== readStatusCount) {
					readStatusCount = line.done;
					readStatusMovedAt = Date.now();
				}
				if (line.stalled && Date.now() - readStatusMovedAt < STALLED_AFTER) {
					readStatusTimer = setTimeout(askReadStatus, READ_STATUS_EVERY);
				} else {
					readStatusSettled = true;
					line = line.stalled || line;
				}
				paintReadStatus(el, line);
			});
	}

	// As text, never markup: the line can carry names this site did not choose.
	function paintReadStatus(el, line) {
		el.textContent = line.before;
		if (line.link) {
			var a = document.createElement('a');
			a.href = line.url;
			a.target = '_blank';
			a.rel = 'noopener';
			a.textContent = line.link;
			el.append(a, line.after);
		}
	}

	// ─── Manual Connection ────────────────────────────────────────

	function initManualConnection() {
		var btn = document.getElementById('widrow-ai-save-manual-connection');
		if (!btn) {
			return;
		}
		btn.addEventListener('click', saveManualConnection);
	}

	function saveManualConnection() {
		var btn = document.getElementById('widrow-ai-save-manual-connection');
		var resultEl = document.getElementById('widrow-ai-manual-conn-result');
		var apiKey = document.getElementById('widrow_ai_manual_api_key');
		var spinner = btn ? btn.parentNode.querySelector('.spinner') : null;

		if (!btn || !apiKey) {
			return;
		}

		if (!apiKey.value.trim()) {
			if (resultEl) {
				resultEl.className = 'widrow-ai-connection-result error';
				resultEl.innerHTML = '<span class="dashicons dashicons-warning"></span> API Key is required.';
			}
			return;
		}

		btn.disabled = true;
		if (spinner) {
			spinner.classList.add('is-active');
		}
		if (resultEl) {
			resultEl.className = 'widrow-ai-connection-result';
			resultEl.innerHTML = '';
		}

		var formData = new FormData();
		formData.append('action', 'widrow_ai_save_manual_connection');
		formData.append('nonce', widrowAiAdmin.connNonce);
		formData.append('api_key', apiKey.value.trim());

		fetch(widrowAiAdmin.ajaxUrl, {
			method: 'POST',
			credentials: 'same-origin',
			body: formData,
		})
			.then(function (r) {
				return r.json();
			})
			.then(function (data) {
				btn.disabled = false;
				if (spinner) {
					spinner.classList.remove('is-active');
				}
				if (data.success) {
					if (resultEl) {
						resultEl.className = 'widrow-ai-connection-result ok';
						resultEl.innerHTML = '<span class="dashicons dashicons-yes-alt"></span> ' + data.data.message;
					}
					// Reload page after short delay to show connected state.
					setTimeout(function () {
						window.location.hash = '#connection';
						window.location.reload();
					}, 1500);
				} else {
					if (resultEl) {
						resultEl.className = 'widrow-ai-connection-result error';
						resultEl.innerHTML = '<span class="dashicons dashicons-dismiss"></span> ' + (data.data && data.data.message ? data.data.message : 'Save failed.');
					}
				}
			})
			.catch(function () {
				btn.disabled = false;
				if (spinner) {
					spinner.classList.remove('is-active');
				}
				if (resultEl) {
					resultEl.className = 'widrow-ai-connection-result error';
					resultEl.innerHTML = '<span class="dashicons dashicons-dismiss"></span> Request failed.';
				}
			});
	}

	// ─── Copy Buttons ─────────────────────────────────────────────

	function initCopyButtons() {
		document
			.querySelectorAll('.widrow-ai-copy-btn')
			.forEach(function (btn) {
				btn.addEventListener('click', function () {
					var text = btn.dataset.copy;
					if (!text) {
						return;
					}

					navigator.clipboard.writeText(text).then(function () {
						var original = btn.textContent;
						btn.textContent = 'Copied!';
						setTimeout(function () {
							btn.textContent = original;
						}, 2000);
					});
				});
			});
	}

	// ─── Toggle Switches ──────────────────────────────────────────

	function initToggleSwitches() {
		document
			.querySelectorAll(
				'.widrow-ai-toggle-switch input[type="checkbox"]:not(:disabled)'
			)
			.forEach(function (toggle) {
				// Make slider clickable.
				var slider = toggle.nextElementSibling;
				if (slider && slider.classList.contains('widrow-ai-slider')) {
					slider.addEventListener('click', function (e) {
						e.preventDefault();
						e.stopPropagation();
						toggle.click();
					});
				}

				// Update row visual state on change.
				toggle.addEventListener('change', function () {
					var row = toggle.closest('tr');
					if (row) {
						row.classList.toggle('widrow-ai-enabled', toggle.checked);
						row.classList.toggle(
							'widrow-ai-disabled',
							!toggle.checked
						);
					}
				});
			});
	}

	// ─── D-II: Media Uploader ─────────────────────────────────────

	function initMediaUploader() {
		if (typeof wp === 'undefined' || typeof wp.media === 'undefined') {
			return;
		}

		var selectBtn = document.getElementById('widrow-ai-select-logo');
		var removeBtn = document.getElementById('widrow-ai-remove-logo');
		var preview = document.getElementById('widrow-ai-logo-preview');
		var logoInput = document.getElementById('widrow_ai_logo_id');

		if (!selectBtn || !logoInput) {
			return;
		}

		var frame;

		selectBtn.addEventListener('click', function (e) {
			e.preventDefault();

			if (frame) {
				frame.open();
				return;
			}

			frame = wp.media({
				title: 'Select Logo',
				button: { text: 'Use as Logo' },
				multiple: false,
				library: { type: 'image' },
			});

			frame.on('select', function () {
				var attachment = frame
					.state()
					.get('selection')
					.first()
					.toJSON();
				logoInput.value = attachment.id;

				if (preview) {
					var size =
						attachment.sizes && attachment.sizes.medium
							? attachment.sizes.medium
							: attachment;
					preview.innerHTML =
						'<img src="' +
						escapeHtml(size.url) +
						'" style="max-height: 120px; width: auto;" />';
				}

				if (removeBtn) {
					removeBtn.style.display = 'inline-block';
				}
			});

			frame.open();
		});

		if (removeBtn) {
			removeBtn.addEventListener('click', function (e) {
				e.preventDefault();
				logoInput.value = '0';
				if (preview) {
					preview.innerHTML =
						'<span class="widrow-ai-no-logo">No logo selected</span>';
				}
				removeBtn.style.display = 'none';
			});
		}

		// Welcome banner uploaders (desktop + mobile, same pattern as logo).
		// Factored as a helper since we have two variants — desktop (wide)
		// and mobile (tall). Same media library, same wp.media flow, just
		// different DOM IDs and preview dimensions.
		function bindBannerUploader(selectId, removeId, previewId, inputId, title, previewMaxW, previewMaxH) {
			var sel = document.getElementById(selectId);
			var rem = document.getElementById(removeId);
			var prev = document.getElementById(previewId);
			var inp = document.getElementById(inputId);
			if (!sel || !inp) return;
			var frame;
			sel.addEventListener('click', function (e) {
				e.preventDefault();
				if (frame) { frame.open(); return; }
				frame = wp.media({
					title: title,
					button: { text: 'Use as Banner' },
					multiple: false,
					library: { type: 'image' },
				});
				frame.on('select', function () {
					var attachment = frame.state().get('selection').first().toJSON();
					inp.value = attachment.id;
					if (prev) {
						var size =
							attachment.sizes && attachment.sizes.large
								? attachment.sizes.large
								: (attachment.sizes && attachment.sizes.medium ? attachment.sizes.medium : attachment);
						prev.innerHTML =
							'<img src="' + escapeHtml(size.url) + '" alt="" style="max-width: ' + previewMaxW + 'px; max-height: ' + previewMaxH + 'px; object-fit: cover; border-radius: 8px; display: block;" />';
						prev.style.display = '';
					}
					if (rem) { rem.style.display = 'inline-block'; }
				});
				frame.open();
			});
			if (rem) {
				rem.addEventListener('click', function (e) {
					e.preventDefault();
					inp.value = '0';
					if (prev) {
						prev.style.display = 'none';
						prev.innerHTML = '<img src="" alt="" style="max-width: ' + previewMaxW + 'px; max-height: ' + previewMaxH + 'px; object-fit: cover; border-radius: 8px; display: block;" />';
					}
					rem.style.display = 'none';
				});
			}
		}

		bindBannerUploader(
			'widrow-ai-select-hero-image',
			'widrow-ai-remove-hero-image',
			'widrow-ai-hero-image-preview',
			'widrow_ai_chat_hero_image_id',
			'Select Desktop Banner',
			480, 120
		);
		bindBannerUploader(
			'widrow-ai-select-hero-image-mobile',
			'widrow-ai-remove-hero-image-mobile',
			'widrow-ai-hero-image-mobile-preview',
			'widrow_ai_chat_hero_image_mobile_id',
			'Select Mobile Banner',
			320, 140
		);
	}

	// ─── D-II: Test Escalation Email ──────────────────────────────

	function initTestEmail() {
		document
			.querySelectorAll('.widrow-ai-test-email-btn')
			.forEach(function (btn) {
				btn.addEventListener('click', function () {
					if (!widrowAiAdmin) {
						return;
					}

					var channel = btn.dataset.channel;
					var originalText = btn.textContent;

					btn.disabled = true;
					btn.textContent = 'Sending...';

					var formData = new FormData();
					formData.append(
						'action',
						'widrow_ai_test_escalation_email'
					);
					formData.append('nonce', widrowAiAdmin.testEmailNonce);
					formData.append('channel', channel);

					fetch(widrowAiAdmin.ajaxUrl, {
						method: 'POST',
						body: formData,
						credentials: 'same-origin',
					})
						.then(function (res) {
							return res.json();
						})
						.then(function (data) {
							if (data.success) {
								showToast(
									data.data.message || 'Test email sent.',
									'success'
								);
							} else {
								showToast(
									(data.data && data.data.message) ||
										'Failed to send.',
									'error'
								);
							}
						})
						.catch(function () {
							showToast('Network error.', 'error');
						})
						.finally(function () {
							btn.disabled = false;
							btn.textContent = originalText;
						});
				});
			});
	}

	// ─── D-II: Chat Mode Toggle ───────────────────────────────────

	function initChatMode() {
		var radios = document.querySelectorAll(
			'input[data-setting="widrow_ai_chat_display_mode"]'
		);
		var drawerOptions = document.getElementById('widrow-ai-drawer-options');
		var spotlightOptions = document.getElementById('widrow-ai-spotlight-options');

		if (!radios.length) {
			return;
		}

		radios.forEach(function (radio) {
			radio.addEventListener('change', function () {
				if (drawerOptions) {
					drawerOptions.style.display =
						radio.value === 'drawer' ? 'block' : 'none';
				}
				if (spotlightOptions) {
					spotlightOptions.style.display =
						radio.value === 'spotlight' ? 'block' : 'none';
				}
			});
		});
	}

	// ─── Button Appearance ────────────────────────────────────────

	function initButtonAppearance() {
		initIconUploader();
		initLoadingMarkUploader();
		initFloatingToggle();
		initColorPreview();
	}

	function initIconUploader() {
		var iconRadios = document.querySelectorAll(
			'input[data-setting="widrow_ai_chat_button_icon"]'
		);
		var uploadWrap = document.getElementById('widrow-ai-custom-icon-upload');

		if (!iconRadios.length || !uploadWrap) {
			return;
		}

		// Show/hide custom icon upload when radio changes.
		iconRadios.forEach(function (radio) {
			radio.addEventListener('change', function () {
				uploadWrap.style.display =
					radio.value === 'custom' ? '' : 'none';
			});
		});

		// Media uploader requires wp.media (loaded by wp_enqueue_media).
		if (typeof wp === 'undefined' || typeof wp.media === 'undefined') {
			return;
		}

		var selectBtn = document.getElementById('widrow-ai-select-icon');
		var removeBtn = document.getElementById('widrow-ai-remove-icon');
		var preview = document.getElementById('widrow-ai-icon-preview');
		var iconInput = document.getElementById('widrow_ai_chat_button_icon_id');

		if (!selectBtn || !iconInput) {
			return;
		}

		var frame;

		selectBtn.addEventListener('click', function (e) {
			e.preventDefault();

			if (frame) {
				frame.open();
				return;
			}

			frame = wp.media({
				title: 'Select Button Icon',
				button: { text: 'Use as Icon' },
				multiple: false,
				library: { type: 'image' },
			});

			frame.on('select', function () {
				var attachment = frame
					.state()
					.get('selection')
					.first()
					.toJSON();
				iconInput.value = attachment.id;

				if (preview) {
					var size =
						attachment.sizes && attachment.sizes.thumbnail
							? attachment.sizes.thumbnail
							: attachment;
					preview.innerHTML =
						'<img src="' +
						escapeHtml(size.url) +
						'" style="max-height: 48px; width: auto;" />';
				}

				if (removeBtn) {
					removeBtn.style.display = 'inline-block';
				}
			});

			frame.open();
		});

		if (removeBtn) {
			removeBtn.addEventListener('click', function (e) {
				e.preventDefault();
				iconInput.value = '0';
				if (preview) {
					preview.innerHTML =
						'<span class="widrow-ai-no-logo">No icon selected</span>';
				}
				removeBtn.style.display = 'none';
			});
		}
	}

	// Loading-mark uploader — same wp.media flow as the custom icon.
	function initLoadingMarkUploader() {
		if (typeof wp === 'undefined' || typeof wp.media === 'undefined') {
			return;
		}

		var selectBtn = document.getElementById('widrow-ai-select-loading-mark');
		var removeBtn = document.getElementById('widrow-ai-remove-loading-mark');
		var preview = document.getElementById('widrow-ai-loading-mark-preview');
		var markInput = document.getElementById('widrow_ai_chat_loading_mark_id');

		if (!selectBtn || !markInput) {
			return;
		}

		var frame;

		selectBtn.addEventListener('click', function (e) {
			e.preventDefault();

			if (frame) {
				frame.open();
				return;
			}

			frame = wp.media({
				title: 'Select Loading Mark',
				button: { text: 'Use as Loading Mark' },
				multiple: false,
				library: { type: 'image' },
			});

			frame.on('select', function () {
				var attachment = frame
					.state()
					.get('selection')
					.first()
					.toJSON();
				markInput.value = attachment.id;

				if (preview) {
					// Original URL, not a resized thumbnail — a resized
					// animated GIF would preview as a static frame.
					preview.innerHTML =
						'<img src="' +
						escapeHtml(attachment.url) +
						'" style="max-height: 48px; width: auto;" />';
				}

				if (removeBtn) {
					removeBtn.style.display = 'inline-block';
				}
			});

			frame.open();
		});

		if (removeBtn) {
			removeBtn.addEventListener('click', function (e) {
				e.preventDefault();
				markInput.value = '0';
				if (preview) {
					preview.innerHTML =
						'<span class="widrow-ai-no-logo">Default spinner</span>';
				}
				removeBtn.style.display = 'none';
			});
		}
	}

	function initFloatingToggle() {
		var checkbox = document.getElementById('widrow_ai_chat_show_floating');
		var warning = document.getElementById('widrow-ai-floating-warning');

		if (!checkbox || !warning) {
			return;
		}

		checkbox.addEventListener('change', function () {
			warning.style.display = checkbox.checked ? 'none' : '';
		});
	}

	function initColorPreview() {
		var colorInputs = document.querySelectorAll('.widrow-ai-color-field input[type="color"]');
		colorInputs.forEach(function (colorInput) {
			var valueSpan = colorInput.parentElement.querySelector(
				'.widrow-ai-color-value'
			);
			colorInput.addEventListener('input', function () {
				if (valueSpan) {
					valueSpan.textContent = colorInput.value;
				}
			});
		});
	}

	// ─── OAuth Connect / Disconnect ──────────────────────────────

	function initOAuth() {
		var startBtn = document.getElementById('widrow-ai-oauth-start-btn');
		var disconnectBtn = document.getElementById('widrow-ai-disconnect-btn');

		if (startBtn) {
			startBtn.addEventListener('click', startOAuth);
		}
		if (disconnectBtn) {
			disconnectBtn.addEventListener('click', disconnectOAuth);
		}
	}

	function startOAuth() {
		var btn = document.getElementById('widrow-ai-oauth-start-btn');
		var resultEl = document.getElementById('widrow-ai-oauth-result');

		if (!btn || !widrowAiAdmin) {
			return;
		}

		btn.disabled = true;
		btn.textContent = 'Connecting...';
		if (resultEl) {
			resultEl.className = 'widrow-ai-connection-result';
			resultEl.innerHTML = '';
		}

		var formData = new FormData();
		formData.append('action', 'widrow_ai_oauth_start');
		formData.append('nonce', widrowAiAdmin.oauthStartNonce);

		fetch(widrowAiAdmin.ajaxUrl, {
			method: 'POST',
			body: formData,
			credentials: 'same-origin',
		})
			.then(function (res) {
				return res.json();
			})
			.then(function (data) {
				if (data.success && data.data.redirect_url) {
					// Redirect to DEFHO authorization page.
					window.location.href = data.data.redirect_url;
				} else {
					btn.disabled = false;
					btn.textContent = 'Start free or connect';
					if (resultEl) {
						resultEl.className = 'widrow-ai-connection-result error';
						resultEl.innerHTML =
							'<span class="dashicons dashicons-dismiss"></span> ' +
							escapeHtml(
								(data.data && data.data.message) ||
									'Failed to start connection.'
							);
					}
				}
			})
			.catch(function () {
				btn.disabled = false;
				btn.textContent = 'Start free or connect';
				if (resultEl) {
					resultEl.className = 'widrow-ai-connection-result error';
					resultEl.innerHTML =
						'<span class="dashicons dashicons-dismiss"></span> Network error. Please try again.';
				}
			});
	}

	function disconnectOAuth() {
		var btn = document.getElementById('widrow-ai-disconnect-btn');
		if (!btn || !widrowAiAdmin) {
			return;
		}

		if (
			!confirm(
				'Disconnect from Widrow?\n\nThis will remove all connection credentials. Your Digital Employees will stop working until you reconnect.'
			)
		) {
			return;
		}

		btn.disabled = true;
		btn.textContent = 'Disconnecting...';

		var formData = new FormData();
		formData.append('action', 'widrow_ai_oauth_disconnect');
		formData.append('nonce', widrowAiAdmin.oauthDisconnectNonce);

		fetch(widrowAiAdmin.ajaxUrl, {
			method: 'POST',
			body: formData,
			credentials: 'same-origin',
		})
			.then(function (res) {
				return res.json();
			})
			.then(function (data) {
				if (data.success) {
					showToast(
						data.data.message || 'Disconnected.',
						'success'
					);
					// Reload page after short delay to show disconnected state.
					setTimeout(function () {
						window.location.hash = '#connection';
						window.location.reload();
					}, 1500);
				} else {
					showToast(
						(data.data && data.data.message) ||
							'Disconnect failed.',
						'error'
					);
					btn.disabled = false;
					btn.textContent = 'Disconnect';
				}
			})
			.catch(function () {
				showToast('Network error. Please try again.', 'error');
				btn.disabled = false;
				btn.textContent = 'Disconnect';
			});
	}

	// ─── Toast Notifications ──────────────────────────────────────

	function showToast(message, type) {
		var container = document.getElementById('widrow-ai-toast-container');
		if (!container) {
			return;
		}

		var toast = document.createElement('div');
		toast.className = 'widrow-ai-toast ' + type;
		toast.textContent = message;

		container.appendChild(toast);

		// Trigger animation.
		requestAnimationFrame(function () {
			toast.classList.add('show');
		});

		// Auto-dismiss.
		setTimeout(function () {
			toast.classList.remove('show');
			setTimeout(function () {
				if (toast.parentNode) {
					toast.parentNode.removeChild(toast);
				}
			}, 300);
		}, TOAST_DURATION);
	}

	// ─── Utility ──────────────────────────────────────────────────

	function escapeHtml(str) {
		var div = document.createElement('div');
		div.appendChild(document.createTextNode(str));
		return div.innerHTML;
	}

})();
