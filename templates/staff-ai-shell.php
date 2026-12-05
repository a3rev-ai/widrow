<?php
/**
 * Staff AI application shell template.
 *
 * This is a standalone HTML document (not embedded in wp-admin).
 * It does NOT call wp_head() / wp_footer() by design — assets are
 * loaded via direct <link> and <script> tags.
 *
 * Expected variables (set by render_shell() before inclusion):
 * @var string  $channel   Always 'staff_ai'
 * @var WP_User $user      Current authenticated user
 * @var string  $api_base  REST API base URL
 * @var string  $nonce     WordPress REST nonce
 * @var string  $logo_html Pre-built HTML for header logo
 * @var array   $apple_touch_icon The home-screen icon iOS installs: src and its true sizes
 *
 * @package widrow-ai
 */

// Prevent direct access.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title><?php echo esc_html__( 'Staff AI', 'widrow-ai' ); ?> - <?php bloginfo( 'name' ); ?></title>
	<link rel="manifest" href="<?php echo esc_url( home_url( '/staff-ai/manifest.json' ) ); ?>">
	<meta name="theme-color" content="#0C302E">
	<?php // The head skips wp_head(), so the install tags are emitted here. iOS reads ONLY apple-touch-icon. ?>
	<link rel="apple-touch-icon" sizes="<?php echo esc_attr( $apple_touch_icon['sizes'] ); ?>" href="<?php echo esc_url( $apple_touch_icon['src'] ); ?>">
	<meta name="apple-mobile-web-app-title" content="<?php echo esc_attr__( 'Staff AI', 'widrow-ai' ); ?>">
	<meta name="mobile-web-app-capable" content="yes">
	<meta name="apple-mobile-web-app-capable" content="yes">
	<?php // The mono face ships with the plugin; linking it here is also what puts it in the static export. ?>
	<link rel="preload" as="font" type="font/woff2" crossorigin href="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/fonts/JetBrainsMono-Regular.woff2' ); ?>">
	<link rel="preload" as="font" type="font/woff2" crossorigin href="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/fonts/JetBrainsMono-Medium.woff2' ); ?>">
	<link rel="stylesheet" href="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/css/staff-ai.css' ); ?>?ver=<?php echo esc_attr( WIDROW_AI_VERSION ); ?>">
	<link rel="stylesheet" href="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/css/widrow-ai-product-cards.css' ); ?>?ver=<?php echo esc_attr( WIDROW_AI_VERSION ); ?>">
	<script>
	// Theme init — must run before body renders to prevent flash.
	(function() {
		var saved = localStorage.getItem('staff-ai-theme');
		if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
			document.documentElement.classList.add('dark-theme');
		}
	})();
	</script>
</head>
<body>

	<div id="staff-ai-app"
		data-channel="<?php echo esc_attr( $channel ); ?>"
		data-user-id="<?php echo esc_attr( (string) $user->ID ); ?>"
		data-user-email="<?php echo esc_attr( $user->user_email ); ?>"
		data-api-base="<?php echo esc_url( $api_base ); ?>"
		data-nonce="<?php echo esc_attr( $nonce ); ?>">

		<!-- Sidebar overlay for mobile -->
		<div class="sidebar-overlay" id="sidebarOverlay"></div>

		<!-- Sidebar -->
		<aside class="sidebar" id="sidebar">
			<div class="sidebar-header">
				<button type="button" class="new-chat-btn" id="newChatBtn">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<line x1="12" y1="5" x2="12" y2="19"></line>
						<line x1="5" y1="12" x2="19" y2="12"></line>
					</svg>
					<?php echo esc_html__( 'New chat', 'widrow-ai' ); ?>
				</button>
			</div>
			<!-- D-C7: an entry that opens a PAGE is a link to its route, so the
			     browser's back button, a phone's back gesture and a reload behave as
			     they do on any site, and the open page is marked aria-current="page".
			     With C3 all SIX entries are links, and not one of them still
			     declares itself the opener of a dialog — the sidebar is what it
			     looks like, a set of places. -->
			<nav class="sidebar-nav" aria-label="<?php echo esc_attr__( 'Staff AI sections', 'widrow-ai' ); ?>">
				<a class="sidebar-nav-item" id="navProjects" href="#projects">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
					</svg>
					<?php echo esc_html__( 'Projects', 'widrow-ai' ); ?>
				</a>
				<a class="sidebar-nav-item" id="navDocuments" href="#documents">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
						<polyline points="14 2 14 8 20 8"></polyline>
					</svg>
					<?php echo esc_html__( 'Documents', 'widrow-ai' ); ?>
				</a>
				<a class="sidebar-nav-item" id="navArtifacts" href="#artifacts">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<rect x="3" y="4" width="18" height="16" rx="2"></rect>
						<line x1="3" y1="9" x2="21" y2="9"></line>
						<line x1="9" y1="9" x2="9" y2="20"></line>
					</svg>
					<?php echo esc_html__( 'Artifacts', 'widrow-ai' ); ?>
				</a>
				<a class="sidebar-nav-item" id="navScheduled" href="#scheduled">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<circle cx="12" cy="12" r="9"></circle>
						<polyline points="12 7 12 12 15 14"></polyline>
					</svg>
					<?php echo esc_html__( 'Scheduled', 'widrow-ai' ); ?>
				</a>
				<a class="sidebar-nav-item" id="navMemories" href="#memories">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
					</svg>
					<?php echo esc_html__( 'Memories', 'widrow-ai' ); ?>
				</a>
				<a class="sidebar-nav-item" id="navUsage" href="#usage">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<line x1="18" y1="20" x2="18" y2="10"></line>
						<line x1="12" y1="20" x2="12" y2="4"></line>
						<line x1="6" y1="20" x2="6" y2="14"></line>
					</svg>
					<?php echo esc_html__( 'Usage', 'widrow-ai' ); ?>
				</a>
				<a class="sidebar-nav-item" id="navConnections" href="#connections">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
						<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
					</svg>
					<?php echo esc_html__( 'Connections', 'widrow-ai' ); ?>
				</a>
			</nav>
			<nav class="conversation-list" id="conversationList" aria-label="<?php echo esc_attr__( 'Conversations', 'widrow-ai' ); ?>">
				<div class="conversation-list-placeholder" id="conversationPlaceholder">
					<span class="share-loading-spinner" aria-hidden="true"></span>
					<?php echo esc_html__( 'Loading conversations…', 'widrow-ai' ); ?>
				</div>
			</nav>
			<div class="sidebar-footer">
				<?php echo esc_html__( 'Powered by DEF', 'widrow-ai' ); ?>
			</div>
		</aside>

		<!-- Main chat -->
		<main class="chat-container chat-empty">
			<header class="chat-header">
				<button type="button" class="menu-toggle" id="menuToggle" aria-label="<?php echo esc_attr__( 'Toggle menu', 'widrow-ai' ); ?>" aria-expanded="false" aria-controls="sidebar">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<line x1="3" y1="6" x2="21" y2="6"></line>
						<line x1="3" y1="12" x2="21" y2="12"></line>
						<line x1="3" y1="18" x2="21" y2="18"></line>
					</svg>
				</button>
				<div class="header-logo"><?php echo $logo_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Logo is escaped in wp_get_attachment_image or esc_html ?></div>
				<span class="readonly-indicator" id="readonlyIndicator"><?php echo esc_html__( 'Read-only (shared)', 'widrow-ai' ); ?></span>
				<div class="header-actions">
					<button type="button" class="header-btn" id="shareBtn" disabled><?php echo esc_html__( 'Share', 'widrow-ai' ); ?></button>
					<button type="button" class="header-btn header-btn-install" id="installBtn" style="display:none;" title="<?php echo esc_attr__( 'Install app', 'widrow-ai' ); ?>">
						<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
							<polyline points="7 10 12 15 17 10"></polyline>
							<line x1="12" y1="15" x2="12" y2="3"></line>
						</svg>
						<?php echo esc_html__( 'Install', 'widrow-ai' ); ?>
					</button>
					<a href="<?php echo esc_url( home_url( '/' ) ); ?>" class="header-btn header-btn-icon" target="_blank" rel="noopener" title="<?php echo esc_attr__( 'Go to website', 'widrow-ai' ); ?>" aria-label="<?php echo esc_attr__( 'Go to website', 'widrow-ai' ); ?>">
						<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
							<polyline points="15 3 21 3 21 9"></polyline>
							<line x1="10" y1="14" x2="21" y2="3"></line>
						</svg>
					</a>
					<a href="<?php echo esc_url( wp_logout_url( wp_login_url( home_url( '/staff-ai/' ) ) ) ); ?>" class="header-btn header-btn-icon" title="<?php echo esc_attr__( 'Log out', 'widrow-ai' ); ?>" aria-label="<?php echo esc_attr__( 'Log out', 'widrow-ai' ); ?>">
						<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
							<polyline points="16 17 21 12 16 7"></polyline>
							<line x1="21" y1="12" x2="9" y2="12"></line>
						</svg>
					</a>
					<button type="button" class="theme-toggle" id="themeToggle" aria-label="<?php echo esc_attr__( 'Dark theme', 'widrow-ai' ); ?>" aria-pressed="false">
						<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<circle cx="12" cy="12" r="5"></circle>
							<line x1="12" y1="1" x2="12" y2="3"></line>
							<line x1="12" y1="21" x2="12" y2="23"></line>
							<line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
							<line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
							<line x1="1" y1="12" x2="3" y2="12"></line>
							<line x1="21" y1="12" x2="23" y2="12"></line>
							<line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
							<line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
						</svg>
						<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
						</svg>
					</button>
					<!-- Mobile overflow menu -->
					<button type="button" class="header-overflow-toggle" id="headerOverflowToggle" aria-label="<?php echo esc_attr__( 'More options', 'widrow-ai' ); ?>" aria-expanded="false" aria-controls="headerOverflowMenu">
						<svg viewBox="0 0 24 24" fill="currentColor">
							<circle cx="12" cy="5" r="2"></circle>
							<circle cx="12" cy="12" r="2"></circle>
							<circle cx="12" cy="19" r="2"></circle>
						</svg>
					</button>
					<div class="header-overflow-menu" id="headerOverflowMenu">
						<button type="button" id="overflowShare"><?php echo esc_html__( 'Share', 'widrow-ai' ); ?></button>
						<button type="button" id="overflowCreate">
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
								<polyline points="14 2 14 8 20 8"></polyline>
								<line x1="12" y1="11" x2="12" y2="17"></line>
								<line x1="9" y1="14" x2="15" y2="14"></line>
							</svg>
							<?php echo esc_html__( 'Create', 'widrow-ai' ); ?>
						</button>
						<button type="button" id="overflowInstall" style="display:none;">
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
								<polyline points="7 10 12 15 17 10"></polyline>
								<line x1="12" y1="15" x2="12" y2="3"></line>
							</svg>
							<?php echo esc_html__( 'Install app', 'widrow-ai' ); ?>
						</button>
						<a href="<?php echo esc_url( home_url( '/' ) ); ?>" target="_blank" rel="noopener">
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
								<polyline points="15 3 21 3 21 9"></polyline>
								<line x1="10" y1="14" x2="21" y2="3"></line>
							</svg>
							<?php echo esc_html__( 'Go to website', 'widrow-ai' ); ?>
						</a>
						<button type="button" id="overflowThemeToggle" aria-label="<?php echo esc_attr__( 'Dark theme', 'widrow-ai' ); ?>" aria-pressed="false">
							<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<circle cx="12" cy="12" r="5"></circle>
								<line x1="12" y1="1" x2="12" y2="3"></line>
								<line x1="12" y1="21" x2="12" y2="23"></line>
							</svg>
							<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
							</svg>
							<?php echo esc_html__( 'Toggle theme', 'widrow-ai' ); ?>
						</button>
						<a href="<?php echo esc_url( wp_logout_url( wp_login_url( home_url( '/staff-ai/' ) ) ) ); ?>">
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
								<polyline points="16 17 21 12 16 7"></polyline>
								<line x1="21" y1="12" x2="9" y2="12"></line>
							</svg>
							<?php echo esc_html__( 'Log out', 'widrow-ai' ); ?>
						</a>
					</div>
				</div>
			</header>

			<!-- Projects — the same .console-page shell (D-C3, C2). The 7.8.0 card
			     workspace, body for body, out of the box it used to sit in: the
			     archived toggle, the status line and the card list are unchanged, the
			     modal's overlay, × and Refresh/Close are gone (a page loads on entry),
			     and the head carries the Ask entry and Create project. Projects P-D5's
			     rule holds — Ask Sue IS the help layer, so the page carries no
			     explainer paragraph.
			     (docs/projects-runsheet.md in the DEF repo: P-A the container, P-B chat
			     entry, P-C scheduled runs inside a project, P-D the doorway.) -->
			<section class="console-page console-page-compact" id="projectsPane" hidden>
				<button type="button" class="modal-btn modal-btn-secondary console-page-back"><span aria-hidden="true">‹</span> <?php echo esc_html__( 'Back', 'widrow-ai' ); ?></button>
				<div class="console-page-head">
					<div>
						<h1 class="console-page-title" id="projectsTitle" tabindex="-1"><?php echo esc_html__( 'Projects', 'widrow-ai' ); ?></h1>
						<p class="console-page-desc"><?php echo esc_html__( 'Folders your assistant works from, each with its own governing documents.', 'widrow-ai' ); ?></p>
					</div>
					<!-- The 7.8.0 create row, in the shell's actions slot. The name field
					     and its button are ONE row on a line of their own BELOW the Ask
					     entry: as three loose items they wrapped mid-row, which left
					     Create stranded on a second line under Ask while the field stayed
					     up beside it (Steve, 2026-09-12). Enter in the field creates too. -->
					<div class="console-page-actions">
						<button type="button" class="modal-btn modal-btn-secondary projects-ask-btn"><?php echo esc_html__( 'Ask how Projects work', 'widrow-ai' ); ?></button>
						<div class="projects-create-row">
							<input type="text" class="form-input projects-create-name" id="projectsNewName" maxlength="120" aria-label="<?php echo esc_attr__( 'New project name', 'widrow-ai' ); ?>" placeholder="<?php echo esc_attr__( 'New project name…', 'widrow-ai' ); ?>">
							<button type="button" class="modal-btn modal-btn-primary" id="projectsCreateBtn"><?php echo esc_html__( 'Create project', 'widrow-ai' ); ?></button>
						</div>
					</div>
				</div>
				<label class="projects-archived-toggle">
					<input type="checkbox" id="projectsShowArchived">
					<?php echo esc_html__( 'Show archived', 'widrow-ai' ); ?>
				</label>
				<div class="console-status" id="projectsStatus"></div>
				<div class="projects-list" id="projectsList"></div>
			</section>

			<!-- Scheduled tasks — a console PAGE on the shared .console-page shell
			     (D-C3): a head with the title, one line of description and an actions
			     slot, then a body that scrolls with the page. showPage()/showChat()
			     swap it with the chat containers and drive #scheduled. -->
			<section class="console-page" id="scheduledPane" hidden>
				<button type="button" class="modal-btn modal-btn-secondary console-page-back"><span aria-hidden="true">‹</span> <?php echo esc_html__( 'Back', 'widrow-ai' ); ?></button>
				<div class="console-page-head">
					<div>
						<h1 class="console-page-title" id="scheduledTitle" tabindex="-1"><?php echo esc_html__( 'Scheduled tasks', 'widrow-ai' ); ?></h1>
						<p class="console-page-desc"><?php echo esc_html__( 'Run tasks on a schedule or whenever you need them.', 'widrow-ai' ); ?></p>
					</div>
					<div class="console-page-actions">
						<button type="button" class="modal-btn modal-btn-secondary" id="scheduledAskAssistant"><?php echo esc_html__( 'Ask how Scheduled Tasks work', 'widrow-ai' ); ?></button>
						<button type="button" class="modal-btn modal-btn-primary" id="taskCreateBtn"><?php echo esc_html__( 'New task', 'widrow-ai' ); ?></button>
					</div>
				</div>
				<div class="task-card-grid" id="taskCardGrid"></div>
				<div class="schedule-empty" id="scheduledEmpty" style="display:none;">
					<p><?php echo esc_html__( 'Nothing scheduled yet. Create your first task.', 'widrow-ai' ); ?></p>
				</div>
				<div class="console-status" id="scheduledPaneStatus"></div>
			</section>

			<!-- My documents — the same .console-page shell (D-C3): document CARDS
			     grouped by month, one search box matching document OR project names,
			     the project filter and the per-card actions. Its actions slot stays
			     empty on purpose — the Ask entry belongs to the empty state below. -->
			<section class="console-page console-page-compact" id="documentsPane" hidden>
				<button type="button" class="modal-btn modal-btn-secondary console-page-back"><span aria-hidden="true">‹</span> <?php echo esc_html__( 'Back', 'widrow-ai' ); ?></button>
				<div class="console-page-head">
					<div>
						<h1 class="console-page-title" id="documentsTitle" tabindex="-1"><?php echo esc_html__( 'My documents', 'widrow-ai' ); ?></h1>
						<p class="console-page-desc"><?php echo esc_html__( 'Documents created for you in Staff AI. Only you can see these.', 'widrow-ai' ); ?></p>
					</div>
					<div class="console-page-actions"></div>
				</div>
				<div class="documents-controls">
					<input type="search" class="form-input documents-search" id="documentsSearch" aria-label="<?php echo esc_attr__( 'Search by document or project name', 'widrow-ai' ); ?>" placeholder="<?php echo esc_attr__( 'Search by document or project name…', 'widrow-ai' ); ?>">
					<select class="form-input documents-project-filter" id="documentsProjectFilter" aria-label="<?php echo esc_attr__( 'Filter by project', 'widrow-ai' ); ?>">
						<option value=""><?php echo esc_html__( 'All documents', 'widrow-ai' ); ?></option>
					</select>
					<select class="form-input documents-project-filter" id="documentsTypeFilter" aria-label="<?php echo esc_attr__( 'Filter by type', 'widrow-ai' ); ?>">
						<option value=""><?php echo esc_html__( 'All types', 'widrow-ai' ); ?></option>
					</select>
				</div>
				<div class="console-status" id="documentsStatus"></div>
				<div class="documents-grid" id="documentsGrid"></div>
				<!-- The empty state IS the entry point (2026-09-03): the line it replaces
				     told the reader to "ask me to create one" without giving them a way
				     to ask. JS decides when it shows. -->
				<div class="documents-empty" id="documentsEmptyState" style="display:none;">
					<button type="button" class="modal-btn modal-btn-primary" id="documentsAskAssistant"><?php echo esc_html__( 'Ask your assistant to create a document', 'widrow-ai' ); ?></button>
				</div>
			</section>

			<!-- Artifacts (A-2, D-A4): the Documents list filtered to html, grouped by day —
			     the title, the project chip and the time, opening the artifact. No search,
			     no filter, no ⋯ menu: management stays on Documents, which lists them too. -->
			<section class="console-page console-page-compact" id="artifactsPane" hidden>
				<button type="button" class="modal-btn modal-btn-secondary console-page-back"><span aria-hidden="true">‹</span> <?php echo esc_html__( 'Back', 'widrow-ai' ); ?></button>
				<div class="console-page-head">
					<div>
						<h1 class="console-page-title" id="artifactsTitle" tabindex="-1"><?php echo esc_html__( 'Artifacts', 'widrow-ai' ); ?></h1>
						<p class="console-page-desc"><?php echo esc_html__( 'Pages made for you in Staff AI — mock-ups, style kits, one-pagers, dashboards. Only you can see these.', 'widrow-ai' ); ?></p>
					</div>
					<div class="console-page-actions"></div>
				</div>
				<div class="console-status" id="artifactsStatus"></div>
				<div class="documents-grid" id="artifactsGrid"></div>
				<!-- The empty state IS the entry point (Documents' rule, 2026-09-03). -->
				<div class="documents-empty" id="artifactsEmptyState" style="display:none;">
					<button type="button" class="modal-btn modal-btn-primary" id="artifactsAskAssistant"><?php echo esc_html__( 'Ask your assistant to make an artifact', 'widrow-ai' ); ?></button>
				</div>
			</section>

			<!-- The document viewer — the P-D3 modal's body on the shared .console-page
			     shell (C4, D-C2/D-C3): reading a runsheet in a box over the chat was the
			     worst case of the old pattern. The status line, the <pre> and Show more
			     are the modal's, unchanged; the overlay, the × and the footer's Close are
			     gone. Its route carries the document id (#document/<id>), so the page is
			     reachable by reload and by a link Sue sends, and Download is a page
			     action rather than a footer button. The title is the document's own, so
			     it is set by JS on load rather than written here. -->
			<section class="console-page console-page-compact" id="documentPage" hidden>
				<button type="button" class="modal-btn modal-btn-secondary console-page-back"><span aria-hidden="true">‹</span> <?php echo esc_html__( 'Back', 'widrow-ai' ); ?></button>
				<div class="console-page-head">
					<div>
						<h1 class="console-page-title" id="documentPageTitle" tabindex="-1"><?php echo esc_html__( 'Document', 'widrow-ai' ); ?></h1>
						<p class="console-page-desc documents-status" id="documentViewerStatus"></p>
					</div>
					<div class="console-page-actions">
						<?php /* Artifacts A-3 (D-A7): only an artifact is shown these — the
						       viewer reveals them on an html document and puts them away on
						       every other type. The link is read-only: it is minted by DEF and
						       copied, never typed. */ ?>
						<button type="button" class="modal-btn modal-btn-secondary" id="documentViewerShare" style="display:none;"><?php echo esc_html__( 'Share', 'widrow-ai' ); ?></button>
						<a class="modal-btn modal-btn-secondary" id="documentViewerDownload" href="#" style="display:none;"><?php echo esc_html__( 'Download', 'widrow-ai' ); ?></a>
					</div>
				</div>
				<div class="document-share-row" id="documentViewerShareRow" style="display:none;">
					<input type="text" class="document-share-link" id="documentViewerShareLink" readonly aria-label="<?php echo esc_attr__( 'Share link', 'widrow-ai' ); ?>">
					<button type="button" class="modal-btn modal-btn-secondary" id="documentViewerShareCopy"><?php echo esc_html__( 'Copy', 'widrow-ai' ); ?></button>
					<button type="button" class="modal-btn modal-btn-secondary" id="documentViewerShareStop"><?php echo esc_html__( 'Stop sharing', 'widrow-ai' ); ?></button>
				</div>
				<img class="document-viewer-image" id="documentViewerImage" alt="" style="display:none;">
				<!-- Artifacts A-2 (D-A3): an html document renders ONLY in here. The sandbox
				     grants scripts and nothing else — no allow-same-origin, so the page
				     inside has an opaque origin: no cookies, no WordPress session, no reach
				     into this console. Its srcdoc is set by JS from the content route's text
				     with the CSP meta in front; the download proxy is never its source.
				     It waits in a <template>: the viewer makes a frame from it for each open
				     artifact and removes it when the visit ends, so the page's own HTML holds
				     no frame for the browser to restore an address into after a crash. -->
				<template id="documentViewerFrameTemplate"><iframe class="document-viewer-frame" id="documentViewerFrame" sandbox="allow-scripts" referrerpolicy="no-referrer" title="<?php echo esc_attr__( 'Artifact', 'widrow-ai' ); ?>" style="display:none;"></iframe></template>
				<pre class="document-viewer-text" id="documentViewerText"></pre>
				<button type="button" class="modal-btn modal-btn-secondary" id="documentViewerMore" style="display:none;"><?php echo esc_html__( 'Show more', 'widrow-ai' ); ?></button>
			</section>

			<!-- Memories — the Memories modal's body on the shared .console-page shell
			     (C3, D-C2/D-C3): the status line and the row list are the modal's,
			     unchanged. The overlay, the ×, and the footer's Refresh and Close are
			     gone — a page loads on entry (onEnter), and re-entering reloads. The
			     modal's first intro paragraph IS the header's one description line
			     now; its second (what deleting does) was help text, and the per-row
			     confirm already says it at the moment it matters. No primary action:
			     Delete belongs to a row, with its confirm, exactly as before. -->
			<section class="console-page" id="memoriesPane" hidden>
				<button type="button" class="modal-btn modal-btn-secondary console-page-back"><span aria-hidden="true">‹</span> <?php echo esc_html__( 'Back', 'widrow-ai' ); ?></button>
				<div class="console-page-head">
					<div>
						<h1 class="console-page-title" id="memoriesTitle" tabindex="-1"><?php echo esc_html__( 'Memories', 'widrow-ai' ); ?></h1>
						<p class="console-page-desc"><?php echo esc_html__( 'Things Staff AI has noted from your conversations so you do not have to repeat yourself. Only you can see these — no administrator can read them.', 'widrow-ai' ); ?></p>
					</div>
					<div class="console-page-actions">
						<button type="button" class="modal-btn modal-btn-secondary" id="memoriesAskAssistant"><?php echo esc_html__( 'Ask how Memories work', 'widrow-ai' ); ?></button>
					</div>
				</div>
				<div class="console-status" id="memoriesStatus"></div>
				<div class="memories-list" id="memoriesList"></div>
			</section>

			<!-- Weekly limits — the Usage modal's body on the shell (C3). Usage is the
			     ONE page of the three that keeps Refresh: its numbers move while you
			     read them (a reply streaming in the tab behind is spending the very
			     budget the bar is drawing), so re-reading without leaving the page is
			     the whole gesture. That makes it the page's primary action, and it is
			     filled like Projects' Create project and Scheduled's New task, with
			     the Ask entry secondary beside it. Memories and Connections change
			     only when you change them, and re-entering reloads. -->
			<section class="console-page" id="usagePane" hidden>
				<button type="button" class="modal-btn modal-btn-secondary console-page-back"><span aria-hidden="true">‹</span> <?php echo esc_html__( 'Back', 'widrow-ai' ); ?></button>
				<div class="console-page-head">
					<div>
						<h1 class="console-page-title" id="usageTitle" tabindex="-1"><?php echo esc_html__( 'Weekly limits', 'widrow-ai' ); ?></h1>
						<p class="console-page-desc"><?php echo esc_html__( 'What you have used this week, and which models are using it.', 'widrow-ai' ); ?></p>
					</div>
					<div class="console-page-actions">
						<button type="button" class="modal-btn modal-btn-secondary" id="usageAskAssistant"><?php echo esc_html__( 'Ask how Usage works', 'widrow-ai' ); ?></button>
						<button type="button" class="modal-btn modal-btn-primary" id="usageRefresh"><?php echo esc_html__( 'Refresh', 'widrow-ai' ); ?></button>
					</div>
				</div>
				<p class="usage-resets" id="usageResets"></p>
				<div class="usage-status" id="usageStatus"></div>
				<div class="usage-bars" id="usageBars"></div>
				<div class="usage-list" id="usageList"></div>
			</section>

			<!-- Connected accounts — the Connections modal's body on the shell (C3).
			     The status line and the app rows are the modal's, unchanged; the
			     intro paragraph is the header's description line. Connect, Disconnect,
			     the primary-for-chat pin and Connect another account are all PER ROW
			     and stay there — there is no page-level connect action to put in the
			     slot, because which app to connect is the choice a row makes. Its
			     confirms are unchanged. -->
			<section class="console-page" id="connectionsPane" hidden>
				<button type="button" class="modal-btn modal-btn-secondary console-page-back"><span aria-hidden="true">‹</span> <?php echo esc_html__( 'Back', 'widrow-ai' ); ?></button>
				<div class="console-page-head">
					<div>
						<h1 class="console-page-title" id="connectionsTitle" tabindex="-1"><?php echo esc_html__( 'Connected accounts', 'widrow-ai' ); ?></h1>
						<p class="console-page-desc"><?php echo esc_html__( 'Connect your own accounts so actions (like sending a message) go out as you — not a shared account.', 'widrow-ai' ); ?></p>
					</div>
					<div class="console-page-actions">
						<button type="button" class="modal-btn modal-btn-secondary" id="connectionsAskAssistant"><?php echo esc_html__( 'Ask how Connections work', 'widrow-ai' ); ?></button>
					</div>
				</div>
				<div class="console-status" id="integrationsStatus"></div>
				<div class="integrations-list" id="integrationsList"></div>
			</section>

			<div class="messages-container" id="messagesContainer">
				<div class="messages-list" id="messagesList">
					<div class="welcome-message" id="welcomeMessage">
						<?php
						$first_name   = $user->first_name ?: $user->display_name;
						$woo_active   = class_exists( 'WooCommerce' ) || function_exists( 'WC' );
						$is_manager   = $user->has_cap( 'widrow_management_access' );
						// Tweaks item 4 (Steve, 2026-09-02): the 16-bullet capability list is
						// gone — Claude/ChatGPT-style first load: the tenant's own logo, a
						// couple-of-words greeting, and the composer centred with it (the
						// .chat-empty flex centring in staff-ai.css). Capability discovery
						// now lives where "the chat IS the onboarding" put it: the Ask
						// buttons and the docs corpus. ($woo_active / $is_manager stay —
						// the tips build below still reads them.)
						?>
						<div id="welcomeFull">
							<div class="welcome-hero">
								<?php if ( ! empty( $welcome_logo_html ) ) : ?>
								<span class="welcome-logo"><?php echo $welcome_logo_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Escaped where built. ?></span>
								<?php endif; ?>
								<h1 class="welcome-greeting"><?php printf( esc_html__( 'Hi %s', 'widrow-ai' ), esc_html( $first_name ) ); ?></h1>
							</div>
						</div>
						<p id="welcomeTip" class="welcome-tip" style="display:none;"></p>
					</div>
				</div>
			</div>

			<div class="info-banner" id="infoBanner"></div>
			<div class="error-banner" id="errorBanner"></div>
			<!-- What a screen reader hears: a finished reply, an error, a finished action (announce()). -->
			<div class="sr-only" id="consoleAnnouncer" aria-live="polite"></div>

			<div class="composer-container" id="composerContainer">
				<button type="button" class="scroll-bottom-btn" id="scrollBottomBtn" aria-label="<?php echo esc_attr__( 'Scroll to the latest message', 'widrow-ai' ); ?>" hidden>
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
				</button>
				<!-- Drop overlay -->
				<div class="upload-drop-overlay" id="uploadDropOverlay">
					<div class="upload-drop-overlay-content">
						<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
							<polyline points="17 8 12 3 7 8"></polyline>
							<line x1="12" y1="3" x2="12" y2="15"></line>
						</svg>
						<span><?php echo esc_html__( 'Drop files here', 'widrow-ai' ); ?></span>
					</div>
				</div>
				<!-- Hidden file input -->
				<input type="file" id="uploadFileInput" class="sr-only" multiple
					accept=".png,.jpg,.jpeg,.gif,.webp,.svg,.pdf,.txt,.md,.csv,.docx,.xlsx" />
				<!-- A change waiting for confirmation (DEF S8): filled by showConfirmChip(). -->
				<div class="confirm-chips" id="confirmChips" aria-live="polite"></div>
				<div class="composer-wrapper">
					<!-- Staged files area -->
					<div class="upload-staged-area" id="uploadStagedArea" style="display: none;"
						aria-live="polite" aria-relevant="additions removals"></div>
					<div class="composer-row">
						<div class="composer">
							<div class="composer-scroll" id="composerScroll">
								<textarea
									class="composer-input"
									id="composerInput"
								aria-label="<?php echo esc_attr__( 'Message', 'widrow-ai' ); ?>"
									placeholder="<?php echo esc_attr__( 'Send a message...', 'widrow-ai' ); ?>"
									rows="1"></textarea>
								<div class="dictation-wave" id="dictationWave" aria-hidden="true"></div>
							</div>
							<div class="composer-toolbar">
								<button type="button" class="upload-btn" id="uploadBtn"
									aria-label="<?php echo esc_attr__( 'Attach file', 'widrow-ai' ); ?>"
									title="<?php echo esc_attr__( 'Attach file', 'widrow-ai' ); ?>">
									<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
										stroke-linecap="round" stroke-linejoin="round">
										<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
									</svg>
								</button>
								<span class="model-picker">
									<select class="model-select" id="modelSelect" hidden aria-label="<?php echo esc_attr__( 'AI model', 'widrow-ai' ); ?>" title="<?php echo esc_attr__( 'Choose the AI model for this session', 'widrow-ai' ); ?>"></select>
									<!-- On a phone: the chosen model's short name, under the transparent select. -->
									<span class="model-chip" aria-hidden="true">
										<span class="model-chip-name" id="modelChipName"></span>
										<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
									</span>
								</span>
								<button type="button" class="mic-btn" id="micBtn" data-state="idle"
									aria-label="<?php echo esc_attr__( 'Dictate', 'widrow-ai' ); ?>"
									title="<?php echo esc_attr__( 'Dictate', 'widrow-ai' ); ?>">
									<svg class="mic-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
										stroke-linecap="round" stroke-linejoin="round">
										<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
										<path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
										<line x1="12" y1="19" x2="12" y2="23"></line>
										<line x1="8" y1="23" x2="16" y2="23"></line>
									</svg>
									<svg class="mic-stop" viewBox="0 0 24 24" aria-hidden="true">
										<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"></rect>
									</svg>
									<span class="mic-label" id="micLabel" hidden></span>
								</button>
								<button type="button" class="send-btn" id="sendBtn" disabled aria-label="<?php echo esc_attr__( 'Send message', 'widrow-ai' ); ?>">
									<svg class="send-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
										<line x1="22" y1="2" x2="11" y2="13"></line>
										<polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
									</svg>
									<svg class="stop-icon" viewBox="0 0 24 24" aria-hidden="true">
										<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"></rect>
									</svg>
									<svg class="wave-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
										stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
										<line x1="4" y1="10" x2="4" y2="14"></line>
										<line x1="8" y1="6" x2="8" y2="18"></line>
										<line x1="12" y1="3" x2="12" y2="21"></line>
										<line x1="16" y1="7" x2="16" y2="17"></line>
										<line x1="20" y1="10" x2="20" y2="14"></line>
									</svg>
								</button>
							</div>
						</div>
						<button type="button" class="create-btn" id="createBtn">
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
								<polyline points="14 2 14 8 20 8"></polyline>
								<line x1="12" y1="11" x2="12" y2="17"></line>
								<line x1="9" y1="14" x2="15" y2="14"></line>
							</svg>
							<?php echo esc_html__( 'Create', 'widrow-ai' ); ?>
						</button>
					</div>
					<div class="composer-hint">
						<?php echo esc_html__( 'Press Enter to send, Shift+Enter for new line', 'widrow-ai' ); ?>
					</div>
				</div>
			</div>
		</main>

		<!-- Share Modal -->
		<div class="modal-overlay" id="shareModal">
			<div class="modal" style="max-width: 520px;" role="dialog" aria-modal="true" aria-labelledby="shareModalTitle" tabindex="-1">
				<div class="modal-header">
					<h2 class="modal-title" id="shareModalTitle"><?php echo esc_html__( 'Share Conversation', 'widrow-ai' ); ?></h2>
					<button type="button" class="modal-close" id="shareModalClose" aria-label="<?php echo esc_attr__( 'Close', 'widrow-ai' ); ?>" aria-labelledby="shareModalClose shareModalTitle">&times;</button>
				</div>
				<!-- Loading state -->
				<div class="share-loading" id="shareLoading">
					<div class="share-loading-spinner"></div>
					<p><?php echo esc_html__( 'Preparing share form...', 'widrow-ai' ); ?></p>
				</div>
				<!-- Error state -->
				<div class="share-error" id="shareError" style="display:none;">
					<p id="shareErrorText"></p>
					<button type="button" class="modal-btn modal-btn-secondary" id="shareErrorClose"><?php echo esc_html__( 'Close', 'widrow-ai' ); ?></button>
				</div>
				<!-- Form state -->
				<div id="shareFormContent" style="display:none;">
					<div class="modal-body">
						<div class="form-group">
							<label class="form-label" id="shareRecipientLabel"><?php echo esc_html__( 'Share with', 'widrow-ai' ); ?></label>
							<div class="token-select" id="shareRecipientTokenSelect">
								<div class="token-select-tokens" id="shareRecipientTokens" role="group" aria-labelledby="shareRecipientLabel">
									<span class="token-select-placeholder" id="shareRecipientPlaceholder" role="combobox" tabindex="0" aria-labelledby="shareRecipientLabel" aria-haspopup="listbox" aria-expanded="false" aria-controls="shareRecipientDropdown"><?php echo esc_html__( 'Click to select recipients...', 'widrow-ai' ); ?></span>
								</div>
								<div class="token-select-dropdown" id="shareRecipientDropdown" role="listbox" aria-labelledby="shareRecipientLabel"></div>
							</div>
						</div>
						<div class="form-group">
							<label class="form-label"><?php echo esc_html__( 'Subject', 'widrow-ai' ); ?></label>
							<input type="text" class="form-input" id="shareSubject" placeholder="<?php echo esc_attr__( 'Brief summary...', 'widrow-ai' ); ?>">
						</div>
						<div class="form-group">
							<label class="form-label"><?php echo esc_html__( 'Message', 'widrow-ai' ); ?></label>
							<textarea class="form-input share-message-input" id="shareMessage" rows="4" placeholder="<?php echo esc_attr__( 'Summary and context for the recipient...', 'widrow-ai' ); ?>"></textarea>
						</div>
						<div class="share-transcript-toggle">
							<label class="share-toggle-label">
								<input type="checkbox" id="shareTranscript" checked>
								<svg class="share-paperclip-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
								<?php echo esc_html__( 'Include conversation transcript', 'widrow-ai' ); ?>
							</label>
						</div>
						<div class="share-documents-section" id="shareDocumentsSection" style="display:none;">
							<label class="form-label"><?php echo esc_html__( 'Attach documents', 'widrow-ai' ); ?></label>
							<div class="share-documents-list" id="shareDocumentsList"></div>
							<p class="share-documents-hint" id="shareDocumentsHint" style="display:none;"></p>
						</div>
					</div>
					<div class="modal-footer">
						<button type="button" class="modal-btn modal-btn-secondary" id="shareCancel"><?php echo esc_html__( 'Cancel', 'widrow-ai' ); ?></button>
						<button type="button" class="modal-btn modal-btn-primary" id="shareSend" disabled><?php echo esc_html__( 'Send', 'widrow-ai' ); ?></button>
					</div>
				</div>
			</div>
		</div>

		<!-- Create Tool Modal -->
		<div class="modal-overlay" id="createModal">
			<div class="modal" style="max-width: 480px;" role="dialog" aria-modal="true" aria-labelledby="createModalTitle" tabindex="-1">
				<div class="modal-header">
					<h2 class="modal-title" id="createModalTitle"><?php echo esc_html__( 'Create', 'widrow-ai' ); ?></h2>
					<button type="button" class="modal-close" id="createModalClose" aria-label="<?php echo esc_attr__( 'Close', 'widrow-ai' ); ?>" aria-labelledby="createModalClose createModalTitle">&times;</button>
				</div>
				<div class="modal-body">
					<div class="form-group">
						<label class="form-label"><?php echo esc_html__( 'Type', 'widrow-ai' ); ?></label>
						<select class="form-input" id="createToolType">
							<option value="document_creation"><?php echo esc_html__( 'Document', 'widrow-ai' ); ?></option>
							<option value="spreadsheet_creation"><?php echo esc_html__( 'Spreadsheet', 'widrow-ai' ); ?></option>
							<option value="image_generation"><?php echo esc_html__( 'Image', 'widrow-ai' ); ?></option>
						</select>
					</div>
					<div class="form-group" id="createFormatGroup">
						<label class="form-label"><?php echo esc_html__( 'Format', 'widrow-ai' ); ?></label>
						<select class="form-input" id="createFormat">
							<option value="docx">DOCX</option>
							<option value="pdf">PDF</option>
							<option value="md">Markdown</option>
						</select>
					</div>
					<div class="form-group">
						<label class="form-label"><?php echo esc_html__( 'Title (optional)', 'widrow-ai' ); ?></label>
						<input type="text" class="form-input" id="createTitle" placeholder="<?php echo esc_attr__( 'My Document', 'widrow-ai' ); ?>">
					</div>
					<div class="form-group">
						<label class="form-label"><?php echo esc_html__( 'Instructions', 'widrow-ai' ); ?> <span style="color: var(--share-error-text);">*</span></label>
						<textarea class="form-input" id="createPrompt" rows="4" placeholder="<?php echo esc_attr__( 'Describe what you want to create...', 'widrow-ai' ); ?>"></textarea>
					</div>
					<div class="error-banner" id="createError" style="margin: 0;"></div>
				</div>
				<div class="modal-footer">
					<button type="button" class="modal-btn modal-btn-secondary" id="createCancel"><?php echo esc_html__( 'Cancel', 'widrow-ai' ); ?></button>
					<button type="button" class="modal-btn modal-btn-primary" id="createSubmit"><?php echo esc_html__( 'Create', 'widrow-ai' ); ?></button>
				</div>
			</div>
		</div>
		<!-- The My Documents modal became the #documentsPane page (tweaks item 3, 2026-09-02). -->
		<!-- Connections, Memories and Usage became the #connectionsPane, #memoriesPane
		     and #usagePane pages (C3, v7.8.3). -->
		<!-- The document viewer became the #documentPage page (C4, v7.9.1). -->
		<!-- Email Triage schedule (S4b) - the user's own daily digest settings -->
		<div class="modal-overlay" id="scheduleModal">
			<div class="modal" style="max-width: 480px;" role="dialog" aria-modal="true" aria-labelledby="scheduleTitle" tabindex="-1">
				<div class="modal-header">
					<h2 class="modal-title" id="scheduleTitle"><?php echo esc_html__( 'Scheduled tasks', 'widrow-ai' ); ?></h2>
					<button type="button" class="modal-close" id="scheduleModalClose" aria-label="<?php echo esc_attr__( 'Close', 'widrow-ai' ); ?>" aria-labelledby="scheduleModalClose scheduleTitle">&times;</button>
				</div>
				<div class="modal-body">
					<!-- The task list lives on the #scheduledPane landing page now
					     (Phase 3, D-S7); this modal is the CREATOR/EDITOR only. Two
					     form views, one per task type; Free text is the DEFAULT (D-S2).
					     The type selector sits OUTSIDE both views (2026-09-03) so the
					     choice stays changeable while the popup is open: it used to live
					     inside the free-text view, so picking Email Triage hid the only
					     control that could pick anything else. Creation only (JS). -->
					<div class="form-group" id="taskTypeRow">
						<label class="form-label" for="taskType"><?php echo esc_html__( 'Task type', 'widrow-ai' ); ?></label>
						<select class="form-input" id="taskType">
							<option value="freetext" selected><?php echo esc_html__( 'Custom task - tell Staff AI what to do', 'widrow-ai' ); ?></option>
							<option value="email_triage"><?php echo esc_html__( 'Email Triage - mailbox digest with reply drafts', 'widrow-ai' ); ?></option>
							<!-- W21: offered once Slack is connected (JS). -->
							<option value="slack_notes" id="taskTypeSlackNotes"><?php echo esc_html__( 'Notes to Staff AI - answer what I leave myself in Slack', 'widrow-ai' ); ?></option>
						</select>
					</div>
					<div id="taskFormView" style="display:none;">
						<div class="form-group">
							<label class="form-label" for="taskName"><?php echo esc_html__( 'Name', 'widrow-ai' ); ?></label>
							<input type="text" class="form-input" id="taskName" maxlength="120" placeholder="<?php echo esc_attr__( 'Daily brief', 'widrow-ai' ); ?>">
						</div>
						<div class="form-group">
							<label class="form-label" for="taskInstruction"><?php echo esc_html__( 'What should Staff AI do?', 'widrow-ai' ); ?></label>
							<textarea class="form-input task-instruction" id="taskInstruction" rows="5" placeholder="<?php echo esc_attr__( 'Write my Monday planning checklist: the three questions I should answer before the week starts, and a blank plan I can fill in.', 'widrow-ai' ); ?>"></textarea>
							<p class="form-hint"><?php echo esc_html__( 'The task runs on your own login, with your connected accounts, your documents and your company knowledge, and it reads what you can read. Anything that would send, post or change something is described in the report instead of done. Apps your role grants are not available to scheduled runs.', 'widrow-ai' ); ?></p>
						</div>
						<div class="form-group schedule-toggle-row">
							<label class="share-toggle-label"><input type="checkbox" id="taskEnabled" class="share-transcript-toggle" checked> <span id="taskEnabledLabel"><?php echo esc_html__( 'Run this task on its schedule', 'widrow-ai' ); ?></span></label>
						</div>
						<div class="form-group">
							<label class="form-label" for="taskCadence"><?php echo esc_html__( 'Frequency', 'widrow-ai' ); ?></label>
							<select class="form-input" id="taskCadence">
								<option value="manual"><?php echo esc_html__( 'Manual - only when I press Run now', 'widrow-ai' ); ?></option>
								<option value="hourly"><?php echo esc_html__( 'Hourly', 'widrow-ai' ); ?></option>
								<option value="daily" selected><?php echo esc_html__( 'Daily', 'widrow-ai' ); ?></option>
								<option value="weekdays"><?php echo esc_html__( 'Weekdays - Monday to Friday', 'widrow-ai' ); ?></option>
								<option value="weekly"><?php echo esc_html__( 'Weekly', 'widrow-ai' ); ?></option>
								<option value="once"><?php echo esc_html__( 'Once - at a date and time I choose', 'widrow-ai' ); ?></option>
							</select>
							<p class="form-hint" id="taskCadenceHint" style="display:none;"></p>
						</div>
						<!-- P3-C (D-S9): hidden until the tenant's own model list arrives
						     from /staff-ai/status - the chat switcher's source. No models
						     offered (e.g. provider not configured) = no row, default applies. -->
						<div class="form-group" id="taskModelRow" style="display:none;">
							<label class="form-label" for="taskModel"><?php echo esc_html__( 'Model', 'widrow-ai' ); ?></label>
							<select class="form-input" id="taskModel">
								<option value="" selected><?php echo esc_html__( 'Default model', 'widrow-ai' ); ?></option>
							</select>
							<p class="form-hint"><?php echo esc_html__( 'The model this task runs on. Default model follows your Staff AI setting.', 'widrow-ai' ); ?></p>
						</div>
						<!-- Projects P-C: run the task INSIDE one of the user's projects. Hidden
						     until the user has a project (or the task is already bound). -->
						<div class="form-group" id="taskProjectRow" style="display:none;">
							<label class="form-label" for="taskProject"><?php echo esc_html__( 'Project', 'widrow-ai' ); ?></label>
							<select class="form-input" id="taskProject">
								<option value="" selected><?php echo esc_html__( 'No project', 'widrow-ai' ); ?></option>
							</select>
							<p class="form-hint"><?php echo esc_html__( 'The task runs inside this project: it reads the project\'s instructions, runsheet and session notes, and each run is recorded in the session notes.', 'widrow-ai' ); ?></p>
						</div>
						<div class="form-group" id="taskWeekdayRow" style="display:none;">
							<label class="form-label" for="taskWeekday"><?php echo esc_html__( 'Day of the week', 'widrow-ai' ); ?></label>
							<select class="form-input" id="taskWeekday">
								<option value="0" selected><?php echo esc_html__( 'Monday', 'widrow-ai' ); ?></option>
								<option value="1"><?php echo esc_html__( 'Tuesday', 'widrow-ai' ); ?></option>
								<option value="2"><?php echo esc_html__( 'Wednesday', 'widrow-ai' ); ?></option>
								<option value="3"><?php echo esc_html__( 'Thursday', 'widrow-ai' ); ?></option>
								<option value="4"><?php echo esc_html__( 'Friday', 'widrow-ai' ); ?></option>
								<option value="5"><?php echo esc_html__( 'Saturday', 'widrow-ai' ); ?></option>
								<option value="6"><?php echo esc_html__( 'Sunday', 'widrow-ai' ); ?></option>
							</select>
						</div>
						<!-- Row 9 (§14j): the ONE date a `once` task runs. The JS shows it,
						     floors it at today and turns it read-only once it has run. -->
						<div class="form-group" id="taskDateRow" style="display:none;">
							<label class="form-label" for="taskDate" id="taskDateLabel"><?php echo esc_html__( 'Date', 'widrow-ai' ); ?></label>
							<input type="date" class="form-input" id="taskDate">
						</div>
						<div class="form-group" id="taskTimeRow">
							<label class="form-label" for="taskTime"><?php echo esc_html__( 'Send time', 'widrow-ai' ); ?></label>
							<input type="time" class="form-input" id="taskTime" value="07:00">
						</div>
						<div class="form-group" id="taskTzRow">
							<label class="form-label" for="taskTimezone"><?php echo esc_html__( 'Timezone', 'widrow-ai' ); ?></label>
							<select class="form-input" id="taskTimezone"></select>
						</div>
						<div class="form-group">
							<span class="form-label"><?php echo esc_html__( 'Deliver to', 'widrow-ai' ); ?></span>
							<label class="share-toggle-label schedule-dest-row"><input type="checkbox" id="taskDestEmail" class="share-transcript-toggle" checked> <?php echo esc_html__( 'Email - my own inbox', 'widrow-ai' ); ?></label>
							<label class="share-toggle-label schedule-dest-row" id="taskDestSlackRow"><input type="checkbox" id="taskDestSlack" class="share-transcript-toggle"> <?php echo esc_html__( 'Slack - a direct message, through my own connection', 'widrow-ai' ); ?></label>
							<label class="share-toggle-label schedule-dest-row" id="taskDestTeamsRow"><input type="checkbox" id="taskDestTeams" class="share-transcript-toggle"> <?php echo esc_html__( 'Teams - a chat message, through my own connection', 'widrow-ai' ); ?></label>
							<?php /* A LABEL, not an explanation: which inbox "Email" actually means. It is hidden with the Email destination (JS), never stated for a run that will not be emailed. The Ask entry beside it always shows. */ ?>
							<p class="schedule-results-note">
								<span id="taskResultsLabel"><?php /* translators: %s: the WordPress account email a run's output is sent to. */ printf( esc_html__( 'Results go to: %s', 'widrow-ai' ), esc_html( $user->user_email ) ); ?></span>
								<button type="button" class="schedule-results-ask"><?php echo esc_html__( 'Where do results go? Ask your assistant', 'widrow-ai' ); ?></button>
							</p>
						</div>
						<div class="schedule-status" id="taskStatus"></div>
					</div>
					<!-- W21: Notes to Staff AI. DEF sets the name and what it does; the form is on/off and how often. -->
					<div id="notesFormView" style="display:none;">
						<p class="form-hint" id="notesHint"></p>
						<div class="form-group schedule-toggle-row">
							<label class="share-toggle-label"><input type="checkbox" id="notesEnabled" class="share-transcript-toggle" checked> <?php echo esc_html__( 'Answer my notes on this schedule', 'widrow-ai' ); ?></label>
						</div>
						<div class="form-group">
							<label class="form-label" for="notesCadence"><?php echo esc_html__( 'Frequency', 'widrow-ai' ); ?></label>
							<select class="form-input" id="notesCadence">
								<option value="hourly" selected><?php echo esc_html__( 'Hourly', 'widrow-ai' ); ?></option>
								<option value="daily"><?php echo esc_html__( 'Daily', 'widrow-ai' ); ?></option>
							</select>
						</div>
						<div class="schedule-status" id="notesStatus"></div>
					</div>
					<div id="scheduleFormView" style="display:none;">
					<p class="schedule-intro"><?php echo esc_html__( 'Once a day, Staff AI can read your mailbox, stage reply drafts in your Drafts folder, and send you a digest of what needs your attention. Only you can turn this on, and only for your own mailbox.', 'widrow-ai' ); ?></p>
					<div class="form-group schedule-toggle-row">
						<label class="share-toggle-label"><input type="checkbox" id="scheduleEnabled" class="share-transcript-toggle"> <?php echo esc_html__( 'Send me a daily inbox digest', 'widrow-ai' ); ?></label>
					</div>
					<!-- Phase 4a (§5): the mailbox this digest reads, bound at save.
					     Hidden until the user's own connections load; no connections
					     (or an unreadable list) leaves the stored binding untouched. -->
					<div class="form-group" id="scheduleMailboxRow" style="display:none;">
						<label class="form-label" for="scheduleMailbox"><?php echo esc_html__( 'Mailbox', 'widrow-ai' ); ?></label>
						<select class="form-input" id="scheduleMailbox"></select>
						<p class="form-hint"><?php echo esc_html__( 'The mailbox this digest reads. Staff AI reads exactly this connection - connecting another account later never silently changes it.', 'widrow-ai' ); ?></p>
					</div>
					<div class="form-group">
						<label class="form-label" for="scheduleTime"><?php echo esc_html__( 'Send time', 'widrow-ai' ); ?></label>
						<input type="time" class="form-input" id="scheduleTime" value="07:00">
					</div>
					<div class="form-group">
						<label class="form-label" for="scheduleTimezone"><?php echo esc_html__( 'Timezone', 'widrow-ai' ); ?></label>
						<select class="form-input" id="scheduleTimezone"></select>
					</div>
					<div class="form-group">
						<span class="form-label"><?php echo esc_html__( 'Deliver to', 'widrow-ai' ); ?></span>
						<label class="share-toggle-label schedule-dest-row"><input type="checkbox" id="scheduleDestEmail" class="share-transcript-toggle" checked> <?php echo esc_html__( 'Email - my own inbox', 'widrow-ai' ); ?></label>
						<label class="share-toggle-label schedule-dest-row" id="scheduleDestSlackRow"><input type="checkbox" id="scheduleDestSlack" class="share-transcript-toggle"> <?php echo esc_html__( 'Slack - a direct message, through my own connection', 'widrow-ai' ); ?></label>
						<label class="share-toggle-label schedule-dest-row" id="scheduleDestTeamsRow"><input type="checkbox" id="scheduleDestTeams" class="share-transcript-toggle"> <?php echo esc_html__( 'Teams - a chat message, through my own connection', 'widrow-ai' ); ?></label>
						<p class="schedule-results-note">
							<span id="scheduleResultsLabel"><?php /* translators: %s: the WordPress account email a run's output is sent to. */ printf( esc_html__( 'Results go to: %s', 'widrow-ai' ), esc_html( $user->user_email ) ); ?></span>
							<button type="button" class="schedule-results-ask"><?php echo esc_html__( 'Where do results go? Ask your assistant', 'widrow-ai' ); ?></button>
						</p>
					</div>
					<!-- 6-A (runsheet §14i item 5): the correspondent context brief. The
					     CRM half has no switch - it is 2-4 record reads; this half searches
					     90 days per drafted message, so it is the half that carries a
					     cost/latency choice. DEFAULT ON: absent means on, everywhere. -->
					<div class="form-group">
						<span class="form-label"><?php echo esc_html__( 'When drafting a reply', 'widrow-ai' ); ?></span>
						<label class="share-toggle-label schedule-dest-row"><input type="checkbox" id="scheduleSearchCorrespondent" class="share-transcript-toggle" checked> <?php echo esc_html__( 'Read this sender\'s own emails from the last 90 days', 'widrow-ai' ); ?></label>
						<p class="form-hint"><?php echo esc_html__( 'Staff AI searches only the exact address that wrote to you, never the rest of your mailbox. Turn this off for faster, cheaper runs - drafts are then written from the message itself, plus that person\'s record in your CRM if one is connected.', 'widrow-ai' ); ?></p>
					</div>
					<div class="schedule-status" id="scheduleStatus"></div>
					</div>
				</div>
				<div class="modal-footer">
					<button type="button" class="modal-btn modal-btn-secondary" id="scheduleClose"><?php echo esc_html__( 'Close', 'widrow-ai' ); ?></button>
					<button type="button" class="modal-btn modal-btn-primary" id="scheduleSave" style="display:none;"><?php echo esc_html__( 'Save schedule', 'widrow-ai' ); ?></button>
				</div>
			</div>
		</div>
	</div>

	<script>
	var StaffAIConfig = {
		channel: <?php echo wp_json_encode( $channel ); ?>,
		userId: <?php echo wp_json_encode( (string) $user->ID ); ?>,
		userEmail: <?php echo wp_json_encode( $user->user_email ); ?>,
		apiBase: <?php echo wp_json_encode( $api_base ); ?>,
		nonce: <?php echo wp_json_encode( $nonce ); ?>,
		siteTimezone: <?php echo wp_json_encode( wp_timezone_string() ); ?>,
		// C3b: the version this page was SERVED with — for the installed app, which keeps
		// a page process alive for days, that is the version it is actually RUNNING.
		version: <?php echo wp_json_encode( WIDROW_AI_VERSION ); ?>,
		homeUrl: <?php echo wp_json_encode( home_url( '/' ) ); ?>,
		// Artifacts A-3 (D-A7): a share link opens on the DEFHO origin this site is
		// connected to, never on this site — `{shareOrigin}/a/{token}`. This is the
		// same value every other DEFHO address the plugin builds comes from (the
		// OAuth consent redirect, Settings → Open Tenant Portal): the DEF_DEFHO_URL
		// constant a partner-hosted site sets, else the apex. `widrow_ai_oauth_defho_url`
		// is written FROM this function at connect and read only as a connected flag,
		// so it carries nothing this does not. Built HERE, never in the browser: the
		// console must not hold a host of its own to fall back to.
		shareOrigin: <?php echo wp_json_encode( Widrow_AI_OAuth::get_defho_url() ); ?>,
		chatStreamUrl: <?php echo wp_json_encode( rest_url( WIDROW_AI_API_NAME_SPACE . '/staff-ai/chat/stream' ) ); ?>,
		streamTokenUrl: <?php echo wp_json_encode( rest_url( WIDROW_AI_API_NAME_SPACE . '/chat/stream-token' ) ); ?>,
		statusUrl: <?php echo wp_json_encode( rest_url( WIDROW_AI_API_NAME_SPACE . '/staff-ai/status' ) ); ?>,
		// 8.7.6: WordPress's own fresh-nonce endpoint, the one wp.apiFetch refreshes from.
		nonceUrl: <?php echo wp_json_encode( admin_url( 'admin-ajax.php?action=rest-nonce' ) ); ?>,
		userName: <?php echo wp_json_encode( $first_name ); ?>,
		tips: <?php
			$tips = array(
				__( 'Did you know? I can summarise documents or extract information from uploaded files.', 'widrow-ai' ),
				__( 'Did you know? You can drag and drop files directly into the chat to share them with me.', 'widrow-ai' ),
				__( 'Did you know? I can create professional documents in Word, PDF, or Markdown format.', 'widrow-ai' ),
				__( 'Did you know? I can generate spreadsheets from data you describe or provide.', 'widrow-ai' ),
				__( 'Did you know? I can generate images and diagrams from your descriptions.', 'widrow-ai' ),
				__( 'Did you know? I can help you brainstorm ideas, strategies, or solutions.', 'widrow-ai' ),
				__( 'Did you know? I can help write or review code and technical documentation.', 'widrow-ai' ),
				__( 'Did you know? I remember your preferences and project context across conversations.', 'widrow-ai' ),
				__( 'Did you know? I can search the knowledge base to find answers for you.', 'widrow-ai' ),
				__( 'Did you know? You can share any conversation with your team via email using the Share button.', 'widrow-ai' ),
				__( 'Did you know? I can help structure processes, workflows, and frameworks.', 'widrow-ai' ),
				__( 'Did you know? I can draft reports, policies, memos, and proposals.', 'widrow-ai' ),
				__( 'Did you know? If I can\'t help, I\'ll offer to hand the conversation off to a colleague.', 'widrow-ai' ),
			);
			if ( $woo_active ) {
				$tips[] = __( 'Did you know? I can search products and look up details for you.', 'widrow-ai' );
				$tips[] = __( 'Did you know? I can look up customer orders and check order status.', 'widrow-ai' );
			}
			if ( $is_manager ) {
				$tips[] = __( 'Did you know? I can access management-level documents and guidance.', 'widrow-ai' );
				$tips[] = __( 'Did you know? I can help with planning, decision-making, and management-level analysis.', 'widrow-ai' );
			}
			echo wp_json_encode( $tips );
		?>,
		upload: {
			allowedExtensions: <?php echo wp_json_encode( array(
				'.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg',
				'.pdf', '.txt', '.md', '.csv', '.docx', '.xlsx',
			) ); ?>
		},
		i18n: {
			failedToConnect: <?php echo wp_json_encode( __( 'Failed to connect to backend service.', 'widrow-ai' ) ); ?>,
			checkStatus: <?php echo wp_json_encode( __( 'Check /wp-json/a3-ai/v1/staff-ai/status for diagnostics.', 'widrow-ai' ) ); ?>,
			newConversation: <?php echo wp_json_encode( __( 'New conversation', 'widrow-ai' ) ); ?>,
			failedToLoad: <?php echo wp_json_encode( __( 'Failed to load conversation.', 'widrow-ai' ) ); ?>,
			sharedWith: <?php echo wp_json_encode( __( 'Shared with', 'widrow-ai' ) ); ?>,
			shareFailed: <?php echo wp_json_encode( __( 'Share failed', 'widrow-ai' ) ); ?>,
			internalHandoff: <?php echo wp_json_encode( __( 'Internal Handoff Suggested', 'widrow-ai' ) ); ?>,
			shareHint: <?php echo wp_json_encode( __( 'Use the Share button to hand off this conversation to another team member.', 'widrow-ai' ) ); ?>,
			download: <?php echo wp_json_encode( __( 'Download', 'widrow-ai' ) ); ?>,
			file: <?php echo wp_json_encode( __( 'File', 'widrow-ai' ) ); ?>,
			failedToSend: <?php echo wp_json_encode( __( 'Failed to send message. Please try again.', 'widrow-ai' ) ); ?>,
			allRecipientsSelected: <?php echo wp_json_encode( __( 'All recipients selected', 'widrow-ai' ) ); ?>,
			failedToPrepareShare: <?php echo wp_json_encode( __( 'Failed to prepare share form.', 'widrow-ai' ) ); ?>,
			failedToSendShare: <?php echo wp_json_encode( __( 'Failed to send share email.', 'widrow-ai' ) ); ?>,
			shareAttachLimit: <?php echo wp_json_encode( __( 'Selected documents exceed the 15MB attachment limit.', 'widrow-ai' ) ); ?>,
			instructionsRequired: <?php echo wp_json_encode( __( 'Instructions are required.', 'widrow-ai' ) ); ?>,
			dropFilesHere: <?php echo wp_json_encode( __( 'Drop files here', 'widrow-ai' ) ); ?>,
			attachFile: <?php echo wp_json_encode( __( 'Attach file', 'widrow-ai' ) ); ?>,
			unsupportedType: <?php echo wp_json_encode( __( 'Unsupported file type', 'widrow-ai' ) ); ?>,
			retrySuffix: <?php /* translators: %d: seconds until the rate limit window reopens. */ echo wp_json_encode( __( '(retry in %ds)', 'widrow-ai' ) ); ?>,
			uploadFailed: <?php echo wp_json_encode( __( 'Upload failed', 'widrow-ai' ) ); ?>,
			uploadReadFailed: <?php echo wp_json_encode( __( 'Could not read the file. Please remove it, re-select it and try again.', 'widrow-ai' ) ); ?>,
			sessionExpired: <?php echo wp_json_encode( __( 'Your session has expired. Reload the page and sign in again.', 'widrow-ai' ) ); ?>,
			reloadPage: <?php echo wp_json_encode( __( 'Reload', 'widrow-ai' ) ); ?>,
			stillWorking: <?php echo wp_json_encode( __( 'Your assistant is still working on this — reopen the chat in a minute to see the reply.', 'widrow-ai' ) ); ?>,
			reconnecting: <?php echo wp_json_encode( __( 'Reconnecting…', 'widrow-ai' ) ); ?>,
			sendMessage: <?php echo wp_json_encode( __( 'Send message', 'widrow-ai' ) ); ?>,
			stop: <?php echo wp_json_encode( __( 'Stop', 'widrow-ai' ) ); ?>,
			stopping: <?php echo wp_json_encode( __( 'Stopping…', 'widrow-ai' ) ); ?>,
			stopFailed: <?php echo wp_json_encode( __( "Couldn't stop the reply. Try again.", 'widrow-ai' ) ); ?>,
			stopped: <?php echo wp_json_encode( __( 'Stopped', 'widrow-ai' ) ); ?>,
			noConversations: <?php echo wp_json_encode( __( 'No conversations yet', 'widrow-ai' ) ); ?>,
			conversationsFailed: <?php echo wp_json_encode( __( 'Your conversations could not be loaded.', 'widrow-ai' ) ); ?>,
			retry: <?php echo wp_json_encode( __( 'Retry', 'widrow-ai' ) ); ?>,
			assistantStopped: <?php echo wp_json_encode( __( 'The assistant stopped before finishing. Please try again.', 'widrow-ai' ) ); ?>,
			micStart: <?php echo wp_json_encode( __( 'Dictate', 'widrow-ai' ) ); ?>,
			micStop: <?php echo wp_json_encode( __( 'Stop dictating', 'widrow-ai' ) ); ?>,
			micDenied: <?php echo wp_json_encode( __( 'The microphone is blocked for this site in your browser. Allow it in the site permissions (the icon beside the address bar) and try again.', 'widrow-ai' ) ); ?>,
			micNotFound: <?php echo wp_json_encode( __( 'No microphone was found on this device.', 'widrow-ai' ) ); ?>,
			micFailed: <?php echo wp_json_encode( __( "The microphone couldn't start (%e).", 'widrow-ai' ) ); ?>,
			micBlockedBySite: <?php echo wp_json_encode( __( "This site's security settings block the microphone for every visitor (Permissions-Policy). The site admin needs to allow it for this site.", 'widrow-ai' ) ); ?>,
			nothingHeard: <?php echo wp_json_encode( __( 'Nothing was heard. Try again a little closer to the microphone.', 'widrow-ai' ) ); ?>,
			transcribeFailed: <?php echo wp_json_encode( __( 'That recording could not be transcribed. Please try again.', 'widrow-ai' ) ); ?>,
			tapToSend: <?php echo wp_json_encode( __( 'Tap to send', 'widrow-ai' ) ); ?>,
			listening: <?php echo wp_json_encode( __( 'Listening… pause when you\'re done, or tap to send', 'widrow-ai' ) ); ?>,
			transcribing: <?php echo wp_json_encode( __( 'Transcribing…', 'widrow-ai' ) ); ?>,
			answering: <?php echo wp_json_encode( __( '%s is answering · tap to end', 'widrow-ai' ) ); ?>,
			assistant: <?php echo wp_json_encode( __( 'Your assistant', 'widrow-ai' ) ); ?>,
			voiceNeedsStreaming: <?php echo wp_json_encode( __( 'Voice needs a browser that can stream replies.', 'widrow-ai' ) ); ?>,
			tapToSpeakAgain: <?php echo wp_json_encode( __( 'Tap the mic to speak again.', 'widrow-ai' ) ); ?>,
			micClosedIdle: <?php echo wp_json_encode( __( 'The mic closed — tap it to speak again.', 'widrow-ai' ) ); ?>,
			voiceStopPhrases: <?php /* translators: comma-separated phrases that END a hands-free conversation when spoken alone; the assistant's name may lead any of them ("Sue, stop"). */ echo wp_json_encode( __( "stop, that's all, thanks that's all", 'widrow-ai' ) ); ?>,
			voiceStopped: <?php echo wp_json_encode( __( 'Conversation ended.', 'widrow-ai' ) ); ?>,
			talking: <?php echo wp_json_encode( __( 'Speak, or type. Tap the button to end.', 'widrow-ai' ) ); ?>,
			talkNotUnderstood: <?php echo wp_json_encode( __( "I couldn't make that out. You can type your message below instead.", 'widrow-ai' ) ); ?>,
			talkTimeLimit: <?php echo wp_json_encode( __( 'The conversation reached its time limit. Tap the button to start a new one.', 'widrow-ai' ) ); ?>,
			talkUnavailable: <?php echo wp_json_encode( __( 'Voice conversation is unavailable right now. Tap the button to talk.', 'widrow-ai' ) ); ?>,
			talkBusy: <?php echo wp_json_encode( __( 'Voice conversation is busy right now, so the button starts the usual voice.', 'widrow-ai' ) ); ?>,
			talkStopped: <?php echo wp_json_encode( __( 'Voice stopped unexpectedly. Tap the button to start again.', 'widrow-ai' ) ); ?>,
			voiceUnavailable: <?php echo wp_json_encode( __( "Voice isn't available right now. You can type your message below instead.", 'widrow-ai' ) ); ?>,
			talkingMic: <?php echo wp_json_encode( __( 'Speak, or type — tap the mic to end', 'widrow-ai' ) ); ?>,
			startVoice: <?php echo wp_json_encode( __( 'Start voice', 'widrow-ai' ) ); ?>,
			tapToSpeakAgainButton: <?php echo wp_json_encode( __( 'Tap the button to speak again.', 'widrow-ai' ) ); ?>,
			micClosedIdleButton: <?php echo wp_json_encode( __( 'The mic closed. Tap the button to speak again.', 'widrow-ai' ) ); ?>,
			endVoice: <?php echo wp_json_encode( __( 'End voice', 'widrow-ai' ) ); ?>,
			voiceLogEmpty: <?php echo wp_json_encode( __( 'No voice events yet.', 'widrow-ai' ) ); ?>,
			voicePlaybackFailed: <?php echo wp_json_encode( __( "Couldn't play %s's voice on this device (%e).", 'widrow-ai' ) ); ?>,
			spoken: <?php echo wp_json_encode( __( 'Spoken', 'widrow-ai' ) ); ?>,
			removeFailedFiles: <?php echo wp_json_encode( __( 'Some files failed to upload. Remove failed files and try again.', 'widrow-ai' ) ); ?>,
			analyzingFiles: <?php echo wp_json_encode( __( 'Analyzing files...', 'widrow-ai' ) ); ?>,
			documentsLoading: <?php echo wp_json_encode( __( 'Loading your documents…', 'widrow-ai' ) ); ?>,
			documentsEmpty: <?php echo wp_json_encode( __( 'No documents yet.', 'widrow-ai' ) ); ?>,
			documentsAsk: <?php echo wp_json_encode( __( 'Ask your assistant to create a document', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the assistant's name, e.g. Sue. */ ?>
			documentsAskNamed: <?php echo wp_json_encode( __( 'Ask %s to create a document', 'widrow-ai' ) ); ?>,
			documentsAskPrompt: <?php echo wp_json_encode( __( 'Create a document for me — ask me what it should cover, then write it and save it to my documents.', 'widrow-ai' ) ); ?>,
			documentsLoadFailed: <?php echo wp_json_encode( __( 'Could not load your documents.', 'widrow-ai' ) ); ?>,
			documentsDelete: <?php echo wp_json_encode( __( 'Delete', 'widrow-ai' ) ); ?>,
			documentsConfirmDelete: <?php /* translators: %s: document title. */ echo wp_json_encode( __( 'Delete "%s"? This permanently removes it from your library.', 'widrow-ai' ) ); ?>,
			documentsDeleteFailed: <?php echo wp_json_encode( __( 'Could not delete the document.', 'widrow-ai' ) ); ?>,
			documentsNoMatches: <?php echo wp_json_encode( __( 'No documents match your search.', 'widrow-ai' ) ); ?>,
			memoriesLoading: <?php echo wp_json_encode( __( 'Loading what Staff AI remembers…', 'widrow-ai' ) ); ?>,
			memoriesEmpty: <?php echo wp_json_encode( __( 'Staff AI has not noted anything about you yet. Bringing memories from another assistant? Paste them into a chat and ask Staff AI to sort them.', 'widrow-ai' ) ); ?>,
			memoriesLoadFailed: <?php echo wp_json_encode( __( 'Could not load what Staff AI remembers. Nothing has been forgotten — try again in a moment.', 'widrow-ai' ) ); ?>,
			memoriesDelete: <?php echo wp_json_encode( __( 'Delete', 'widrow-ai' ) ); ?>,
			memoriesConfirmDelete: <?php /* translators: %s: the remembered fact. */ echo wp_json_encode( __( 'Delete "%s"? It is removed now, but can be noted again from conversations you still have.', 'widrow-ai' ) ); ?>,
			memoriesDeleteFailed: <?php echo wp_json_encode( __( 'Could not delete that memory.', 'widrow-ai' ) ); ?>,
			memoriesAsk: <?php echo wp_json_encode( __( 'Ask how Memories work', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the assistant's name. */ ?>
			memoriesAskNamed: <?php echo wp_json_encode( __( 'Ask %s how Memories work', 'widrow-ai' ) ); ?>,
			memoriesAskPrompt: <?php echo wp_json_encode( __( 'What do you remember about me, how do you decide what to note, and how do I stop something coming back after I delete it?', 'widrow-ai' ) ); ?>,
			memoryCategoryRole: <?php echo wp_json_encode( __( 'Your role', 'widrow-ai' ) ); ?>,
			memoryCategoryPreferences: <?php echo wp_json_encode( __( 'Preference', 'widrow-ai' ) ); ?>,
			memoryCategoryProjects: <?php echo wp_json_encode( __( 'Project', 'widrow-ai' ) ); ?>,
			memoryCategoryHabits: <?php echo wp_json_encode( __( 'How you work', 'widrow-ai' ) ); ?>,
			memoryCategoryContext: <?php echo wp_json_encode( __( 'Background', 'widrow-ai' ) ); ?>,
			usageLoading: <?php echo wp_json_encode( __( 'Loading your usage…', 'widrow-ai' ) ); ?>,
			usageLoadFailed: <?php echo wp_json_encode( __( 'Could not load your usage. Nothing has changed — try again in a moment.', 'widrow-ai' ) ); ?>,
			usageEmpty: <?php echo wp_json_encode( __( 'No usage yet this week.', 'widrow-ai' ) ); ?>,
			usageResets: <?php /* translators: %s: date and time the weekly limit resets, in the reader's local time. */ echo wp_json_encode( __( 'Resets %s', 'widrow-ai' ) ); ?>,
			usageAllModels: <?php echo wp_json_encode( __( 'All models', 'widrow-ai' ) ); ?>,
			usageNoBudget: <?php echo wp_json_encode( __( 'no budget — unlimited', 'widrow-ai' ) ); ?>,
			usageBudgetChecking: <?php echo wp_json_encode( __( 'checking…', 'widrow-ai' ) ); ?>,
			usageOfBudget: <?php /* translators: %s: percentage of the weekly budget used. */ echo wp_json_encode( __( '%s of your weekly budget', 'widrow-ai' ) ); ?>,
			usageShareOfUsage: <?php /* translators: %s: percentage of this week's tokens spent on one model. */ echo wp_json_encode( __( '%s of your usage', 'widrow-ai' ) ); ?>,
			usageTokens: <?php /* translators: %s: formatted token count. */ echo wp_json_encode( __( '%s tokens', 'widrow-ai' ) ); ?>,
			usageAsk: <?php echo wp_json_encode( __( 'Ask how Usage works', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the assistant's name. */ ?>
			usageAskNamed: <?php echo wp_json_encode( __( 'Ask %s how Usage works', 'widrow-ai' ) ); ?>,
			usageAskPrompt: <?php echo wp_json_encode( __( 'Explain my weekly limits — what counts toward the budget, what the two bars are telling me, and how I can get more done inside it.', 'widrow-ai' ) ); ?>,
			scheduleLoading: <?php echo wp_json_encode( __( 'Loading your schedule…', 'widrow-ai' ) ); ?>,
			scheduleLoadFailed: <?php echo wp_json_encode( __( 'Could not load your triage schedule. Nothing has changed - try again in a moment.', 'widrow-ai' ) ); ?>,
			scheduleSaving: <?php echo wp_json_encode( __( 'Saving…', 'widrow-ai' ) ); ?>,
			scheduleSaved: <?php echo wp_json_encode( __( 'Saved. Your digest follows this schedule from its next send time.', 'widrow-ai' ) ); ?>,
			scheduleSaveFailed: <?php echo wp_json_encode( __( 'Could not save your triage schedule. Your previous settings are unchanged.', 'widrow-ai' ) ); ?>,
			scheduleNeedDestination: <?php echo wp_json_encode( __( 'Pick at least one destination for your digest.', 'widrow-ai' ) ); ?>,
			scheduleRunning: <?php echo wp_json_encode( __( 'Asking for a run…', 'widrow-ai' ) ); ?>,
			scheduleRunQueued: <?php echo wp_json_encode( __( 'Triage will run shortly. Your digest arrives the same way your daily one does.', 'widrow-ai' ) ); ?>,
			scheduleRunFailed: <?php echo wp_json_encode( __( 'Could not start a triage run. Your schedule is unchanged - try again in a moment.', 'widrow-ai' ) ); ?>,
			scheduleEditTitle: <?php echo wp_json_encode( __( 'Email triage schedule', 'widrow-ai' ) ); ?>,
			taskTriageName: <?php echo wp_json_encode( __( 'Email Triage', 'widrow-ai' ) ); ?>,
			taskTriageDesc: <?php echo wp_json_encode( __( 'Reads your mailbox, drafts routine replies, and sends you a digest of what needs attention.', 'widrow-ai' ) ); ?>,
			/* translators: %s is a time of day, e.g. 7:00 AM */
			taskEveryDay: <?php echo wp_json_encode( __( 'Every day at ~%s', 'widrow-ai' ) ); ?>,
			/* translators: %s is minutes past the hour, e.g. 30 */
			taskEveryHour: <?php echo wp_json_encode( __( 'Every hour at ~:%s', 'widrow-ai' ) ); ?>,
			/* translators: %s is a time of day, e.g. 7:00 AM */
			taskWeekdaysAt: <?php echo wp_json_encode( __( 'Weekdays at ~%s', 'widrow-ai' ) ); ?>,
			/* translators: %1$s is a weekday name, %2$s is a time of day */
			taskWeeklyAt: <?php echo wp_json_encode( __( 'Every %1$s at ~%2$s', 'widrow-ai' ) ); ?>,
			taskManualOnly: <?php echo wp_json_encode( __( 'Runs when you press Run now', 'widrow-ai' ) ); ?>,
			/* translators: %1$s is a date, %2$s is a time of day, %3$s is a timezone name */
			taskOnceAt: <?php echo wp_json_encode( __( 'Once on %1$s at %2$s (%3$s)', 'widrow-ai' ) ); ?>,
			/* translators: %1$s is a date, %2$s is a time of day */
			taskRanOnceAt: <?php echo wp_json_encode( __( 'Ran once at %1$s %2$s', 'widrow-ai' ) ); ?>,
			taskHintOnce: <?php echo wp_json_encode( __( 'Runs once, at the date and time you choose, and then stops.', 'widrow-ai' ) ); ?>,
			taskNeedDate: <?php echo wp_json_encode( __( 'Pick the date this task runs.', 'widrow-ai' ) ); ?>,
			taskDateLabel: <?php echo wp_json_encode( __( 'Date', 'widrow-ai' ) ); ?>,
			taskRanOnceLabel: <?php echo wp_json_encode( __( 'Ran once at', 'widrow-ai' ) ); ?>,
			taskHintManual: <?php echo wp_json_encode( __( 'This task never runs on a schedule. Use its Run now button whenever you want it.', 'widrow-ai' ) ); ?>,
			taskEnabledLabel: <?php echo wp_json_encode( __( 'Run this task on its schedule', 'widrow-ai' ) ); ?>,
			taskEnabledManualLabel: <?php echo wp_json_encode( __( 'Task is active - Run now only works while this is on', 'widrow-ai' ) ); ?>,
			taskHintHourly: <?php echo wp_json_encode( __( 'Runs every hour, at the send time\'s minutes past the hour.', 'widrow-ai' ) ); ?>,
			/* translators: %s is the assistant's name, e.g. Sue */
			notesHint: <?php echo wp_json_encode( __( 'Start a message to yourself in Slack with "%s," — the answer appears in its thread on the next run. Anything that would send, post or change something is described for you to do.', 'widrow-ai' ) ); ?>,
			notesFormTitle: <?php echo wp_json_encode( __( 'Notes to Staff AI', 'widrow-ai' ) ); ?>,
			taskHintWeekdays: <?php echo wp_json_encode( __( 'Runs Monday to Friday at the send time.', 'widrow-ai' ) ); ?>,
			taskHintWeekly: <?php echo wp_json_encode( __( 'Runs once a week, on the day you choose.', 'widrow-ai' ) ); ?>,
			taskPaused: <?php echo wp_json_encode( __( 'Not scheduled', 'widrow-ai' ) ); ?>,
			/* translators: %s is a date */
			taskPausedUntil: <?php echo wp_json_encode( __( 'Paused — runs again from %s', 'widrow-ai' ) ); ?>,
			taskSkipsNext: <?php echo wp_json_encode( __( 'Skips its next run', 'widrow-ai' ) ); ?>,
			taskSkipNext: <?php echo wp_json_encode( __( 'Skip the next run', 'widrow-ai' ) ); ?>,
			taskUnskipNext: <?php echo wp_json_encode( __( "Don't skip the next run", 'widrow-ai' ) ); ?>,
			taskPauseUntil: <?php echo wp_json_encode( __( 'Pause until…', 'widrow-ai' ) ); ?>,
			taskResumeNow: <?php echo wp_json_encode( __( 'Resume now', 'widrow-ai' ) ); ?>,
			taskPausePrompt: <?php echo wp_json_encode( __( 'Pause until which date? The task runs again from that date by itself.', 'widrow-ai' ) ); ?>,
			taskPauseOk: <?php echo wp_json_encode( __( 'OK', 'widrow-ai' ) ); ?>,
			/* translators: %s is a run outcome, e.g. Succeeded */
			taskLastRun: <?php echo wp_json_encode( __( 'Last run: %s', 'widrow-ai' ) ); ?>,
			runStatusRunning: <?php echo wp_json_encode( __( 'Running', 'widrow-ai' ) ); ?>,
			runStatusSucceeded: <?php echo wp_json_encode( __( 'Succeeded', 'widrow-ai' ) ); ?>,
			runStatusNothing: <?php echo wp_json_encode( __( 'Nothing to do', 'widrow-ai' ) ); ?>,
			runStatusFailed: <?php echo wp_json_encode( __( 'Failed', 'widrow-ai' ) ); ?>,
			runStatusSkipped: <?php echo wp_json_encode( __( 'Skipped', 'widrow-ai' ) ); ?>,
			runStatusExpired: <?php echo wp_json_encode( __( 'Did not finish', 'widrow-ai' ) ); ?>,
			taskRunNow: <?php echo wp_json_encode( __( 'Run now', 'widrow-ai' ) ); ?>,
			taskEdit: <?php echo wp_json_encode( __( 'Edit', 'widrow-ai' ) ); ?>,
			taskDelete: <?php echo wp_json_encode( __( 'Remove', 'widrow-ai' ) ); ?>,
			taskManage: <?php echo wp_json_encode( __( 'Manage task', 'widrow-ai' ) ); ?>,
			taskDeleteConfirm: <?php echo wp_json_encode( __( 'Remove Email Triage? Your mailbox stays connected.', 'widrow-ai' ) ); ?>,
			taskDeleting: <?php echo wp_json_encode( __( 'Removing…', 'widrow-ai' ) ); ?>,
			taskDeleted: <?php echo wp_json_encode( __( 'Email Triage removed. Nothing is scheduled for you now.', 'widrow-ai' ) ); ?>,
			taskDeleteFailed: <?php echo wp_json_encode( __( 'Could not remove your Email Triage setup. Nothing has changed - try again in a moment.', 'widrow-ai' ) ); ?>,
			taskFormTitleNew: <?php echo wp_json_encode( __( 'New scheduled task', 'widrow-ai' ) ); ?>,
			taskFormTitleEdit: <?php echo wp_json_encode( __( 'Edit scheduled task', 'widrow-ai' ) ); ?>,
			tasksLoadFailed: <?php echo wp_json_encode( __( 'Could not load your scheduled tasks. Nothing has changed - try again in a moment.', 'widrow-ai' ) ); ?>,
			taskNeedName: <?php echo wp_json_encode( __( 'Give the task a name.', 'widrow-ai' ) ); ?>,
			taskNeedInstruction: <?php echo wp_json_encode( __( 'Tell Staff AI what the task should do.', 'widrow-ai' ) ); ?>,
			taskSaved: <?php echo wp_json_encode( __( 'Saved. Your task follows its schedule from the next send time.', 'widrow-ai' ) ); ?>,
			taskSavedManual: <?php echo wp_json_encode( __( 'Saved. Run it any time with its Run now button.', 'widrow-ai' ) ); ?>,
			taskSaveFailed: <?php echo wp_json_encode( __( 'Could not save your task. Nothing has changed - try again in a moment.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the task's name. */ ?>
			taskConfirmDeleteNamed: <?php echo wp_json_encode( __( 'Remove "%s"? Its schedule stops now; past run history is kept.', 'widrow-ai' ) ); ?>,
			taskDeletedNamed: <?php echo wp_json_encode( __( 'Task removed. Its schedule has stopped.', 'widrow-ai' ) ); ?>,
			taskRunQueued: <?php echo wp_json_encode( __( 'The task will run shortly. Its output arrives at the destinations you chose.', 'widrow-ai' ) ); ?>,
			taskRunFailed: <?php echo wp_json_encode( __( 'Could not start the task. Its schedule is unchanged - try again in a moment.', 'widrow-ai' ) ); ?>,
			taskRemoveFailed: <?php echo wp_json_encode( __( 'Could not remove your task. Nothing has changed - try again in a moment.', 'widrow-ai' ) ); ?>,
			taskRunQueuedCard: <?php echo wp_json_encode( __( 'Queued — starts on the next run cycle', 'widrow-ai' ) ); ?>,
			taskRunRunningNow: <?php echo wp_json_encode( __( 'Running now…', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the WordPress account email a run's output is sent to. */ ?>
			runStatusSentTo: <?php echo wp_json_encode( __( 'Sent to %s', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the WordPress account email a run's output is on its way to. */ ?>
			runStatusDeliveringTo: <?php echo wp_json_encode( __( 'Delivering to %s…', 'widrow-ai' ) ); ?>,
			taskDiscardForAsk: <?php echo wp_json_encode( __( 'Leave this task and open a chat? What you have typed here is not kept.', 'widrow-ai' ) ); ?>,
			scheduleResultsAsk: <?php echo wp_json_encode( __( 'Where do results go? Ask your assistant', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the assistant's name, e.g. Sue. */ ?>
			scheduleResultsAskNamed: <?php echo wp_json_encode( __( 'Where do results go? Ask %s', 'widrow-ai' ) ); ?>,
			scheduleResultsAskPrompt: <?php echo wp_json_encode( __( 'Where do the results of my scheduled tasks go, and how do I change it?', 'widrow-ai' ) ); ?>,
			projectsAsk: <?php echo wp_json_encode( __( 'Ask how Projects work', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the assistant's name, e.g. Sue. */ ?>
			projectsAskNamed: <?php echo wp_json_encode( __( 'Ask %s how Projects work', 'widrow-ai' ) ); ?>,
			projectsAskPrompt: <?php echo wp_json_encode( __( 'Walk me through creating and managing a Project, step by step — and create one for me when I\'m ready.', 'widrow-ai' ) ); ?>,
			projectsYourAssistant: <?php echo wp_json_encode( __( 'your assistant', 'widrow-ai' ) ); ?>,
			scheduledAsk: <?php echo wp_json_encode( __( 'Ask how Scheduled Tasks work', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the assistant's name, e.g. Sue. */ ?>
			scheduledAskNamed: <?php echo wp_json_encode( __( 'Ask %s how Scheduled Tasks work', 'widrow-ai' ) ); ?>,
			scheduledAskPrompt: <?php echo wp_json_encode( __( 'Walk me through how Scheduled Tasks work — the schedules I can choose, and custom tasks with examples of how I could use them — then set one up for me when I\'m ready.', 'widrow-ai' ) ); ?>,
			cancel: <?php echo wp_json_encode( __( 'Cancel', 'widrow-ai' ) ); ?>,
			confirmChipConfirm: <?php echo wp_json_encode( __( 'Confirm', 'widrow-ai' ) ); ?>,
			documentsMoveProject: <?php echo wp_json_encode( __( 'Move to project…', 'widrow-ai' ) ); ?>,
			documentsChangeProject: <?php echo wp_json_encode( __( 'Change project…', 'widrow-ai' ) ); ?>,
			documentsDownloadToOpen: <?php echo wp_json_encode( __( 'download to open', 'widrow-ai' ) ); ?>,
			documentsManage: <?php echo wp_json_encode( __( 'Manage document', 'widrow-ai' ) ); ?>,
			documentsUndated: <?php echo wp_json_encode( __( 'Undated', 'widrow-ai' ) ); ?>,
			/* D-C10 (7.8.1): every t( 'key' ) the console uses has its entry here.
			   A key that only ever had a JS fallback shipped English and no language
			   file could carry it; tests/test-staff-ai-i18n-coverage.php now fails the
			   build if one is added without an entry. The JS defaults stay as the
			   fallback they are. */
			chatOptions: <?php echo wp_json_encode( __( 'Chat options', 'widrow-ai' ) ); ?>,
			chatRename: <?php echo wp_json_encode( __( 'Rename', 'widrow-ai' ) ); ?>,
			chatRenamePrompt: <?php echo wp_json_encode( __( 'New chat name:', 'widrow-ai' ) ); ?>,
			chatRenameFailed: <?php echo wp_json_encode( __( 'Could not rename the chat.', 'widrow-ai' ) ); ?>,
			chatAddToProject: <?php echo wp_json_encode( __( 'Add to project…', 'widrow-ai' ) ); ?>,
			chatDelete: <?php echo wp_json_encode( __( 'Delete', 'widrow-ai' ) ); ?>,
			chatConfirmDelete: <?php echo wp_json_encode( __( 'Delete this chat? It disappears from your list now and is permanently forgotten a month later.', 'widrow-ai' ) ); ?>,
			chatDeleteFailed: <?php echo wp_json_encode( __( 'Could not delete the chat.', 'widrow-ai' ) ); ?>,
			chatPickProject: <?php echo wp_json_encode( __( 'Move to project', 'widrow-ai' ) ); ?>,
			projectsLoadFailed: <?php echo wp_json_encode( __( 'Could not load your projects.', 'widrow-ai' ) ); ?>,
			chatMoveFailed: <?php echo wp_json_encode( __( 'Could not move the chat.', 'widrow-ai' ) ); ?>,
			chatRemoveFromProject: <?php echo wp_json_encode( __( 'Remove from project', 'widrow-ai' ) ); ?>,
			chatNoProjects: <?php echo wp_json_encode( __( 'No projects yet — create one from the Projects page.', 'widrow-ai' ) ); ?>,
			fileOptions: <?php echo wp_json_encode( __( 'File options', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the file's name, e.g. report.pdf. */ ?>
			fileOptionsNamed: <?php echo wp_json_encode( __( 'Options for %s', 'widrow-ai' ) ); ?>,
			fileSaveToDocuments: <?php echo wp_json_encode( __( 'Save to Documents', 'widrow-ai' ) ); ?>,
			fileSaveToProject: <?php echo wp_json_encode( __( 'Save to a Project', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the saved document's name, e.g. report.pdf. */ ?>
			fileSavedToDocuments: <?php echo wp_json_encode( __( 'Saved to Documents as %s.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %p: the project's name; %s: the saved document's name, e.g. report.pdf. */ ?>
			fileSavedToProject: <?php echo wp_json_encode( __( 'Saved to %p as %s.', 'widrow-ai' ) ); ?>,
			fileSaveFailed: <?php echo wp_json_encode( __( 'Could not save the file.', 'widrow-ai' ) ); ?>,
			fileConfirmDelete: <?php echo wp_json_encode( __( 'Delete this file? It is removed now, and Staff AI can no longer open it. Copies saved to Documents or a project stay.', 'widrow-ai' ) ); ?>,
			fileDeleteFailed: <?php echo wp_json_encode( __( 'Could not delete the file.', 'widrow-ai' ) ); ?>,
			fileDeleted: <?php echo wp_json_encode( __( 'File deleted', 'widrow-ai' ) ); ?>,
			fileWaitForReply: <?php echo wp_json_encode( __( 'Try again once the reply has started.', 'widrow-ai' ) ); ?>,
			uploadTimeout: <?php echo wp_json_encode( __( 'Upload timed out. Please try again.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: a file's name, or a person's name and email address. */ ?>
			removeNamed: <?php echo wp_json_encode( __( 'Remove %s', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the file's name, e.g. report.pdf. */ ?>
			uploadFailedNamed: <?php echo wp_json_encode( __( 'Could not upload %s.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the picture's file name, e.g. chart.png. */ ?>
			openImageNamed: <?php echo wp_json_encode( __( 'Open %s', 'widrow-ai' ) ); ?>,
			/* 8.1.2: a wordless message NAMES what it carries, so a second picture is
			   not read in the first one's context. analyzeFiles is the floor under
			   these four — an upload that named nothing still sends. */
			analyzeFiles: <?php echo wp_json_encode( __( 'Please analyze the attached file(s).', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the attached picture's filename, e.g. garden.png. */ ?>
			attachLinePicture: <?php echo wp_json_encode( __( 'Describe this picture: %s.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the attached pictures' filenames, separated by ", ". */ ?>
			attachLinePictures: <?php echo wp_json_encode( __( 'Describe these pictures: %s.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the attached file's filename, e.g. notes.pdf. */ ?>
			attachLineFile: <?php echo wp_json_encode( __( 'Please read the attached file: %s.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the attached files' filenames, separated by ", ". */ ?>
			attachLineFiles: <?php echo wp_json_encode( __( 'Please read the attached files: %s.', 'widrow-ai' ) ); ?>,
			integrationsLoading: <?php echo wp_json_encode( __( 'Loading your connected accounts…', 'widrow-ai' ) ); ?>,
			integrationsNotConfigured: <?php echo wp_json_encode( __( 'Integrations aren’t set up for your team yet. Ask an administrator to connect apps.', 'widrow-ai' ) ); ?>,
			integrationsEmpty: <?php echo wp_json_encode( __( 'No connected apps yet. Ask an administrator to add integrations.', 'widrow-ai' ) ); ?>,
			integrationsLoadFailed: <?php echo wp_json_encode( __( 'Could not load your connected accounts.', 'widrow-ai' ) ); ?>,
			primaryMailboxLabel: <?php echo wp_json_encode( __( 'Primary for chat:', 'widrow-ai' ) ); ?>,
			accountDisconnect: <?php echo wp_json_encode( __( 'Disconnect', 'widrow-ai' ) ); ?>,
			primaryMailboxClear: <?php echo wp_json_encode( __( 'Clear', 'widrow-ai' ) ); ?>,
			accountConnectAnother: <?php echo wp_json_encode( __( 'Connect another account', 'widrow-ai' ) ); ?>,
			integrationsStarting: <?php echo wp_json_encode( __( 'Starting the connection…', 'widrow-ai' ) ); ?>,
			integrationsFinish: <?php echo wp_json_encode( __( 'Finish connecting →', 'widrow-ai' ) ); ?>,
			integrationsFinishDismiss: <?php echo wp_json_encode( __( 'Dismiss “Finish connecting”', 'widrow-ai' ) ); ?>,
			integrationsAwaiting: <?php echo wp_json_encode( __( 'Click “Finish connecting”, approve access in the new tab, then return here — I’ll refresh automatically.', 'widrow-ai' ) ); ?>,
			integrationsNoLink: <?php echo wp_json_encode( __( 'Could not start the connection. Please try again.', 'widrow-ai' ) ); ?>,
			integrationsConnectFailed: <?php echo wp_json_encode( __( 'Could not start the connection.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the account's name, e.g. an email address. */ ?>
			accountDisconnectConfirm: <?php echo wp_json_encode( __( 'Disconnect %s? This ends access to that account only — the app stays connected, and you can connect it again later.', 'widrow-ai' ) ); ?>,
			integrationsDisconnecting: <?php echo wp_json_encode( __( 'Disconnecting…', 'widrow-ai' ) ); ?>,
			accountDisconnectFailed: <?php echo wp_json_encode( __( 'That account could not be disconnected — it is unchanged.', 'widrow-ai' ) ); ?>,
			accountDisconnected: <?php echo wp_json_encode( __( 'Account disconnected.', 'widrow-ai' ) ); ?>,
			primaryMailboxSaving: <?php echo wp_json_encode( __( 'Saving your primary mailbox…', 'widrow-ai' ) ); ?>,
			primaryMailboxSaved: <?php echo wp_json_encode( __( 'Primary mailbox saved.', 'widrow-ai' ) ); ?>,
			primaryMailboxFailed: <?php echo wp_json_encode( __( 'Could not save your primary mailbox.', 'widrow-ai' ) ); ?>,
			primaryMailboxClearing: <?php echo wp_json_encode( __( 'Clearing…', 'widrow-ai' ) ); ?>,
			primaryMailboxCleared: <?php echo wp_json_encode( __( 'Primary cleared - chat uses the default account again.', 'widrow-ai' ) ); ?>,
			integrationsReady: <?php echo wp_json_encode( __( 'Ready', 'widrow-ai' ) ); ?>,
			integrationsConnected: <?php echo wp_json_encode( __( 'Connected', 'widrow-ai' ) ); ?>,
			integrationsConnect: <?php echo wp_json_encode( __( 'Connect', 'widrow-ai' ) ); ?>,
			integrationsGoogleAdsHint: <?php echo wp_json_encode( __( 'If the sign-in asks for your Customer ID, it is the 10-digit number beside each account on Google’s "Select a Google Ads account" screen, or top right inside an account. A connection covers only that account. To cover several, create a manager account, link the client accounts under it, and enter its ID.', 'widrow-ai' ) ); ?>,
			integrationsManage: <?php echo wp_json_encode( __( 'Manage connection', 'widrow-ai' ) ); ?>,
			integrationsDisconnect: <?php echo wp_json_encode( __( 'Disconnect', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the app’s name, e.g. Google Drive (used twice). */ ?>
			integrationsDisconnectConfirm: <?php echo wp_json_encode( __( 'Disconnect %s? This ends your own access. Your team’s connection to %s stays, and you can connect again later.', 'widrow-ai' ) ); ?>,
			integrationsDisconnectPartial: <?php echo wp_json_encode( __( 'Some of your access could not be ended. Try again, or ask an administrator.', 'widrow-ai' ) ); ?>,
			integrationsNothingToEnd: <?php echo wp_json_encode( __( 'No live connection to this app was found under the name we have for it. If you still have access, remove it in your account settings for that app, or ask an administrator.', 'widrow-ai' ) ); ?>,
			integrationsDisconnected: <?php echo wp_json_encode( __( 'Disconnected. Ending access with the provider can take a moment.', 'widrow-ai' ) ); ?>,
			integrationsDisconnectFailed: <?php echo wp_json_encode( __( 'Could not disconnect that app.', 'widrow-ai' ) ); ?>,
			connectionsAsk: <?php echo wp_json_encode( __( 'Ask how Connections work', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the assistant's name. */ ?>
			connectionsAskNamed: <?php echo wp_json_encode( __( 'Ask %s how Connections work', 'widrow-ai' ) ); ?>,
			connectionsAskPrompt: <?php echo wp_json_encode( __( 'Walk me through connecting my own accounts — what connecting one lets you do on my behalf, what a primary mailbox is for, and how I disconnect one later.', 'widrow-ai' ) ); ?>,
			projectChipLabel: <?php echo wp_json_encode( __( 'Project: ', 'widrow-ai' ) ); ?>,
			projectHubChip: <?php echo wp_json_encode( __( 'Project Hub', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the document's length in characters. */ ?>
			documentViewerChars: <?php echo wp_json_encode( __( '%s characters', 'widrow-ai' ) ); ?>,
			documentViewerFailed: <?php echo wp_json_encode( __( 'Could not read the document.', 'widrow-ai' ) ); ?>,
			documentViewerTitle: <?php echo wp_json_encode( __( 'Document', 'widrow-ai' ) ); ?>,
			documentViewerLoading: <?php echo wp_json_encode( __( 'Loading…', 'widrow-ai' ) ); ?>,
			documentsAllProjects: <?php echo wp_json_encode( __( 'All documents', 'widrow-ai' ) ); ?>,
			<?php /* translators: the choices of My documents' type filter, each a kind of file. */ ?>
			documentsAllTypes: <?php echo wp_json_encode( __( 'All types', 'widrow-ai' ) ); ?>,
			documentsTypeImages: <?php echo wp_json_encode( __( 'Images', 'widrow-ai' ) ); ?>,
			documentsTypeDocuments: <?php echo wp_json_encode( __( 'Documents', 'widrow-ai' ) ); ?>,
			documentsTypeSpreadsheets: <?php echo wp_json_encode( __( 'Spreadsheets', 'widrow-ai' ) ); ?>,
			documentsTypePdfs: <?php echo wp_json_encode( __( 'PDFs', 'widrow-ai' ) ); ?>,
			documentsTypeSlides: <?php echo wp_json_encode( __( 'Slides', 'widrow-ai' ) ); ?>,
			documentsTypeArtifacts: <?php echo wp_json_encode( __( 'Artifacts', 'widrow-ai' ) ); ?>,
			projectsArchived: <?php echo wp_json_encode( __( 'Archived', 'widrow-ai' ) ); ?>,
			documentsOtherOnly: <?php echo wp_json_encode( __( 'Other documents only — the runsheet, session notes and instructions are on the project card.', 'widrow-ai' ) ); ?>,
			documentsView: <?php echo wp_json_encode( __( 'View', 'widrow-ai' ) ); ?>,
			documentsOpen: <?php echo wp_json_encode( __( 'Open', 'widrow-ai' ) ); ?>,
			documentsArtifact: <?php echo wp_json_encode( __( 'ARTIFACT', 'widrow-ai' ) ); ?>,
			artifactsLoading: <?php echo wp_json_encode( __( 'Loading your artifacts…', 'widrow-ai' ) ); ?>,
			artifactsEmpty: <?php echo wp_json_encode( __( 'No artifacts yet. A mock-up, a style kit, a one-pager or a dashboard appears here once you ask for one.', 'widrow-ai' ) ); ?>,
			artifactsLoadFailed: <?php echo wp_json_encode( __( 'Could not load your artifacts.', 'widrow-ai' ) ); ?>,
			artifactsAsk: <?php echo wp_json_encode( __( 'Ask your assistant to make an artifact', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the assistant's name, e.g. Sue. */ ?>
			artifactsAskNamed: <?php echo wp_json_encode( __( 'Ask %s to make an artifact', 'widrow-ai' ) ); ?>,
			artifactsAskPrompt: <?php echo wp_json_encode( __( 'Make me an artifact — ask me what it is for (a mock-up of a screen, a style kit, a one-pager, a dashboard), then build it as a page and save it to my documents.', 'widrow-ai' ) ); ?>,
			documentViewerArtifactClosed: <?php echo wp_json_encode( __( 'This artifact tried to open another page and was closed.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the title of the document that could not be opened. */ ?>
			documentCrashedNamed: <?php echo wp_json_encode( __( '"%s" could not be opened.', 'widrow-ai' ) ); ?>,
			documentCrashed: <?php echo wp_json_encode( __( 'That item could not be opened.', 'widrow-ai' ) ); ?>,
			documentOpenAgain: <?php echo wp_json_encode( __( 'Open again', 'widrow-ai' ) ); ?>,
			documentsSharedMark: <?php echo wp_json_encode( __( 'Shared by link', 'widrow-ai' ) ); ?>,
			documentsNotSharedMark: <?php echo wp_json_encode( __( 'Not shared', 'widrow-ai' ) ); ?>,
			documentShareFailed: <?php echo wp_json_encode( __( 'Could not change sharing for this artifact.', 'widrow-ai' ) ); ?>,
			documentShareCopied: <?php echo wp_json_encode( __( 'Copied!', 'widrow-ai' ) ); ?>,
			documentsNoProject: <?php echo wp_json_encode( __( 'No project', 'widrow-ai' ) ); ?>,
			save: <?php echo wp_json_encode( __( 'Save', 'widrow-ai' ) ); ?>,
			documentsMoveFailed: <?php echo wp_json_encode( __( 'Could not move the document.', 'widrow-ai' ) ); ?>,
			projectsTasksCheckFailed: <?php echo wp_json_encode( __( 'Could not check the tasks bound to this project.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %n: how many tasks; %p: the project name; %t: the task names. */ ?>
			projectsBoundTasksDisable: <?php echo wp_json_encode( __( "%n scheduled task(s) run inside \"%p\": %t.\n\nDisable them? OK = disable them. Cancel = keep them running WITHOUT the project's documents.", 'widrow-ai' ) ); ?>,
			projectsBoundTasksUnbind: <?php echo wp_json_encode( __( 'Remove the project from those tasks? OK = they run on with no project. Cancel = leave them bound (they run without the archived project\'s documents until you change them).', 'widrow-ai' ) ); ?>,
			projectsLoading: <?php echo wp_json_encode( __( 'Loading your projects…', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the assistant's name, e.g. Sue. */ ?>
			projectsEmpty: <?php echo wp_json_encode( __( 'No projects yet. Ask %s how Projects work, or use Create project above.', 'widrow-ai' ) ); ?>,
			projectsActive: <?php echo wp_json_encode( __( 'Active', 'widrow-ai' ) ); ?>,
			projectsOpen: <?php echo wp_json_encode( __( 'Open Project', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the project name. */ ?>
			projectsConfirmRestoreOpen: <?php echo wp_json_encode( __( 'Restore "%s" and open it? It moves back to your active projects.', 'widrow-ai' ) ); ?>,
			projectsManage: <?php echo wp_json_encode( __( 'Manage project', 'widrow-ai' ) ); ?>,
			projectsKnowledge: <?php echo wp_json_encode( __( 'Project knowledge', 'widrow-ai' ) ); ?>,
			projectsSlotsLoading: <?php echo wp_json_encode( __( 'Loading…', 'widrow-ai' ) ); ?>,
			projectsDocCountOne: <?php echo wp_json_encode( __( '1 document', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: how many documents. */ ?>
			projectsDocCount: <?php echo wp_json_encode( __( '%s documents', 'widrow-ai' ) ); ?>,
			projectsSlotRunsheet: <?php echo wp_json_encode( __( 'Runsheet', 'widrow-ai' ) ); ?>,
			projectsSlotSessionNotes: <?php echo wp_json_encode( __( 'Session notes', 'widrow-ai' ) ); ?>,
			projectsSlotInstructions: <?php echo wp_json_encode( __( 'Instructions', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the document's version number. */ ?>
			projectsSlotVersion: <?php echo wp_json_encode( __( 'v%s', 'widrow-ai' ) ); ?>,
			projectsSlotNotSet: <?php echo wp_json_encode( __( 'Pending', 'widrow-ai' ) ); ?>,
			projectsOtherDocs: <?php echo wp_json_encode( __( 'Other documents', 'widrow-ai' ) ); ?>,
			projectsFileCountOne: <?php echo wp_json_encode( __( '1 file', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: how many files. */ ?>
			projectsFileCount: <?php echo wp_json_encode( __( '%s files', 'widrow-ai' ) ); ?>,
			projectsRename: <?php echo wp_json_encode( __( 'Rename', 'widrow-ai' ) ); ?>,
			projectsRestore: <?php echo wp_json_encode( __( 'Restore', 'widrow-ai' ) ); ?>,
			projectsArchive: <?php echo wp_json_encode( __( 'Archive', 'widrow-ai' ) ); ?>,
			projectsDelete: <?php echo wp_json_encode( __( 'Delete', 'widrow-ai' ) ); ?>,
			projectsBusy: <?php echo wp_json_encode( __( 'One change at a time…', 'widrow-ai' ) ); ?>,
			projectsRenamePrompt: <?php echo wp_json_encode( __( 'New project name:', 'widrow-ai' ) ); ?>,
			projectsSaveFailed: <?php echo wp_json_encode( __( 'Could not save the project.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the project name. */ ?>
			projectsConfirmDelete: <?php echo wp_json_encode( __( 'Delete "%s"? Its documents are NOT deleted — they stay in your library.', 'widrow-ai' ) ); ?>,
			projectsDeleteFailed: <?php echo wp_json_encode( __( 'Could not delete the project.', 'widrow-ai' ) ); ?>,
			projectsCreateFailed: <?php echo wp_json_encode( __( 'Could not create the project.', 'widrow-ai' ) ); ?>,
			<?php /* translators: %s: the project name. */ ?>
			taskProjectBadge: <?php echo wp_json_encode( __( 'Project: %s', 'widrow-ai' ) ); ?>,
			taskProjectUnknown: <?php echo wp_json_encode( __( '(project)', 'widrow-ai' ) ); ?>,
			taskNoProject: <?php echo wp_json_encode( __( 'No project', 'widrow-ai' ) ); ?>,
			taskProjectArchived: <?php echo wp_json_encode( __( '(archived)', 'widrow-ai' ) ); ?>,
			scheduleNewTitle: <?php echo wp_json_encode( __( 'New Email Triage schedule', 'widrow-ai' ) ); ?>,
			downloadFailed: <?php echo wp_json_encode( __( 'Could not download the file. Please try again.', 'widrow-ai' ) ); ?>,
			updatedTo: <?php echo wp_json_encode( __( 'Updated to %s', 'widrow-ai' ) ); ?>
		}
	};
	</script>
	<script src="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/js/vendor/marked.min.js' ); ?>?ver=15.0.12"></script>
	<script src="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/js/vendor/purify.min.js' ); ?>?ver=3.1.6"></script>
	<script src="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/js/def-persona.js' ); ?>?ver=<?php echo esc_attr( WIDROW_AI_VERSION ); ?>"></script>
	<script src="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/js/widrow-ai-product-cards.js' ); ?>?ver=<?php echo esc_attr( WIDROW_AI_VERSION ); ?>"></script>
	<script src="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/js/widrow-ai-voice.js' ); ?>?ver=<?php echo esc_attr( WIDROW_AI_VERSION ); ?>"></script>
	<script src="<?php echo esc_url( WIDROW_AI_PLUGIN_URL . 'assets/js/staff-ai.js' ); ?>?ver=<?php echo esc_attr( WIDROW_AI_VERSION ); ?>"></script>
</body>
</html>
