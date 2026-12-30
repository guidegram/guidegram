use crate::app_state::AppRuntime;
use crate::ipc::args::{
    arg_bool, arg_i32, arg_i32_vec, arg_i64, arg_obj, arg_opt_nonempty_str, arg_opt_str, arg_pos,
    arg_str, arg_str_raw, arg_str_vec, arg_typed, arg_u64, arg_usize, arg_val,
    extract_raw_rpc_params,
};
use crate::ipc::window::{handle_window_ipc, save_file_dialog_native};
use crate::media::cache::MediaCacheManager;
use crate::media::protocol::resolve_media_url_to_path;
use crate::models::{MessageEntityItem, ProxyConfig};
use crate::mtproto::bots::BotCommandInput;
use crate::mtproto::channels::{AdminRightsInput, BannedRightsInput, ForumTopicInput};
use crate::mtproto::client_pool::{sanitize_account_info, MtprotoPool};
use crate::mtproto::contacts::ImportContactInput;
use crate::mtproto::folders::CloudFolderInput;
use crate::mtproto::media_transfer::SendMediaOptions;
use crate::mtproto::messaging::{
    CreatePollOptions, ForwardOptions, ReactionInput, SearchMessagesOptions, SendMessageOptions,
};
use crate::mtproto::raw_rpc;
use crate::mtproto::raw_rpc_norm;
use crate::mtproto::users::BirthdayInput;
use crate::mtproto::{
    agent, auth, bots, business, calls, channels, contacts, dialogs, drafts, folders, mappers,
    media_transfer, messaging, payments, security_api, stats, stickers, stories, users,
};
use crate::net::doh::DnsRecordType;
use crate::net::proxy::ProxyManager;
use crate::security::account_export::AccountExportService;
use crate::security::safe_fs::StorageGuardrails;
use crate::security::secret_chat::SecretChatCrypto;
use crate::services::clipboard::ClipboardService;
use crate::services::instant_view;
use crate::services::offline_nlp;
use crate::storage::{
    activity_repo, audit_repo, backup, config_repo, kv_repo, locator, messages_repo, vault_repo,
    voice_repo,
};
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine as _;
use grammers_client::{Client, InvocationError};
use grammers_session::Session;
use grammers_tl_types as tl;
use guidegram_core::asr_engine;
use guidegram_core::text_lid;
use guidegram_core::ton_wallet;
use guidegram_core::vault_crypto::sha256_impl;
use num_bigint::BigUint;
use serde_json::{json, Map, Value};
use sha2::{Digest, Sha512};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, OnceLock};
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};
use tauri_plugin_opener::OpenerExt;
use tokio::io::AsyncReadExt;
use tokio::sync::Semaphore;

fn asr_worker_semaphore() -> &'static Semaphore {
    static ASR_SEM: OnceLock<Semaphore> = OnceLock::new();
    ASR_SEM.get_or_init(|| Semaphore::new(1))
}

const DANGEROUS_EXTENSIONS: &[&str] = &[
    "exe", "bat", "cmd", "vbs", "vbe", "js", "jse", "wsf", "wsh", "ps1", "ps1xml", "ps2",
    "psc1", "psc2", "scr", "pif", "lnk", "url", "inf", "reg", "hta", "cpl", "msc", "jar",
    "appimage", "sh", "bin", "com", "gadget", "msh", "msh1", "msh2", "mshxml", "msh1xml",
    "msh2xml",
];

const DANGEROUS_SCHEMES: &[&str] = &[
    "javascript:",
    "vbscript:",
    "data:text/html",
    "data:text/javascript",
    "file:",
    "about:blank",
    "ms-msdt:",
    "search-ms:",
];

/// Non-TL local/application channels handled natively in Rust.
const LOCAL_AND_HIGH_LEVEL_CHANNELS: &[&str] = &[
    // Window & Dialog & Notifications
    "window:minimize",
    "window:maximize",
    "window:is-maximized",
    "window:close",
    "window:request-close",
    "window:confirm-close",
    "window:focus",
    "window:flash",
    "window:show-titlebar-menu",
    "window:open-account-window",
    "window:open-news",
    "notifications:sync",
    "notifications:ready",
    "notifications:dispatch-action",
    "dialog:open-file",
    "telegram:select-download-directory",
    "telegram:open-mini-app",
    // App / System / Web / MCP / Passcode / Privacy / Proxy
    "app:get-version",
    "web:get-link-preview",
    "mcp:get-status",
    "mcp:get-config",
    "mcp:update-config",
    "mcp:get-config-snippets",
    "passcode:get-status",
    "passcode:set",
    "passcode:remove",
    "passcode:unlock",
    "passcode:lock",
    "passcode:set-autolock-minutes",
    "privacy:set-content-protection",
    "privacy:get-content-protection-status",
    "proxy:parse-url",
    "proxy:to-shareable-url",
    "proxy:start-auto-harvest",
    "proxy:stop-auto-harvest",
    "proxy:harvest-now",
    "proxy:get-harvested-proxies",
    "proxy:get-distinct-proxy",
    "proxy:distribute-to-accounts",
    "proxy:get-harvest-status",
    "proxy:get-detailed-health",
    "proxy:toggle-warp",
    "proxy:get-warp-status",
    "proxy:benchmark-proxies",
    "proxy:rotate-account-proxy",
    "system:check-for-updates",
    "system:install-update",
    "system:save-temp-file",
    "temp:save-file",
    "system:show-in-folder",
    "system:open-external",
    "system:get-portable-data-path",
    "system:get-portable-locator",
    "system:sync-from-portable",
    "system:get-sqlite-status",
    "system:get-sqlite-deadlock-telemetry",
    "system:get-crash-reports",
    "system:purge-crash-reports",
    "system:get-logs",
    "system:open-logs-folder",
    "system:log-renderer-error",
    "system:copy-to-clipboard",
    "system:copy-image-to-clipboard",
    "system:save-image-to-file",
    "system:get-rate-limit-metrics",
    "system:get-media-stream-telemetry",
    "system:get-network-reconnect-telemetry",
    "system:sanitize-dropped-file",
    "system:sanitize-dropped-text",
    "system:get-drag-drop-telemetry",
    "system:get-memory-pressure-telemetry",
    "system:force-memory-cleanup",
    "system:get-ipc-redaction-telemetry",
    "system:redact-ipc-payload",
    "system:reset-ipc-redaction-telemetry",
    "system:get-ipc-security-telemetry",
    "system:get-account-vault-telemetry",
    "system:get-integrity-report",
    "system:get-power-lifecycle-telemetry",
    "system:simulate-power-suspend",
    "system:simulate-power-resume",
    // Specialized Telegram / Local DB / Crypto / Cache / Offline / Export channels
    "telegram:invoke-mtproto-rpc",
    "telegram:get-all-mtproto-methods",
    "telegram:get-mtproto-status",
    "telegram:get-mtproto-audit",
    "telegram:get-config",
    "telegram:update-config",
    "telegram:get-accounts",
    "telegram:save-imported-accounts",
    "telegram:refresh-account-profile",
    "telegram:reconnect-account",
    "telegram:reconnect-all-accounts",
    "telegram:start-phone-auth",
    "telegram:complete-phone-auth",
    "telegram:login-bot",
    "telegram:start-qr-auth",
    "telegram:cancel-qr-auth",
    "telegram:submit-qr-password",
    "telegram:logout-account",
    "telegram:prepare-account-export",
    "telegram:cancel-account-export",
    "telegram:decrypt-account-export",
    "telegram:set-account-proxy",
    "telegram:test-proxy-ping",
    "telegram:resolve-doh",
    "telegram:get-cache-stats",
    "telegram:clear-cache",
    "telegram:enforce-media-quota",
    "telegram:get-cached-dialogs",
    "telegram:get-dialogs",
    "telegram:resolve-peer",
    "telegram:toggle-chat-notifications",
    "telegram:toggle-dialog-pin",
    "telegram:mark-dialog-unread",
    "telegram:delete-chat-history",
    "telegram:leave-chat",
    "telegram:search-public-peers",
    "telegram:search-global",
    "telegram:search-messages",
    "telegram:get-historical-messages",
    "telegram:save-draft",
    "telegram:clear-draft",
    "telegram:get-all-drafts",
    "telegram:get-saved-dialogs",
    "telegram:get-saved-reaction-tags",
    "telegram:get-messages",
    "telegram:send-message",
    "telegram:edit-message",
    "telegram:pin-message",
    "telegram:unpin-message",
    "telegram:get-pinned-messages",
    "telegram:unpin-all-messages",
    "telegram:send-typing",
    "telegram:forward-messages",
    "telegram:mark-as-read",
    "telegram:mark-all-as-read",
    "telegram:delete-messages",
    "telegram:get-webpage-preview",
    "telegram:get-webpage",
    "telegram:get-instant-view",
    "telegram:get-scheduled-messages",
    "telegram:send-scheduled-message-now",
    "telegram:delete-scheduled-messages",
    "telegram:send-reaction",
    "telegram:get-message-reactions-list",
    "telegram:get-available-reactions",
    "telegram:send-vote",
    "telegram:create-poll",
    "telegram:send-location",
    "telegram:edit-live-location",
    "telegram:stop-live-location",
    "telegram:get-recent-locations",
    "telegram:get-group-call",
    "telegram:create-group-call",
    "telegram:join-group-call",
    "telegram:leave-group-call",
    "telegram:edit-group-call-participant",
    "telegram:get-call-config",
    "telegram:request-call",
    "telegram:accept-call",
    "telegram:confirm-call",
    "telegram:received-call",
    "telegram:discard-call",
    "telegram:send-call-signaling-data",
    "telegram:invite-to-group-call",
    "telegram:discard-group-call",
    "telegram:export-group-call-invite",
    "telegram:get-dh-config",
    "telegram:request-encryption",
    "telegram:accept-encryption",
    "telegram:discard-encryption",
    "telegram:set-encrypted-typing",
    "telegram:generate-secret-chat-dh",
    "telegram:compute-secret-chat-auth",
    "telegram:read-encrypted-history",
    "telegram:send-encrypted",
    "telegram:send-encrypted-service",
    "telegram:send-encrypted-file",
    "telegram:get-offline-stats",
    "telegram:get-dead-letters",
    "telegram:retry-dead-letter",
    "telegram:purge-dead-letters",
    "telegram:get-chat-stats",
    "telegram:export-chat-invite",
    "telegram:join-chat-invite",
    "telegram:get-chat-invite-links",
    "telegram:create-chat-invite-link",
    "telegram:edit-chat-invite-link",
    "telegram:revoke-chat-invite-link",
    "telegram:delete-chat-invite-link",
    "telegram:get-chat-join-requests",
    "telegram:hide-chat-join-request",
    "telegram:hide-all-chat-join-requests",
    "telegram:get-chat-details",
    "telegram:get-chat-members",
    "telegram:add-chat-members",
    "telegram:kick-chat-member",
    "telegram:ban-chat-member",
    "telegram:unban-chat-member",
    "telegram:restrict-chat-member",
    "telegram:promote-chat-member",
    "telegram:set-chat-member-rank",
    "telegram:demote-chat-member",
    "telegram:transfer-chat-ownership",
    "telegram:update-chat-settings",
    "telegram:get-discussion-message",
    "telegram:set-discussion-group",
    "telegram:get-forum-topics",
    "telegram:set-chat-forum-enabled",
    "telegram:create-forum-topic",
    "telegram:edit-forum-topic",
    "telegram:set-forum-topic-pinned",
    "telegram:delete-forum-topic",
    "telegram:get-admin-log",
    "telegram:create-group",
    "telegram:create-channel",
    "telegram:get-contacts",
    "telegram:search-contacts",
    "telegram:block-user",
    "telegram:get-common-chats",
    "telegram:get-user-activity",
    "telegram:get-contact-changes",
    "telegram:get-online-timeline",
    "telegram:sync-contacts-audit",
    "telegram:get-user-change-history",
    "telegram:set-user-tracking",
    "telegram:get-user-tracking",
    "telegram:clear-activity-data",
    "telegram:get-activity-stats",
    "telegram:prune-activity-data",
    "telegram:get-full-user",
    "telegram:import-contacts",
    "telegram:add-contact",
    "telegram:block-peer",
    "telegram:unblock-peer",
    "telegram:get-blocked-peers",
    "telegram:get-top-peers",
    "telegram:get-birthdays",
    "telegram:update-contact-note",
    "telegram:get-requirements-to-contact",
    "telegram:export-contact-card",
    "telegram:export-chat-history",
    "telegram:get-my-full-profile",
    "telegram:send-media",
    "telegram:send-media-group",
    "telegram:get-profile-photo",
    "telegram:get-user-profile-photos",
    "telegram:download-media",
    "telegram:cancel-download-media",
    "telegram:get-custom-emoji",
    "telegram:get-custom-emoji-data",
    "telegram:save-media-to-file",
    "telegram:show-media-in-folder",
    "telegram:open-media-file",
    "telegram:decode-waveform",
    "telegram:encode-waveform",
    "telegram:get-shared-media",
    "telegram:mark-ephemeral-played",
    "telegram:register-ephemeral-media",
    "telegram:set-emoji-status",
    "telegram:get-cloud-folders",
    "telegram:update-dialog-filter",
    "telegram:update-dialog-filters-order",
    "telegram:get-suggested-dialog-filters",
    "telegram:toggle-folder-pin",
    "telegram:get-folder-peer-dialogs",
    "telegram:get-installed-stickers",
    "telegram:get-stickerset",
    "telegram:install-stickerset",
    "telegram:uninstall-stickerset",
    "telegram:send-sticker",
    "telegram:get-sticker-data",
    "telegram:get-installed-emojis",
    "telegram:get-recent-stickers",
    "telegram:get-saved-gifs",
    "telegram:send-saved-gif",
    "telegram:get-all-stories",
    "telegram:get-peer-stories",
    "telegram:get-story-media",
    "telegram:read-stories",
    "telegram:send-story",
    "telegram:delete-story",
    "telegram:can-send-story",
    "telegram:set-stories-privacy",
    "telegram:export-story-link",
    "telegram:toggle-story-pinned",
    "telegram:get-story-views-list",
    "telegram:activate-story-stealth-mode",
    "telegram:send-story-reaction",
    "telegram:get-stories-archive",
    "telegram:get-pinned-stories",
    "telegram:apply-channel-boost",
    "telegram:get-my-boosts",
    "telegram:get-channel-boosts",
    "telegram:get-channel-boost-status",
    "telegram:get-business-profile",
    "telegram:update-business-intro",
    "telegram:update-business-work-hours",
    "telegram:update-business-location",
    "telegram:create-business-chat-link",
    "telegram:delete-business-chat-link",
    "telegram:edit-business-chat-link",
    "telegram:get-star-gifts",
    "telegram:get-star-gift-catalog",
    "telegram:get-star-gift-media",
    "telegram:get-star-gift-collection-traits",
    "telegram:convert-star-gift",
    "telegram:toggle-save-star-gift",
    "telegram:send-paid-reaction",
    "telegram:get-stars-status",
    "telegram:get-stars-transactions",
    "telegram:get-active-sessions",
    "telegram:terminate-session",
    "telegram:get-privacy-settings",
    "telegram:get-two-factor-status",
    "telegram:security-set-privacy",
    "telegram:set-privacy",
    "telegram:security-get-privacy",
    "telegram:security-get-notify-settings",
    "telegram:get-notify-settings",
    "telegram:security-update-notify-settings",
    "telegram:update-notify-settings",
    "telegram:security-reset-notify-settings",
    "telegram:reset-notify-settings",
    "telegram:security-update-password",
    "telegram:update-password-settings",
    "telegram:security-get-wallpapers",
    "telegram:security-update-personal-channel",
    "telegram:update-personal-channel",
    "telegram:security-update-color",
    "telegram:update-color",
    "telegram:payment-get-payment-form",
    "telegram:payment-send-payment-form",
    "telegram:payment-send-star-gift",
    "telegram:get-shield-audit-stats",
    "telegram:purge-chat-deleted-messages",
    "telegram:purge-single-audit-message",
    "telegram:purge-all-shield-vault",
    "telegram:get-shield-vault-summary",
    "telegram:translate-message",
    "telegram:send-bot-callback",
    "telegram:request-web-view",
    "telegram:prolong-web-view",
    "telegram:send-web-view-data",
    "telegram:start-bot",
    "telegram:get-bot-info",
    "telegram:get-bot-menu-button",
    "telegram:update-profile",
    "telegram:update-birthday",
    "telegram:resolve-username",
    "telegram:get-call-log",
    // Layer 239 specialized -raw handlers
    "telegram:messages:report-not-spam-raw",
    "telegram:payments:get-resale-star-gifts-merged-raw",
    // Agent & AI Compose & BYOK Vault (M2 / L2)
    "agent:get-providers",
    "agent:get-models",
    "agent:get-settings",
    "agent:connect",
    "agent:disconnect",
    "agent:set-active-provider",
    "agent:set-model",
    "agent:set-effort",
    "aicompose:set-chat-style",
    "byok:list-keys",
    "byok:save-key",
    "byok:delete-key",
    "byok:set-default-model",
    "byok:get-bridge-status",
    "byok:run-workflow",
    // ASR / LID / Voice FTS5 / Offline NLP / L4 Encrypted Backup (M8)
    "asr:get-model-status",
    "asr:transcribe-local",
    "asr:index-transcript",
    "asr:get-transcript",
    "asr:search-transcripts",
    "lid:detect-text",
    "lid:detect-audio",
    "offline:translate-text",
    "offline:save-translation-memory",
    "offline:spellcheck",
    "offline:add-custom-word",
    "offline:list-dictionaries",
    "backup:export-encrypted-data",
    "backup:inspect-encrypted-data",
    "backup:restore-encrypted-data",
    // Pure-Rust TON Wallet & WebRTC / Conference E2E Calls (M9)
    "wallet:local-get-summary",
    "wallet:local-create",
    "wallet:local-import",
    "wallet:local-export-mnemonic",
    "wallet:local-delete",
    "wallet:local-sign-transfer",
    "wallet:local-verify-address",
    "calls:webrtc-ice-config",
    "calls:webrtc-join-group",
    "calls:webrtc-send-signal",
    "calls:e2e-fingerprint",
];

const LAYER_234_COMPAT_RAW_CHANNELS: &[&str] = &[];

/// Explicit TL-method mapping for single-colon `telegram:<alias>` channels whose namespace
/// cannot be deduced unambiguously from the channel string alone.
static CHANNEL_TL_ALIASES: &[(&str, &str)] = &[
    // Account / Security / Auth
    ("telegram:account-decline-password-reset", "account.declinePasswordReset"),
    ("telegram:account-reset-password", "account.resetPassword"),
    ("telegram:clear-recent-emoji-statuses", "account.clearRecentEmojiStatuses"),
    ("telegram:create-theme", "account.createTheme"),
    ("telegram:delete-autosave-exceptions", "account.deleteAutoSaveExceptions"),
    ("telegram:delete-passkey", "account.deletePasskey"),
    ("telegram:delete-secure-value", "account.deleteSecureValue"),
    ("telegram:delete-web-browser-settings-exceptions", "account.deleteWebBrowserSettingsExceptions"),
    ("telegram:finish-takeout-session", "account.finishTakeoutSession"),
    ("telegram:get-account-ttl", "account.getAccountTTL"),
    ("telegram:get-all-secure-values", "account.getAllSecureValues"),
    ("telegram:get-authorization-form", "account.getAuthorizationForm"),
    ("telegram:get-authorizations", "account.getAuthorizations"),
    ("telegram:get-autodownload-settings", "account.getAutoDownloadSettings"),
    ("telegram:get-autosave-settings", "account.getAutoSaveSettings"),
    ("telegram:get-bot-business-connection", "account.getBotBusinessConnection"),
    ("telegram:get-channel-default-emoji-statuses", "account.getChannelDefaultEmojiStatuses"),
    ("telegram:get-channel-restricted-status-emojis", "account.getChannelRestrictedStatusEmojis"),
    ("telegram:get-chat-themes", "account.getChatThemes"),
    ("telegram:get-connected-bots", "account.getConnectedBots"),
    ("telegram:get-contact-signup-notification", "account.getContactSignUpNotification"),
    ("telegram:get-content-settings", "account.getContentSettings"),
    ("telegram:get-default-background-emojis", "account.getDefaultBackgroundEmojis"),
    ("telegram:get-default-group-photo-emojis", "account.getDefaultGroupPhotoEmojis"),
    ("telegram:get-default-profile-photo-emojis", "account.getDefaultProfilePhotoEmojis"),
    ("telegram:get-emoji-statuses", "account.getDefaultEmojiStatuses"),
    ("telegram:get-global-privacy-settings", "account.getGlobalPrivacySettings"),
    ("telegram:get-multi-wallpapers", "account.getMultiWallPapers"),
    ("telegram:get-notify-exceptions", "account.getNotifyExceptions"),
    ("telegram:get-notify-settings", "account.getNotifySettings"),
    ("telegram:get-paid-messages-revenue", "account.getPaidMessagesRevenue"),
    ("telegram:get-passkeys", "account.getPasskeys"),
    ("telegram:get-password-settings", "account.getPasswordSettings"),
    ("telegram:get-reactions-notify-settings", "account.getReactionsNotifySettings"),
    ("telegram:get-recent-emoji-statuses", "account.getRecentEmojiStatuses"),
    ("telegram:get-saved-music-ids", "account.getSavedMusicIds"),
    ("telegram:get-saved-ringtones", "account.getSavedRingtones"),
    ("telegram:get-secure-value", "account.getSecureValue"),
    ("telegram:get-theme", "account.getTheme"),
    ("telegram:get-themes", "account.getThemes"),
    ("telegram:get-tmp-password", "account.getTmpPassword"),
    ("telegram:get-unique-gift-chat-themes", "account.getUniqueGiftChatThemes"),
    ("telegram:get-wallpaper", "account.getWallPaper"),
    ("telegram:get-wallpapers", "account.getWallPapers"),
    ("telegram:get-web-authorizations", "account.getWebAuthorizations"),
    ("telegram:get-web-browser-settings", "account.getWebBrowserSettings"),
    ("telegram:init-passkey-registration", "account.initPasskeyRegistration"),
    ("telegram:init-takeout-session", "account.initTakeoutSession"),
    ("telegram:install-theme", "account.installTheme"),
    ("telegram:install-wallpaper", "account.installWallPaper"),
    ("telegram:invalidate-signin-codes", "account.invalidateSignInCodes"),
    ("telegram:register-device", "account.registerDevice"),
    ("telegram:register-passkey", "account.registerPasskey"),
    ("telegram:reorder-usernames", "account.reorderUsernames"),
    ("telegram:report-peer", "account.reportPeer"),
    ("telegram:report-profile-photo", "account.reportProfilePhoto"),
    ("telegram:resend-password-email", "account.resendPasswordEmail"),
    ("telegram:reset-authorization", "account.resetAuthorization"),
    ("telegram:reset-notify-settings", "account.resetNotifySettings"),
    ("telegram:reset-password", "account.resetPassword"),
    ("telegram:reset-wallpapers", "account.resetWallPapers"),
    ("telegram:reset-web-authorization", "account.resetWebAuthorization"),
    ("telegram:reset-web-authorizations", "account.resetWebAuthorizations"),
    ("telegram:resolve-business-chat-link", "account.resolveBusinessChatLink"),
    ("telegram:save-autodownload-settings", "account.saveAutoDownloadSettings"),
    ("telegram:save-auto-save-settings", "account.saveAutoSaveSettings"),
    ("telegram:save-music", "account.saveMusic"),
    ("telegram:save-ringtone", "account.saveRingtone"),
    ("telegram:save-secure-value", "account.saveSecureValue"),
    ("telegram:save-theme", "account.saveTheme"),
    ("telegram:save-wallpaper", "account.saveWallPaper"),
    ("telegram:send-change-phone-code", "account.sendChangePhoneCode"),
    ("telegram:send-confirm-phone-code", "account.sendConfirmPhoneCode"),
    ("telegram:send-verify-email-code", "account.sendVerifyEmailCode"),
    ("telegram:send-verify-phone-code", "account.sendVerifyPhoneCode"),
    ("telegram:set-account-ttl", "account.setAccountTTL"),
    ("telegram:set-authorization-ttl", "account.setAuthorizationTTL"),
    ("telegram:set-contact-sign-up-notification", "account.setContactSignUpNotification"),
    ("telegram:set-content-settings", "account.setContentSettings"),
    ("telegram:set-global-privacy-settings", "account.setGlobalPrivacySettings"),
    ("telegram:set-main-profile-tab", "account.setMainProfileTab"),
    ("telegram:set-privacy", "account.setPrivacy"),
    ("telegram:set-reactions-notify-settings", "account.setReactionsNotifySettings"),
    ("telegram:set-secure-value-errors", "users.setSecureValueErrors"),
    ("telegram:toggle-account-username", "account.toggleUsername"),
    ("telegram:toggle-connected-bot-paused", "account.toggleConnectedBotPaused"),
    ("telegram:toggle-no-paid-messages-exception", "account.toggleNoPaidMessagesException"),
    ("telegram:toggle-sponsored-messages", "account.toggleSponsoredMessages"),
    ("telegram:unregister-device", "account.unregisterDevice"),
    ("telegram:update-account-username", "account.updateUsername"),
    ("telegram:update-business-away-message", "account.updateBusinessAwayMessage"),
    ("telegram:update-business-greeting-message", "account.updateBusinessGreetingMessage"),
    ("telegram:update-color", "account.updateColor"),
    ("telegram:update-connected-bot", "account.updateConnectedBot"),
    ("telegram:update-device-locked", "account.updateDeviceLocked"),
    ("telegram:update-password-settings", "account.updatePasswordSettings"),
    ("telegram:update-status", "account.updateStatus"),
    ("telegram:update-theme", "account.updateTheme"),
    ("telegram:update-web-browser-settings", "account.updateWebBrowserSettings"),
    ("telegram:upload-ringtone", "account.uploadRingtone"),
    ("telegram:upload-theme", "account.uploadTheme"),
    ("telegram:upload-wallpaper", "account.uploadWallPaper"),
    ("telegram:verify-email", "account.verifyEmail"),
    ("telegram:verify-phone", "account.verifyPhone"),
    ("telegram:disable-peer-connected-bot", "account.disablePeerConnectedBot"),
    // Security aliases
    ("telegram:security-get-notify-settings", "account.getNotifySettings"),
    ("telegram:security-update-notify-settings", "account.updateNotifySettings"),
    ("telegram:security-reset-notify-settings", "account.resetNotifySettings"),
    ("telegram:security-get-authorizations", "account.getAuthorizations"),
    ("telegram:security-reset-authorizations", "auth.resetAuthorizations"),
    ("telegram:security-get-password", "account.getPassword"),
    ("telegram:security-get-privacy", "account.getPrivacy"),
    ("telegram:security-set-privacy", "account.setPrivacy"),
    ("telegram:security-get-wallpapers", "account.getWallPapers"),
    ("telegram:security-update-personal-channel", "account.updatePersonalChannel"),
    ("telegram:security-update-color", "account.updateColor"),
    // Bots
    ("telegram:bot-get-commands", "bots.getBotCommands"),
    ("telegram:bot-set-commands", "bots.setBotCommands"),
    ("telegram:bot-get-info", "bots.getBotInfo"),
    ("telegram:bot-set-info", "bots.setBotInfo"),
    ("telegram:bot-get-menu-button", "bots.getBotMenuButton"),
    ("telegram:bot-set-menu-button", "bots.setBotMenuButton"),
    ("telegram:bot-get-admined-bots", "bots.getAdminedBots"),
    ("telegram:bot-get-popular-apps", "bots.getPopularAppBots"),
    ("telegram:bot-get-recommendations", "bots.getBotRecommendations"),
    ("telegram:bot-invoke-webview-custom-method", "bots.invokeWebViewCustomMethod"),
    // Channels
    ("telegram:channel-get-participants", "channels.getParticipants"),
    ("telegram:channel-get-admin-log", "channels.getAdminLog"),
    ("telegram:channel-toggle-slow-mode", "channels.toggleSlowMode"),
    ("telegram:channel-toggle-join-request", "channels.toggleJoinRequest"),
    ("telegram:channel-toggle-anti-spam", "channels.toggleAntiSpam"),
    ("telegram:channel-toggle-forum", "channels.toggleForum"),
    ("telegram:channel-get-recommendations", "channels.getChannelRecommendations"),
    ("telegram:channel-update-paid-messages-price", "channels.updatePaidMessagesPrice"),
    // Contacts / Users
    ("telegram:accept-contact", "contacts.acceptContact"),
    ("telegram:block-contact", "contacts.block"),
    ("telegram:block-from-replies", "contacts.blockFromReplies"),
    ("telegram:delete-by-phones", "contacts.deleteByPhones"),
    ("telegram:delete-contacts", "contacts.deleteContacts"),
    ("telegram:export-contact-token", "contacts.exportContactToken"),
    ("telegram:export-no-paid-messages-token", "contacts.exportNoPaidMessagesToken"),
    ("telegram:get-contact-ids", "contacts.getContactIDs"),
    ("telegram:get-contact-statuses", "contacts.getStatuses"),
    ("telegram:get-located", "contacts.getLocated"),
    ("telegram:get-saved-contacts", "contacts.getSaved"),
    ("telegram:get-sponsored-peers", "contacts.getSponsoredPeers"),
    ("telegram:import-contact-token", "contacts.importContactToken"),
    ("telegram:import-no-paid-messages-token", "contacts.importNoPaidMessagesToken"),
    ("telegram:reset-saved-contacts", "contacts.resetSaved"),
    ("telegram:reset-top-peer-rating", "contacts.resetTopPeerRating"),
    ("telegram:resolve-phone", "contacts.resolvePhone"),
    ("telegram:set-blocked", "contacts.setBlocked"),
    ("telegram:toggle-top-peers", "contacts.toggleTopPeers"),
    ("telegram:update-contact-note", "contacts.updateContactNote"),
    ("telegram:get-users", "users.getUsers"),
    ("telegram:get-user-saved-music", "users.getSavedMusic"),
    ("telegram:get-user-saved-music-by-id", "users.getSavedMusicByID"),
    ("telegram:suggest-birthday", "users.suggestBirthday"),
    // Messaging / Stickers / QuickReplies / Stories / Chatlists / System
    ("telegram:messaging-get-history", "messages.getHistory"),
    ("telegram:messages:search-messages-raw", "messages.search"),
    ("telegram:messaging-search-global", "messages.searchGlobal"),
    ("telegram:messaging-send-reaction", "messages.sendReaction"),
    ("telegram:messaging-stories-get-peer-stories", "stories.getPeerStories"),
    ("telegram:messaging-stories-send-story", "stories.sendStory"),
    ("telegram:get-inline-bot-results", "messages.getInlineBotResults"),
    ("telegram:send-inline-bot-result", "messages.sendInlineBotResult"),
    ("telegram:get-default-history-ttl", "messages.getDefaultHistoryTTL"),
    ("telegram:set-default-history-ttl", "messages.setDefaultHistoryTTL"),
    ("telegram:set-history-ttl", "messages.setHistoryTTL"),
    ("telegram:set-chat-theme", "messages.setChatTheme"),
    ("telegram:set-chat-wallpaper", "messages.setChatWallPaper"),
    ("telegram:get-quick-replies", "messages.getQuickReplies"),
    ("telegram:send-quick-reply-messages", "messages.sendQuickReplyMessages"),
    ("telegram:edit-quick-reply-shortcut", "messages.editQuickReplyShortcut"),
    ("telegram:delete-quick-reply-shortcut", "messages.deleteQuickReplyShortcut"),
    ("telegram:get-sponsored-messages", "messages.getSponsoredMessages"),
    ("telegram:view-sponsored-message", "messages.viewSponsoredMessage"),
    ("telegram:click-sponsored-message", "messages.clickSponsoredMessage"),
    ("telegram:report-sponsored-message", "messages.reportSponsoredMessage"),
    ("telegram:restrict-sponsored-messages", "channels.restrictSponsoredMessages"),
    ("telegram:transcribe-audio", "messages.transcribeAudio"),
    ("telegram:get-game-high-scores", "messages.getGameHighScores"),
    ("telegram:set-game-score", "messages.setGameScore"),
    ("telegram:send-paid-media", "messages.sendMedia"),
    ("telegram:edit-close-friends", "contacts.editCloseFriends"),
    // Stickers
    ("telegram:create-sticker-set", "stickers.createStickerSet"),
    ("telegram:add-sticker-to-set", "stickers.addStickerToSet"),
    ("telegram:remove-sticker-from-set", "stickers.removeStickerFromSet"),
    ("telegram:change-sticker-position", "stickers.changeStickerPosition"),
    ("telegram:check-sticker-short-name", "stickers.checkShortName"),
    ("telegram:suggest-sticker-short-name", "stickers.suggestShortName"),
    ("telegram:rename-stickerset", "stickers.renameStickerSet"),
    ("telegram:delete-stickerset", "stickers.deleteStickerSet"),
    // Chatlists / Help / Phone / Stats
    ("telegram:check-chatlist-invite", "chatlists.checkChatlistInvite"),
    ("telegram:join-chatlist-invite", "chatlists.joinChatlistInvite"),
    ("telegram:get-passport-config", "help.getPassportConfig"),
    ("telegram:system-get-config", "help.getConfig"),
    ("telegram:system-get-app-config", "help.getAppConfig"),
    ("telegram:system-get-nearest-dc", "help.getNearestDc"),
    ("telegram:system-phone-get-call-config", "phone.getCallConfig"),
    ("telegram:system-stats-get-broadcast-stats", "stats.getBroadcastStats"),
    ("telegram:system-chatlists-get-exported-invites", "chatlists.getExportedInvites"),
    // Payments / Stars / Gifts / Ton / Wallet / Fragment
    ("telegram:payment-get-payment-form", "payments.getPaymentForm"),
    ("telegram:payment-get-stars-status", "payments.getStarsStatus"),
    ("telegram:payment-get-stars-transactions", "payments.getStarsTransactions"),
    ("telegram:payment-get-stars-topup-options", "payments.getStarsTopupOptions"),
    ("telegram:payment-get-star-gifts", "payments.getStarGifts"),
    ("telegram:payment-get-saved-star-gifts", "payments.getSavedStarGifts"),
    ("telegram:payment-get-stars-revenue-stats", "payments.getStarsRevenueStats"),
    ("telegram:payment-get-connected-star-ref-bots", "payments.getConnectedStarRefBots"),
    ("telegram:payment-connect-star-ref-bot", "payments.connectStarRefBot"),
    ("telegram:payment-send-stars-form", "payments.sendStarsForm"),
    ("telegram:get-stars-subscriptions", "payments.getStarsSubscriptions"),
    ("telegram:change-stars-subscription", "payments.changeStarsSubscription"),
    ("telegram:get-giveaway-info", "payments.getGiveawayInfo"),
    ("telegram:check-can-send-gift", "payments.checkCanSendGift"),
    ("telegram:toggle-save-star-gift", "payments.saveStarGift"),
    ("telegram:toggle-paid-reaction-privacy", "messages.togglePaidReactionPrivacy"),
    ("telegram:get-collectible-info", "fragment.getCollectibleInfo"),
    ("telegram:perform-ton-api-request", "toncenter.performApiRequest"),
    ("telegram:get-ton-streaming-url", "toncenter.getStreamingUrl"),
    ("telegram:get-onramp-providers", "payments.getOnrampProviders"),
    ("telegram:get-onramp-base-currencies", "payments.getOnrampBaseCurrencies"),
    ("telegram:get-onramp-availability", "payments.getOnrampAvailability"),
    ("telegram:get-onramp-limits", "payments.getOnrampLimits"),
    ("telegram:get-onramp-quote", "payments.getOnrampQuote"),
    ("telegram:create-onramp-session", "payments.createOnrampSession"),
    ("telegram:get-wallet-state", "wallet.getState"),
    ("telegram:get-wallet-user-addresses", "wallet.getUserAddresses"),
    ("telegram:get-wallet-transactions", "wallet.getTransactions"),
    ("telegram:get-wallet-nfts", "wallet.getNfts"),
    ("telegram:get-ton-connect-sessions", "wallet.tonConnectGetSessions"),
    ("telegram:create-ton-connect-session", "wallet.tonConnectCreateSession"),
    ("telegram:close-ton-connect-session", "wallet.tonConnectCloseSession"),
];

fn lookup_tl_alias(channel: &str) -> Option<&'static str> {
    CHANNEL_TL_ALIASES
        .iter()
        .find(|(ch, _)| *ch == channel)
        .map(|(_, tl)| *tl)
}

fn lookup_bare_tl_method(channel: &str) -> Option<&'static str> {
    let rest = channel.strip_prefix("telegram:")?;
    if rest.contains(':') {
        return None;
    }
    let norm: String = rest
        .chars()
        .filter(|&c| c != '-' && c != '_')
        .map(|c| c.to_ascii_lowercase())
        .collect();
    if norm.is_empty() {
        return None;
    }
    raw_rpc::TL_FUNCTIONS
        .iter()
        .find(|m| {
            let bare = m.tl_name.split('.').next_back().unwrap_or(m.tl_name);
            let bare_norm: String = bare
                .chars()
                .filter(|&c| c != '_')
                .map(|c| c.to_ascii_lowercase())
                .collect();
            bare_norm == norm
        })
        .map(|m| m.tl_name)
}

pub fn is_channel_supported(channel: &str) -> bool {
    if LOCAL_AND_HIGH_LEVEL_CHANNELS.contains(&channel)
        || LAYER_234_COMPAT_RAW_CHANNELS.contains(&channel)
    {
        return true;
    }
    if lookup_tl_alias(channel).is_some() {
        return true;
    }
    if raw_rpc::lookup_function_meta(channel).is_some() {
        return true;
    }
    lookup_bare_tl_method(channel).is_some()
}

pub fn rate_limit_account_hint(channel: &str, args: &Value) -> Option<String> {
    if let Some(obj) = arg_obj(args) {
        for key in ["accountId", "account_id"] {
            if let Some(val) = obj.get(key) {
                let s = match val {
                    Value::String(st) => st.trim().to_string(),
                    Value::Number(n) => n.to_string(),
                    _ => String::new(),
                };
                if !s.is_empty() {
                    return Some(s);
                }
            }
        }
        return None;
    }

    if channel.starts_with("telegram:")
        && !matches!(
            channel,
            "telegram:start-phone-auth"
                | "telegram:complete-phone-auth"
                | "telegram:login-bot"
                | "telegram:start-qr-auth"
                | "telegram:cancel-qr-auth"
                | "telegram:submit-qr-password"
                | "telegram:decrypt-account-export"
                | "telegram:test-proxy-ping"
                | "telegram:resolve-doh"
                | "telegram:open-mini-app"
                | "telegram:select-download-directory"
                | "telegram:decode-waveform"
                | "telegram:encode-waveform"
                | "telegram:register-ephemeral-media"
                | "telegram:mark-ephemeral-played"
                | "telegram:generate-secret-chat-dh"
                | "telegram:compute-secret-chat-auth"
                | "telegram:set-user-tracking"
        )
    {
        if let Value::Array(arr) = args {
            if let Some(first) = arr.first() {
                let s = match first {
                    Value::String(st) => st.trim().to_string(),
                    Value::Number(n) => n.to_string(),
                    _ => String::new(),
                };
                if !s.is_empty()
                    && s.len() <= 32
                    && s.chars()
                        .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
                {
                    return Some(s);
                }
            }
        }
    }
    None
}

pub async fn dispatch_ipc(
    app: &AppHandle,
    caller_win: Option<&WebviewWindow>,
    runtime: &Arc<AppRuntime>,
    channel: &str,
    args: &Value,
) -> Result<Value, String> {
    let account_hint = rate_limit_account_hint(channel, args);
    runtime
        .ipc_filter
        .check_rate_limit(channel, account_hint.as_deref())?;

    if channel != "passcode:get-status" {
        if let Ok(mut g) = runtime.passcode_guard.lock() {
            g.record_activity();
        }
    }

    let result = dispatch_ipc_inner(app, caller_win, runtime, channel, args).await;
    if let Err(ref err) = result {
        let safe_err = runtime.ipc_filter.sanitize_error(err, false);
        runtime.push_log(&format!("[IPC:{channel}] {safe_err}"));
        return Err(safe_err);
    }
    result
}

async fn dispatch_ipc_inner(
    app: &AppHandle,
    caller_win: Option<&WebviewWindow>,
    runtime: &Arc<AppRuntime>,
    channel: &str,
    args: &Value,
) -> Result<Value, String> {
    // 1. Window, Dialog, Notifications, Mini App
    if matches!(
        channel,
        "window:minimize"
            | "window:maximize"
            | "window:is-maximized"
            | "window:close"
            | "window:request-close"
            | "window:confirm-close"
            | "window:focus"
            | "window:flash"
            | "window:show-titlebar-menu"
            | "window:open-account-window"
            | "window:open-news"
            | "notifications:sync"
            | "notifications:ready"
            | "notifications:dispatch-action"
            | "telegram:open-mini-app"
            | "dialog:open-file"
            | "telegram:select-download-directory"
    ) {
        return handle_window_ipc(app, caller_win, runtime, channel, args).await;
    }

    // 2. App / Web / MCP / Passcode / Privacy / Proxy / System
    match channel {
        "app:get-version" => {
            return Ok(Value::String(env!("CARGO_PKG_VERSION").to_string()));
        }

        "web:get-link-preview" => {
            let url = arg_str(args, &["url"], 0)?;
            let account_id = arg_opt_nonempty_str(args, &["accountId", "account_id"], 1);
            if let Some(acc) = account_id {
                let mut params = Map::new();
                params.insert("message".to_string(), Value::String(url.clone()));
                if let Ok(v) = raw_rpc::invoke_mtproto_rpc(
                    &runtime.mtproto_pool,
                    &acc,
                    "messages.getWebPagePreview",
                    Value::Object(params),
                )
                .await
                {
                    if let Some(mtproto_preview) =
                        instant_view::parse_mtproto_webpage_preview(&url, &v)
                    {
                        return serde_json::to_value(mtproto_preview).map_err(|e| e.to_string());
                    }
                }
            }
            let preview = runtime.link_preview.get_preview(&url).await;
            return serde_json::to_value(preview).map_err(|e| e.to_string());
        }

        // MCP
        "mcp:get-status" => return Ok(runtime.mcp_server.get_status()),
        "mcp:get-config" => {
            return serde_json::to_value(runtime.mcp_server.get_config()).map_err(|e| e.to_string());
        }
        "mcp:update-config" => {
            let partial = arg_val(args, &["config", "partial"], 0)
                .cloned()
                .unwrap_or_else(|| json!({}));
            let updated = runtime.mcp_server.update_config(partial).await?;
            return serde_json::to_value(updated).map_err(|e| e.to_string());
        }
        "mcp:get-config-snippets" => {
            let bridge_path = resolve_mcp_bridge_path(app);
            return Ok(runtime.mcp_server.get_config_snippets(&bridge_path));
        }

        // Passcode
        "passcode:get-status" => {
            let status = runtime
                .passcode_guard
                .lock()
                .map_err(|_| "Passcode lock poisoned".to_string())?
                .get_status();
            return serde_json::to_value(status).map_err(|e| e.to_string());
        }
        "passcode:set" => {
            let new_pass = arg_str_raw(args, &["newPasscode", "new_passcode"], 0)?;
            let cur_pass = arg_opt_str(args, &["currentPasscode", "current_passcode"], 1);
            let res = runtime
                .passcode_guard
                .lock()
                .map_err(|_| "Passcode lock poisoned".to_string())?
                .set_passcode(&new_pass, cur_pass.as_deref());
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "passcode:remove" => {
            let cur_pass = arg_str_raw(args, &["currentPasscode", "current_passcode"], 0)?;
            let res = runtime
                .passcode_guard
                .lock()
                .map_err(|_| "Passcode lock poisoned".to_string())?
                .disable_passcode(&cur_pass);
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "passcode:unlock" => {
            let passcode = arg_str_raw(args, &["passcode"], 0)?;
            let res = runtime
                .passcode_guard
                .lock()
                .map_err(|_| "Passcode lock poisoned".to_string())?
                .unlock(&passcode);
            if res.success {
                let main_win = app.get_webview_window("main");
                if let Ok(mut pg) = runtime.privacy_guard.lock() {
                    let _ = pg.set_protection("passcode_lock", false, main_win.as_ref());
                }
            }
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "passcode:lock" => {
            if let Ok(mut g) = runtime.passcode_guard.lock() {
                g.lock();
            }
            let main_win = app.get_webview_window("main");
            if let Ok(mut pg) = runtime.privacy_guard.lock() {
                let _ = pg.set_protection("passcode_lock", true, main_win.as_ref());
            }
            return Ok(Value::Bool(true));
        }
        "passcode:set-autolock-minutes" => {
            let minutes = arg_u64(args, &["minutes"], 0).unwrap_or(5) as u32;
            let res = runtime
                .passcode_guard
                .lock()
                .map_err(|_| "Passcode lock poisoned".to_string())?
                .set_auto_lock_minutes(minutes);
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }

        // Privacy
        "privacy:set-content-protection" => {
            let reason = arg_str(args, &["reason"], 0)?;
            let enable = arg_bool(args, &["enable"], 1).unwrap_or(false);
            let main_win = caller_win
                .cloned()
                .or_else(|| app.get_webview_window("main"));
            let protected = runtime
                .privacy_guard
                .lock()
                .map_err(|_| "Privacy guard lock poisoned".to_string())?
                .set_protection(&reason, enable, main_win.as_ref())?;
            return Ok(Value::Bool(protected));
        }
        "privacy:get-content-protection-status" => {
            let status = runtime
                .privacy_guard
                .lock()
                .map_err(|_| "Privacy guard lock poisoned".to_string())?
                .get_status();
            return serde_json::to_value(status).map_err(|e| e.to_string());
        }

        // Proxy & WARP
        "proxy:parse-url" => {
            let url = arg_str(args, &["url"], 0)?;
            let parsed = ProxyManager::parse_proxy_url_or_text(&url, None);
            return serde_json::to_value(parsed).map_err(|e| e.to_string());
        }
        "proxy:to-shareable-url" => {
            let proxy: ProxyConfig = arg_typed(args, &["proxy"], 0)
                .ok_or_else(|| "Missing proxy object".to_string())?;
            return Ok(Value::String(ProxyManager::to_shareable_url(&proxy)));
        }
        "proxy:start-auto-harvest" => {
            let interval_ms = arg_u64(args, &["intervalMs", "interval_ms"], 0).unwrap_or(300_000);
            runtime.start_auto_harvest_loop(app.clone(), interval_ms).await;
            return serde_json::to_value(runtime.proxy_harvester.get_status())
                .map_err(|e| e.to_string());
        }
        "proxy:stop-auto-harvest" => {
            runtime.stop_auto_harvest_loop().await;
            return serde_json::to_value(runtime.proxy_harvester.get_status())
                .map_err(|e| e.to_string());
        }
        "proxy:harvest-now" => {
            let channels = arg_str_vec(args, &["channels"], 0);
            let ch_opt = if channels.is_empty() {
                None
            } else {
                Some(channels.as_slice())
            };
            let list = runtime.proxy_harvester.harvest_now(ch_opt).await;
            let _ = app.emit("proxy:harvested-updated", json!({ "proxies": list }));
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "proxy:get-harvested-proxies" => {
            return serde_json::to_value(runtime.proxy_harvester.get_cached_proxies())
                .map_err(|e| e.to_string());
        }
        "proxy:get-distinct-proxy" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let mut map = runtime
                .proxy_harvester
                .distribute_proxies_to_accounts(std::slice::from_ref(&account_id));
            let picked = map.remove(&account_id).flatten();
            return serde_json::to_value(picked).map_err(|e| e.to_string());
        }
        "proxy:distribute-to-accounts" => {
            let mut cfg = config_repo::get_config(&runtime.db).unwrap_or_default();
            let req_ids = arg_str_vec(args, &["accountIds", "account_ids"], 0);
            let target_ids: Vec<String> = if req_ids.is_empty() {
                cfg.accounts.iter().map(|a| a.id.clone()).collect()
            } else {
                req_ids
            };
            let assignments = runtime
                .proxy_harvester
                .distribute_proxies_to_accounts(&target_ids);
            for acc in &mut cfg.accounts {
                if let Some(proxy_opt) = assignments.get(&acc.id) {
                    acc.proxy_config = proxy_opt.clone();
                }
            }
            let _ = config_repo::save_config(&runtime.db, &cfg);
            let pool = Arc::clone(&runtime.mtproto_pool);
            for acc in &cfg.accounts {
                if assignments.contains_key(&acc.id) {
                    let p = Arc::clone(&pool);
                    let a = acc.clone();
                    tokio::spawn(async move {
                        let _ = p.connect_saved_account(a, false, 0).await;
                    });
                }
            }
            let safe: Vec<_> = cfg.accounts.iter().map(sanitize_account_info).collect();
            return serde_json::to_value(safe).map_err(|e| e.to_string());
        }
        "proxy:get-harvest-status" => {
            return serde_json::to_value(runtime.proxy_harvester.get_status())
                .map_err(|e| e.to_string());
        }
        "proxy:get-detailed-health" => {
            return serde_json::to_value(runtime.proxy_harvester.get_detailed_health())
                .map_err(|e| e.to_string());
        }
        "proxy:toggle-warp" => {
            let enabled = arg_bool(args, &["enabled"], 0);
            let account_id = arg_opt_str(args, &["accountId", "account_id"], 1)
                .unwrap_or_else(|| "global".to_string());
            let status = runtime.warp_manager.toggle_warp(enabled, &account_id).await;
            return serde_json::to_value(status).map_err(|e| e.to_string());
        }
        "proxy:get-warp-status" => {
            let account_id = arg_opt_str(args, &["accountId", "account_id"], 0)
                .unwrap_or_else(|| "global".to_string());
            let status = runtime.warp_manager.get_warp_status(&account_id);
            return serde_json::to_value(status).map_err(|e| e.to_string());
        }
        "proxy:benchmark-proxies" => {
            let proxies: Vec<ProxyConfig> = arg_typed(args, &["proxies"], 0)
                .unwrap_or_else(|| {
                    config_repo::get_config(&runtime.db)
                        .map(|c| c.proxies)
                        .unwrap_or_default()
                });
            let bench = ProxyManager::benchmark_proxies(&proxies).await;
            return serde_json::to_value(bench).map_err(|e| e.to_string());
        }
        "proxy:rotate-account-proxy" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let mut candidates = runtime.proxy_harvester.get_cached_proxies();
            if candidates.is_empty() {
                candidates = config_repo::get_config(&runtime.db)
                    .map(|c| c.proxies)
                    .unwrap_or_default();
            }
            let bench = ProxyManager::benchmark_proxies(&candidates).await;
            let best = bench.into_iter().find(|p| p.ping_ms.is_some());
            if let Some(ref b) = best {
                let _ = runtime
                    .mtproto_pool
                    .set_account_proxy(&account_id, Some(b.clone()))
                    .await;
            }
            return serde_json::to_value(best).map_err(|e| e.to_string());
        }

        // System
        "system:check-for-updates" => {
            let active_proxy = config_repo::get_config(&runtime.db)
                .ok()
                .and_then(|c| c.proxies.into_iter().find(|p| p.enabled));
            let info = runtime
                .updater
                .check_for_updates(active_proxy.as_ref(), Some(&runtime.proxy_manager))
                .await;
            if let Some(ref upd) = info {
                if upd.has_update {
                    let _ = app.emit("app:update-available", upd);
                }
            }
            return serde_json::to_value(info).map_err(|e| e.to_string());
        }
        "system:install-update" => {
            let download_url = arg_str(args, &["downloadUrl", "download_url"], 0)?;
            let version = arg_opt_nonempty_str(args, &["version"], 1);
            let exe_path = std::env::current_exe().map_err(|e| e.to_string())?;
            let install_dir = exe_path
                .parent()
                .map(Path::to_path_buf)
                .unwrap_or_else(|| runtime.paths.data_dir.clone());
            let active_proxy = config_repo::get_config(&runtime.db)
                .ok()
                .and_then(|c| c.proxies.into_iter().find(|p| p.enabled));
            let app_clone = app.clone();
            match runtime
                .updater
                .perform_portable_update(
                    &download_url,
                    &install_dir,
                    &runtime.paths.data_dir,
                    &exe_path,
                    version.as_deref(),
                    active_proxy.as_ref(),
                    Some(&runtime.proxy_manager),
                    move |progress| {
                        let _ = app_clone.emit("app:update-progress", &progress);
                    },
                )
                .await
            {
                Ok(()) => return Ok(json!({ "success": true })),
                Err(e) => return Ok(json!({ "success": false, "error": e })),
            }
        }
        "system:save-temp-file" | "temp:save-file" => {
            let filename = arg_opt_nonempty_str(args, &["filename"], 1)
                .unwrap_or_else(|| "temp_media.bin".to_string());
            let bytes = extract_byte_buffer(arg_val(args, &["buffer"], 0))?;
            let guardrails = runtime
                .storage_guardrails
                .read()
                .map_err(|_| "Storage guardrails lock poisoned".to_string())?;
            let saved = guardrails.save_temp_file(&filename, &bytes)?;
            return Ok(Value::String(saved.to_string_lossy().to_string()));
        }
        "system:show-in-folder" => {
            let file_path = arg_str(args, &["filePath", "file_path"], 0)?;
            let path = PathBuf::from(&file_path);
            let allowed = runtime
                .storage_guardrails
                .read()
                .map(|g| g.is_path_within_authorized_bounds(&path))
                .unwrap_or(false);
            if !allowed || !path.exists() {
                return Ok(Value::Bool(false));
            }
            let ok = reveal_in_file_manager(&path);
            return Ok(Value::Bool(ok));
        }
        "system:open-external" => {
            let raw_url = arg_str(args, &["url"], 0)?;
            let normalized = normalize_external_url(&raw_url)?;
            let _ = app.opener().open_url(normalized, None::<&str>);
            return Ok(Value::Null);
        }
        "system:get-portable-data-path" => {
            return Ok(Value::String(
                runtime.paths.data_dir.to_string_lossy().to_string(),
            ));
        }
        "system:get-portable-locator" => {
            let loc = locator::read_portable_locator_at(&runtime.paths.locator_file);
            return serde_json::to_value(loc).map_err(|e| e.to_string());
        }
        "system:sync-from-portable" => {
            let source_path = arg_str(args, &["sourceDataPath", "source_data_path"], 0)?;
            let src = PathBuf::from(&source_path);
            if !StorageGuardrails::is_safe_directory_for_sync(&src) {
                return Ok(json!({ "success": false, "error": "Invalid or restricted source directory" }));
            }
            let target_dir = &runtime.paths.data_dir;
            if src == *target_dir {
                return Ok(json!({ "success": false, "error": "Source and destination are the same folder" }));
            }
            let src_paths = locator::DataPaths::from_data_dir(src);
            if let Err(e) = crate::storage::migrator::migrate_background_async(
                Arc::clone(&runtime.db),
                src_paths,
            )
            .await
            {
                return Ok(json!({ "success": false, "error": e }));
            }
            return Ok(json!({ "success": true }));
        }
        "system:get-sqlite-status" => {
            let status = runtime.db.with_reader(|conn| {
                let jm: String = conn
                    .query_row("PRAGMA journal_mode;", [], |r| r.get(0))
                    .unwrap_or_else(|_| "wal".to_string());
                let sync: i64 = conn
                    .query_row("PRAGMA synchronous;", [], |r| r.get(0))
                    .unwrap_or(1);
                let bt: i64 = conn
                    .query_row("PRAGMA busy_timeout;", [], |r| r.get(0))
                    .unwrap_or(5000);
                let cs: i64 = conn
                    .query_row("PRAGMA cache_size;", [], |r| r.get(0))
                    .unwrap_or(-64000);
                let ts: i64 = conn
                    .query_row("PRAGMA temp_store;", [], |r| r.get(0))
                    .unwrap_or(2);
                let ms: i64 = conn
                    .query_row("PRAGMA mmap_size;", [], |r| r.get(0))
                    .unwrap_or(268435456);
                let fk: i64 = conn
                    .query_row("PRAGMA foreign_keys;", [], |r| r.get(0))
                    .unwrap_or(1);
                Ok(json!({
                    "journalMode": jm,
                    "synchronous": sync,
                    "busyTimeout": bt,
                    "cacheSize": cs,
                    "tempStore": ts,
                    "mmapSize": ms,
                    "foreignKeys": fk != 0,
                }))
            })?;
            return Ok(status);
        }
        "system:get-sqlite-deadlock-telemetry" => {
            return Ok(runtime.db.deadlock_telemetry_json());
        }
        "system:get-crash-reports" => {
            let crash_dir = runtime.paths.data_dir.join("crash_dumps");
            let mut reports: Vec<(i64, Value)> = Vec::new();
            if crash_dir.is_dir() {
                if let Ok(entries) = std::fs::read_dir(&crash_dir) {
                    for entry in entries.flatten() {
                        let p = entry.path();
                        if !p.is_file() {
                            continue;
                        }
                        let name = entry.file_name().to_string_lossy().to_string();
                        let meta = entry.metadata().ok();
                        let size = meta.as_ref().map(|m| m.len()).unwrap_or(0);
                        let mtime_ms = meta
                            .as_ref()
                            .and_then(|m| m.modified().ok())
                            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                            .map(|d| d.as_millis() as i64)
                            .unwrap_or(0);

                        if let Ok(raw) = std::fs::read_to_string(&p) {
                            if let Ok(parsed) = serde_json::from_str::<Value>(&raw) {
                                let mut redacted = runtime.ipc_filter.redact_value(&parsed, false);
                                let ts = redacted
                                    .get("timestamp")
                                    .and_then(|v| v.as_i64())
                                    .unwrap_or(mtime_ms);
                                if let Some(obj) = redacted.as_object_mut() {
                                    obj.entry("name").or_insert_with(|| Value::String(name.clone()));
                                    obj.entry("path")
                                        .or_insert_with(|| Value::String(p.to_string_lossy().to_string()));
                                    obj.entry("size").or_insert_with(|| Value::Number(size.into()));
                                }
                                reports.push((ts, redacted));
                                continue;
                            }
                        }

                        reports.push((
                            mtime_ms,
                            json!({
                                "id": name.trim_end_matches(".json"),
                                "timestamp": mtime_ms,
                                "name": name,
                                "path": p.to_string_lossy(),
                                "size": size,
                            }),
                        ));
                    }
                }
            }
            reports.sort_by(|a, b| b.0.cmp(&a.0));
            return Ok(Value::Array(reports.into_iter().map(|(_, v)| v).collect()));
        }
        "system:purge-crash-reports" => {
            let crash_dir = runtime.paths.data_dir.join("crash_dumps");
            let mut removed = 0u64;
            if crash_dir.is_dir() {
                if let Ok(entries) = std::fs::read_dir(&crash_dir) {
                    for entry in entries.flatten() {
                        if entry.path().is_file() && std::fs::remove_file(entry.path()).is_ok() {
                            removed += 1;
                        }
                    }
                }
            }
            return Ok(json!({ "success": true, "purgedCount": removed }));
        }
        "system:get-logs" => {
            let max_lines = arg_usize(args, &["maxLines", "max_lines"], 0).unwrap_or(200);
            return Ok(runtime.read_recent_logs(max_lines));
        }
        "system:open-logs-folder" => {
            let log_dir = runtime.paths.data_dir.join("logs");
            let _ = std::fs::create_dir_all(&log_dir);
            let _ = app
                .opener()
                .open_path(log_dir.to_string_lossy().as_ref(), None::<&str>);
            return Ok(Value::String(log_dir.to_string_lossy().to_string()));
        }
        "system:log-renderer-error" => {
            let msg = arg_opt_str(args, &["message"], 0).unwrap_or_default();
            let stack = arg_opt_str(args, &["stack"], 1).unwrap_or_default();
            runtime.push_log(&format!("[Renderer Error] {msg} {stack}"));
            return Ok(Value::Null);
        }
        "system:copy-to-clipboard" => {
            let text = arg_opt_str(args, &["text"], 0).unwrap_or_default();
            let is_sensitive = arg_bool(args, &["isSensitive", "is_sensitive"], 1);
            let ttl_ms = arg_u64(args, &["ttlMs", "ttl_ms"], 2);
            let ok = ClipboardService::write_text(&text, is_sensitive, ttl_ms).unwrap_or(false);
            return Ok(Value::Bool(ok));
        }
        "system:copy-image-to-clipboard" => {
            let file_path = arg_opt_nonempty_str(args, &["filePath", "file_path"], 0);
            let data_url = arg_opt_nonempty_str(args, &["dataUrl", "data_url"], 1);
            let ok = if let Some(fp) = file_path {
                ClipboardService::write_image_from_path(&fp).unwrap_or(false)
            } else if let Some(du) = data_url {
                ClipboardService::write_image_from_data_url(&du).unwrap_or(false)
            } else {
                false
            };
            return Ok(Value::Bool(ok));
        }
        "system:save-image-to-file" => {
            let file_path = arg_opt_nonempty_str(args, &["filePath", "file_path"], 0);
            let data_url = arg_opt_nonempty_str(args, &["dataUrl", "data_url"], 1);
            let default_name = arg_opt_nonempty_str(args, &["defaultName", "default_name"], 2)
                .unwrap_or_else(|| format!("image_{}.jpg", chrono::Utc::now().timestamp_millis()));
            let Some(dest) = save_file_dialog_native(
                "Save Image As",
                &default_name,
                "Images (*.jpg;*.png;*.webp)|*.jpg;*.png;*.webp|All Files (*.*)|*.*",
            )
            .await?
            else {
                return Ok(json!({ "success": false, "canceled": true }));
            };

            if let Some(fp) = file_path {
                let resolved = if fp.starts_with("guidegram-media://")
                    || fp.starts_with("http://guidegram-media.localhost")
                    || fp.starts_with("https://guidegram-media.localhost")
                {
                    resolve_media_url_to_path(&fp)?
                } else {
                    PathBuf::from(&fp)
                };
                std::fs::copy(&resolved, &dest)
                    .map_err(|e| format!("Failed saving image: {e}"))?;
                return Ok(json!({ "success": true, "filePath": dest }));
            }
            if let Some(du) = data_url {
                let b64 = du
                    .split_once(";base64,")
                    .map(|(_, p)| p)
                    .unwrap_or(du.as_str());
                let bytes = BASE64
                    .decode(b64.trim())
                    .map_err(|e| format!("Invalid image base64: {e}"))?;
                std::fs::write(&dest, &bytes)
                    .map_err(|e| format!("Failed writing image: {e}"))?;
                return Ok(json!({ "success": true, "filePath": dest }));
            }
            return Ok(json!({ "success": false, "error": "No image source provided" }));
        }
        "system:get-rate-limit-metrics" => {
            let metrics = runtime.ipc_filter.rate_limiter().get_metrics();
            return serde_json::to_value(metrics).map_err(|e| e.to_string());
        }
        "system:get-media-stream-telemetry" => {
            return Ok(crate::media::protocol::media_stream_telemetry_json());
        }
        "system:get-network-reconnect-telemetry" => {
            let connected = runtime.mtproto_pool.list_connected_accounts().len();
            return Ok(json!({
                "connectedAccounts": connected,
                "nativeMtproto": true,
            }));
        }
        "system:sanitize-dropped-file" => {
            return Ok(sanitize_dropped_file_impl(runtime, args));
        }
        "system:sanitize-dropped-text" => {
            return Ok(sanitize_dropped_text_impl(runtime, args));
        }
        "system:get-drag-drop-telemetry" => {
            let tel = runtime
                .drag_drop_telemetry
                .lock()
                .map(|g| g.clone())
                .unwrap_or_default();
            return serde_json::to_value(tel).map_err(|e| e.to_string());
        }
        "system:get-memory-pressure-telemetry" => {
            return Ok(runtime.get_memory_pressure_telemetry());
        }
        "system:force-memory-cleanup" => {
            return Ok(runtime.force_memory_cleanup(Some(app)));
        }
        "system:get-ipc-redaction-telemetry" => {
            return serde_json::to_value(runtime.ipc_filter.get_redaction_telemetry())
                .map_err(|e| e.to_string());
        }
        "system:redact-ipc-payload" => {
            let payload = arg_pos(args, 0).cloned().unwrap_or(Value::Null);
            let mask_phones = arg_pos(args, 1)
                .and_then(|v| v.get("maskPhoneNumbers"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            return Ok(runtime.ipc_filter.redact_value(&payload, mask_phones));
        }
        "system:reset-ipc-redaction-telemetry" => {
            runtime.ipc_filter.reset_redaction_telemetry();
            return Ok(json!({ "ok": true }));
        }
        "system:get-ipc-security-telemetry" => {
            let mut tel = runtime.ipc_filter.get_telemetry_json();
            if let Some(obj) = tel.as_object_mut() {
                obj.insert(
                    "rateLimiter".to_string(),
                    serde_json::to_value(runtime.ipc_filter.rate_limiter().get_metrics())
                        .unwrap_or(Value::Null),
                );
                obj.insert(
                    "redaction".to_string(),
                    serde_json::to_value(runtime.ipc_filter.get_redaction_telemetry())
                        .unwrap_or(Value::Null),
                );
            }
            return Ok(tel);
        }
        "system:get-account-vault-telemetry" => {
            return Ok(runtime.get_account_vault_telemetry());
        }
        "system:get-integrity-report" => {
            return Ok(runtime.get_integrity_report());
        }
        "system:get-power-lifecycle-telemetry" => {
            return Ok(runtime.get_power_lifecycle_telemetry());
        }
        "system:simulate-power-suspend" => {
            return Ok(runtime.handle_power_suspend(Some(app)));
        }
        "system:simulate-power-resume" => {
            let sleep_ms = arg_u64(args, &["sleepDurationMs", "sleep_duration_ms"], 0);
            return Ok(runtime.handle_power_resume(Some(app), sleep_ms).await);
        }

        _ => {}
    }

    // 3. High-level & specialized Telegram / Storage / Crypto channels
    dispatch_telegram_channel(app, runtime, channel, args).await
}

async fn dispatch_telegram_channel(
    app: &AppHandle,
    runtime: &Arc<AppRuntime>,
    channel: &str,
    args: &Value,
) -> Result<Value, String> {
    let pool = &runtime.mtproto_pool;

    match channel {
        // --- Raw & Meta ---
        "telegram:invoke-mtproto-rpc" => {
            let account_id =
                runtime.resolve_default_account_id(arg_opt_nonempty_str(args, &["accountId", "account_id"], 0))?;
            let method = arg_str(args, &["method"], 1)?;
            let params = arg_val(args, &["params"], 2)
                .cloned()
                .unwrap_or_else(|| json!({}));
            return raw_rpc::invoke_mtproto_rpc(pool, &account_id, &method, params).await;
        }
        "telegram:get-all-mtproto-methods" => {
            return serde_json::to_value(raw_rpc::get_all_mtproto_methods())
                .map_err(|e| e.to_string());
        }
        "telegram:get-mtproto-status" | "telegram:get-mtproto-audit" => {
            return Ok(build_mtproto_audit_report(runtime));
        }

        // --- Config & Accounts & Auth ---
        "telegram:get-config" => {
            let cfg = config_repo::get_config(&runtime.db).unwrap_or_default();
            return serde_json::to_value(cfg).map_err(|e| e.to_string());
        }
        "telegram:update-config" => {
            let partial = arg_val(args, &["partial"], 0)
                .cloned()
                .unwrap_or_else(|| json!({}));
            let updated = config_repo::update_config(&runtime.db, partial)?;
            if let Some(ref dl) = updated.downloads_path {
                if !dl.trim().is_empty() {
                    if let Ok(mut g) = runtime.storage_guardrails.write() {
                        g.add_allowed_root(dl);
                    }
                }
            }
            return serde_json::to_value(updated).map_err(|e| e.to_string());
        }
        "telegram:get-accounts" => {
            let mut accounts = config_repo::list_accounts(&runtime.db).unwrap_or_default();
            let connected_map: HashMap<String, _> = pool
                .list_connected_accounts()
                .into_iter()
                .map(|a| (a.id.clone(), a))
                .collect();
            for acc in &mut accounts {
                if let Some(live) = connected_map.get(&acc.id) {
                    *acc = live.clone();
                } else {
                    *acc = sanitize_account_info(acc);
                }
            }
            return serde_json::to_value(accounts).map_err(|e| e.to_string());
        }
        "telegram:save-imported-accounts" => {
            return save_imported_accounts_impl(runtime, pool, args).await;
        }
        "telegram:refresh-account-profile" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let acc = auth::refresh_account_profile(pool, &account_id).await?;
            return serde_json::to_value(acc).map_err(|e| e.to_string());
        }
        "telegram:reconnect-account" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let saved = config_repo::get_account(&runtime.db, &account_id)?
                .ok_or_else(|| format!("Account {account_id} not found."))?;
            let acc = pool.connect_saved_account(saved, true, 0).await;
            return serde_json::to_value(sanitize_account_info(&acc)).map_err(|e| e.to_string());
        }
        "telegram:reconnect-all-accounts" => {
            let pool_bg = Arc::clone(pool);
            tokio::spawn(async move {
                let _ = pool_bg.initialize_all_accounts().await;
            });
            return Ok(json!({ "ok": true }));
        }
        "telegram:start-phone-auth" => {
            let phone = arg_str(args, &["phone"], 0)?;
            let proxy: Option<ProxyConfig> = arg_typed(args, &["proxy"], 1);
            return auth::send_code(pool, &phone, proxy).await;
        }
        "telegram:complete-phone-auth" => {
            let phone = arg_str(args, &["phone"], 0)?;
            let code = arg_opt_str(args, &["code"], 1).unwrap_or_default();
            let password = arg_opt_nonempty_str(args, &["password"], 2);
            return auth::verify_code(pool, &phone, &code, password.as_deref()).await;
        }
        "telegram:login-bot" => {
            let token = arg_str(args, &["token"], 0)?;
            let proxy: Option<ProxyConfig> = arg_typed(args, &["proxy"], 1);
            let acc = auth::login_bot(pool, &token, proxy).await?;
            return serde_json::to_value(sanitize_account_info(&acc)).map_err(|e| e.to_string());
        }
        "telegram:start-qr-auth" => {
            let proxy: Option<ProxyConfig> = arg_typed(args, &["proxy"], 0);
            let payload = auth::start_qr_login(pool, proxy).await?;
            return serde_json::to_value(payload).map_err(|e| e.to_string());
        }
        "telegram:cancel-qr-auth" => {
            auth::cancel_qr_login(pool).await?;
            return Ok(Value::Null);
        }
        "telegram:submit-qr-password" => {
            let password = arg_str_raw(args, &["password"], 0)?;
            let acc = auth::submit_qr_password(pool, &password).await?;
            return serde_json::to_value(sanitize_account_info(&acc)).map_err(|e| e.to_string());
        }
        "telegram:logout-account" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            auth::logout_account(pool, &account_id).await?;
            return Ok(Value::Bool(true));
        }
        "telegram:prepare-account-export" => {
            let ids = arg_str_vec(args, &["accountIds", "account_ids"], 0);
            let sel = if ids.is_empty() { None } else { Some(ids.as_slice()) };
            let all_accounts = config_repo::list_accounts(&runtime.db).unwrap_or_default();
            let mut session_strings = HashMap::new();
            for acc in &all_accounts {
                if let Some(filter_ids) = sel {
                    if !filter_ids.contains(&acc.id) {
                        continue;
                    }
                }
                if let Ok(Some(stored)) = config_repo::get_mtproto_session(&runtime.db, &acc.id) {
                    if let Ok(encoded) =
                        crate::storage::migrator::encode_mtcute_v3_session_from_stored(&stored)
                    {
                        session_strings.insert(acc.id.clone(), encoded);
                    }
                }
            }
            let mut export_svc = runtime
                .account_export
                .lock()
                .map_err(|_| "Export lock poisoned".to_string())?;
            let res = export_svc.prepare_export(&runtime.db, sel, &session_strings)?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:cancel-account-export" => {
            if let Ok(mut export_svc) = runtime.account_export.lock() {
                export_svc.cancel_export();
            }
            return Ok(Value::Bool(true));
        }
        "telegram:decrypt-account-export" => {
            let wire_packet = arg_str_raw(args, &["wirePacket", "wire_packet", "chunks"], 0)?;
            let pin = arg_str_raw(args, &["pin"], 1)?;
            let accounts = if wire_packet.trim_start().starts_with('[') {
                let chunks: Vec<String> = serde_json::from_str(&wire_packet)
                    .map_err(|e| format!("Invalid export chunks JSON: {e}"))?;
                AccountExportService::decrypt_export_package(&chunks, &pin)?
            } else {
                AccountExportService::decrypt_export_package(&[wire_packet], &pin)?
            };
            return serde_json::to_value(accounts).map_err(|e| e.to_string());
        }
        "telegram:set-account-proxy" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let proxy: Option<ProxyConfig> = arg_typed(args, &["proxy"], 1);
            let acc = pool.set_account_proxy(&account_id, proxy).await?;
            return serde_json::to_value(sanitize_account_info(&acc)).map_err(|e| e.to_string());
        }
        "telegram:test-proxy-ping" => {
            let proxy: ProxyConfig = arg_typed(args, &["proxy"], 0)
                .or_else(|| serde_json::from_value(args.clone()).ok())
                .ok_or_else(|| "Invalid proxy payload".to_string())?;
            let ping = ProxyManager::test_proxy_ping(&proxy).await;
            return Ok(Value::Number(ping.into()));
        }
        "telegram:resolve-doh" => {
            let hostname = arg_str(args, &["hostname"], 0)?;
            let rec_str = arg_opt_str(args, &["recordType", "record_type"], 1)
                .unwrap_or_else(|| "A".to_string());
            let rtype = if rec_str.eq_ignore_ascii_case("AAAA") {
                DnsRecordType::AAAA
            } else {
                DnsRecordType::A
            };
            let ips = runtime.doh_resolver.resolve(&hostname, rtype, None).await;
            return serde_json::to_value(ips).map_err(|e| e.to_string());
        }

        // --- Cache ---
        "telegram:get-cache-stats" => {
            let stats = MediaCacheManager::get_cache_stats(&runtime.paths.data_dir);
            return serde_json::to_value(stats).map_err(|e| e.to_string());
        }
        "telegram:clear-cache" => {
            let res = MediaCacheManager::clear_cache(&runtime.paths.data_dir);
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:enforce-media-quota" => {
            let max_bytes = arg_u64(args, &["maxBytes", "max_bytes"], 0);
            let res = MediaCacheManager::enforce_media_quota(&runtime.paths.data_dir, max_bytes);
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }

        // --- Dialogs & Peers & Search & Drafts ---
        "telegram:get-cached-dialogs" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let list = dialogs::get_cached_dialogs(pool, &account_id, Some(500))?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:get-dialogs" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let limit = arg_usize(args, &["limit"], 1);
            let offset_date = arg_i64(args, &["offsetDate", "offset_date"], 2).unwrap_or(0);
            let offset_id = arg_i32(args, &["offsetId", "offset_id"], 3).unwrap_or(0);
            let offset_peer_id = arg_opt_nonempty_str(args, &["offsetPeerId", "offset_peer_id"], 4);
            let list = dialogs::get_dialogs(
                pool,
                &account_id,
                limit,
                offset_date,
                offset_id,
                offset_peer_id.as_deref(),
            )
            .await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:resolve-peer" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let target = arg_str(args, &["target", "peerId", "username"], 1)?;
            let res = if target.starts_with('@')
                || target.contains("t.me/")
                || target.parse::<i64>().is_err()
            {
                Some(users::resolve_username(pool, &account_id, &target, None).await?)
            } else {
                dialogs::get_dialog_by_id(pool, &account_id, &target).await?
            };
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:toggle-chat-notifications" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let mute = arg_bool(args, &["mute"], 2).unwrap_or(true);
            let ok = dialogs::mute_dialog(pool, &account_id, &chat_id, mute, None).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:toggle-dialog-pin" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let pinned = arg_bool(args, &["pinned"], 2).unwrap_or(true);
            let ok = dialogs::pin_dialog(pool, &account_id, &chat_id, pinned).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:mark-dialog-unread" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let unread = arg_bool(args, &["unread"], 2).unwrap_or(true);
            let client = pool.get_connected_client(&account_id)?;
            let resolved_peer = pool.resolve_input_peer(&account_id, &chat_id).await?;
            let ok = client
                .invoke(&tl::functions::messages::MarkDialogUnread {
                    unread,
                    parent_peer: None,
                    peer: tl::enums::InputDialogPeer::Peer(tl::types::InputDialogPeer {
                        peer: resolved_peer,
                    }),
                })
                .await
                .map_err(|e| format!("messages.markDialogUnread failed: {e}"))?;
            return Ok(Value::Bool(ok));
        }
        "telegram:delete-chat-history" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let revoke = arg_bool(args, &["revoke"], 2).unwrap_or(true);
            if chat_id.starts_with("-100") {
                let params = json!({ "channel": chat_id, "maxId": 0, "forEveryone": revoke });
                let _ = raw_rpc::invoke_mtproto_rpc(
                    pool,
                    &account_id,
                    "channels.deleteHistory",
                    params,
                )
                .await?;
            } else {
                let params = json!({ "peer": chat_id, "maxId": 0, "revoke": revoke });
                let _ = raw_rpc::invoke_mtproto_rpc(
                    pool,
                    &account_id,
                    "messages.deleteHistory",
                    params,
                )
                .await?;
            }
            return Ok(Value::Bool(true));
        }
        "telegram:leave-chat" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let ok = channels::leave_chat(pool, &account_id, &chat_id).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:search-public-peers" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let query = arg_opt_str(args, &["query"], 1).unwrap_or_default();
            let list = messaging::search_public_peers(pool, &account_id, &query).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:search-global" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let query = arg_opt_str(args, &["query"], 1).unwrap_or_default();
            let filter_type = arg_opt_nonempty_str(args, &["filterType", "filter_type"], 2);
            let limit = arg_usize(args, &["limit"], 3);
            let min_date = arg_i32(args, &["minDate", "min_date"], 4).unwrap_or(0);
            let max_date = arg_i32(args, &["maxDate", "max_date"], 5).unwrap_or(0);
            let scope = arg_opt_nonempty_str(args, &["chatTypeScope", "chat_type_scope"], 6);
            let list = messaging::search_global(
                pool,
                &account_id,
                &query,
                filter_type.as_deref(),
                limit,
                min_date,
                max_date,
                scope.as_deref(),
            )
            .await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:search-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let query = arg_opt_str(args, &["query"], 2).unwrap_or_default();
            let options: Option<SearchMessagesOptions> = arg_typed(args, &["options"], 3);
            let list =
                messaging::search_messages(pool, &account_id, &chat_id, &query, options).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:get-historical-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let limit = arg_usize(args, &["limit"], 2);
            let offset_id = arg_i32(args, &["offsetId", "offset_id"], 4).unwrap_or(0);
            let list =
                messaging::get_messages(pool, &account_id, &chat_id, limit, offset_id, 0, None)
                    .await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:save-draft" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let message = arg_opt_str(args, &["message", "text"], 2).unwrap_or_default();
            let reply_to = arg_i32(args, &["replyToMsgId", "reply_to_msg_id"], 3);
            let entities: Option<Vec<MessageEntityItem>> = arg_typed(args, &["entities"], 4);
            let ok = drafts::save_draft(
                pool,
                &account_id,
                &chat_id,
                &message,
                reply_to,
                entities.as_deref(),
            )
            .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:clear-draft" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let ok = drafts::clear_draft(pool, &account_id, &chat_id).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-all-drafts" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let map = drafts::get_all_drafts(pool, &account_id).await?;
            return serde_json::to_value(map).map_err(|e| e.to_string());
        }
        "telegram:get-saved-dialogs" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let limit = arg_usize(args, &["limit"], 1);
            let parent = arg_opt_nonempty_str(args, &["parentPeerId", "parent_peer_id"], 2);
            let list =
                dialogs::get_saved_dialogs(pool, &account_id, limit, parent.as_deref()).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:get-saved-reaction-tags" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_opt_nonempty_str(args, &["peerId", "peer_id"], 1);
            let list =
                dialogs::get_saved_reaction_tags(pool, &account_id, peer_id.as_deref()).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }

        // --- Messaging ---
        "telegram:get-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let limit = arg_usize(args, &["limit"], 2);
            let offset_id = arg_i32(args, &["offsetId", "offset_id"], 3).unwrap_or(0);
            let add_offset = arg_i32(args, &["addOffset", "add_offset"], 4).unwrap_or(0);
            let saved_peer_id = arg_opt_nonempty_str(args, &["savedPeerId", "saved_peer_id"], 5);
            let list = messaging::get_messages(
                pool,
                &account_id,
                &chat_id,
                limit,
                offset_id,
                add_offset,
                saved_peer_id.as_deref(),
            )
            .await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:send-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let text = arg_opt_str(args, &["text", "message"], 2).unwrap_or_default();
            let reply_to = arg_i32(args, &["replyToMsgId", "reply_to_msg_id"], 3);
            let options_val = arg_val(args, &["options"], 4);
            let idem_key = arg_opt_nonempty_str(args, &["idempotencyKey", "idempotency_key"], 5)
                .or_else(|| {
                    options_val
                        .and_then(|o| o.get("idempotencyKey").or_else(|| o.get("idempotency_key")))
                        .and_then(|v| v.as_str())
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(str::to_string)
                });
            if let Some(ref key) = idem_key {
                if !runtime.check_or_insert_idempotency(&format!("send_message:{account_id}:{key}"))
                {
                    return Err(
                        "[IDEMPOTENCY-DUPLICATE] Duplicate send-message request suppressed"
                            .to_string(),
                    );
                }
            }
            let mut opts: SendMessageOptions = arg_typed(args, &["options"], 4).unwrap_or_default();
            if opts.reply_to_msg_id.is_none() {
                opts.reply_to_msg_id = reply_to;
            }
            let msg = messaging::send_message(pool, &account_id, &chat_id, &text, Some(opts)).await?;
            return serde_json::to_value(msg).map_err(|e| e.to_string());
        }
        "telegram:edit-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let text = arg_opt_str(args, &["text"], 3).unwrap_or_default();
            let entities: Option<Vec<MessageEntityItem>> = arg_typed(args, &["entities"], 4);
            let msg = messaging::edit_message(
                pool,
                &account_id,
                &chat_id,
                msg_id,
                &text,
                entities.as_deref(),
            )
            .await?;
            return serde_json::to_value(msg).map_err(|e| e.to_string());
        }
        "telegram:pin-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let notify = arg_bool(args, &["notify"], 3).unwrap_or(false);
            let both_sides = arg_bool(args, &["bothSides", "both_sides"], 4).unwrap_or(false);
            let ok =
                messaging::pin_message(pool, &account_id, &chat_id, msg_id, notify, both_sides)
                    .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:unpin-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let ok = messaging::unpin_message(pool, &account_id, &chat_id, msg_id).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-pinned-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let limit = arg_usize(args, &["limit"], 2).unwrap_or(50);
            let offset_id = arg_i32(args, &["offsetId", "offset_id"], 3).unwrap_or(0);
            let list = messaging::search_messages(
                pool,
                &account_id,
                &chat_id,
                "",
                Some(SearchMessagesOptions {
                    filter_type: Some("pinned".to_string()),
                    limit: Some(limit),
                    offset_id: Some(offset_id),
                    ..Default::default()
                }),
            )
            .await?;
            return Ok(json!({ "count": list.len(), "messages": list }));
        }
        "telegram:unpin-all-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let top_msg_id = arg_i32(args, &["topMsgId", "top_msg_id"], 2);
            let mut params = Map::new();
            params.insert("peer".to_string(), Value::String(chat_id));
            if let Some(tid) = top_msg_id {
                params.insert("topMsgId".to_string(), Value::Number(tid.into()));
            }
            let _ = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.unpinAllMessages",
                Value::Object(params),
            )
            .await?;
            return Ok(Value::Bool(true));
        }
        "telegram:send-typing" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let status = arg_opt_str(args, &["status"], 2).unwrap_or_else(|| "typing".to_string());
            let ok = messaging::send_typing(pool, &account_id, &chat_id, &status).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:forward-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let from_chat_id = arg_str(args, &["fromChatId", "from_chat_id"], 2)?;
            let mut to_chat_ids = arg_str_vec(args, &["toChatIds", "to_chat_ids"], 1);
            if to_chat_ids.is_empty() {
                if let Some(single) = arg_opt_nonempty_str(args, &["toChatId", "to_chat_id"], 1) {
                    to_chat_ids.push(single);
                }
            }
            let message_ids = arg_i32_vec(args, &["messageIds", "message_ids"], 3);
            let options: Option<ForwardOptions> = arg_typed(args, &["options"], 4);
            let ok = messaging::forward_messages(
                pool,
                &account_id,
                &from_chat_id,
                &to_chat_ids,
                &message_ids,
                options,
            )
            .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:mark-as-read" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let max_id = arg_i32(args, &["maxId", "max_id"], 2);
            let saved_peer = arg_opt_nonempty_str(args, &["savedPeerId", "saved_peer_id"], 3);
            messaging::mark_as_read(pool, &account_id, &chat_id, max_id, saved_peer.as_deref())
                .await?;
            return Ok(Value::Null);
        }
        "telegram:mark-all-as-read" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let cached = dialogs::get_cached_dialogs(pool, &account_id, Some(300))?;
            let mut count = 0usize;
            for d in cached {
                if d.unread_count > 0 {
                    if messaging::mark_as_read(pool, &account_id, &d.id, None, None)
                        .await
                        .is_ok()
                    {
                        count += 1;
                    }
                }
            }
            return Ok(json!({ "success": true, "count": count }));
        }
        "telegram:delete-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_ids = arg_i32_vec(args, &["messageIds", "message_ids"], 2);
            let revoke = arg_bool(args, &["revoke"], 3).unwrap_or(true);
            let ok =
                messaging::delete_messages(pool, &account_id, &chat_id, &msg_ids, revoke).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-webpage-preview" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let message = arg_str(args, &["message", "url"], 1)?;
            if let Ok(res) = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getWebPagePreview",
                json!({ "message": message }),
            )
            .await
            {
                if let Some(preview) = instant_view::parse_mtproto_webpage_preview(&message, &res) {
                    return serde_json::to_value(preview).map_err(|e| e.to_string());
                }
            }
            if message.starts_with("http://") || message.starts_with("https://") {
                let preview = runtime.link_preview.get_preview(&message).await;
                return serde_json::to_value(preview).map_err(|e| e.to_string());
            }
            return Ok(Value::Null);
        }
        "telegram:get-webpage" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let url = arg_str(args, &["url"], 1)?;
            let hash = arg_i32(args, &["hash"], 2).unwrap_or(0);
            let res = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getWebPage",
                json!({ "url": url, "hash": hash }),
            )
            .await?;
            if let Some(preview) = instant_view::parse_mtproto_webpage_preview(&url, &res) {
                return serde_json::to_value(preview).map_err(|e| e.to_string());
            }
            return Ok(res);
        }
        "telegram:get-instant-view" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let url = arg_str(args, &["url"], 1)?;
            let hash = arg_i32(args, &["hash"], 2).unwrap_or(0);
            let res = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getWebPage",
                json!({ "url": url, "hash": hash }),
            )
            .await?;
            if let Some(article) = instant_view::parse_mtproto_page_to_article(&url, &res) {
                return serde_json::to_value(article).map_err(|e| e.to_string());
            }
            return Ok(Value::Null);
        }
        "telegram:get-scheduled-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let list = messaging::get_scheduled_messages(pool, &account_id, &chat_id).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:send-scheduled-message-now" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let ok =
                messaging::send_scheduled_message_now(pool, &account_id, &chat_id, msg_id).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:delete-scheduled-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_ids = arg_i32_vec(args, &["messageIds", "message_ids"], 2);
            let ok =
                messaging::delete_scheduled_messages(pool, &account_id, &chat_id, &msg_ids).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:send-reaction" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let reactions = parse_reaction_inputs(arg_val(args, &["reaction"], 3));
            let options_val = arg_val(args, &["options"], 4);
            let idem_key = arg_opt_nonempty_str(args, &["idempotencyKey", "idempotency_key"], 5)
                .or_else(|| {
                    options_val
                        .and_then(|o| o.get("idempotencyKey").or_else(|| o.get("idempotency_key")))
                        .and_then(|v| v.as_str())
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(str::to_string)
                });
            if let Some(ref key) = idem_key {
                if !runtime.check_or_insert_idempotency(&format!("send_reaction:{account_id}:{key}"))
                {
                    return Ok(Value::Bool(true));
                }
            }
            let big = options_val
                .and_then(|o| o.get("big"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let add_to_recent = options_val
                .and_then(|o| o.get("addToRecent"))
                .and_then(|v| v.as_bool())
                .unwrap_or(true);
            let ok = messaging::send_reaction(
                pool,
                &account_id,
                &chat_id,
                msg_id,
                &reactions,
                big,
                add_to_recent,
            )
            .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-message-reactions-list" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let limit = arg_val(args, &["options"], 3)
                .and_then(|o| o.get("limit"))
                .and_then(|v| v.as_i64())
                .unwrap_or(50);
            let offset = arg_val(args, &["options"], 3)
                .and_then(|o| o.get("offset"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            let res = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getMessageReactionsList",
                json!({ "peer": chat_id, "id": msg_id, "limit": limit, "offset": offset }),
            )
            .await?;
            return Ok(res);
        }
        "telegram:get-available-reactions" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let hash = arg_i32(args, &["hash"], 1).unwrap_or(0);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getAvailableReactions",
                json!({ "hash": hash }),
            )
            .await;
        }
        "telegram:send-vote" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let options = arg_str_vec(args, &["options"], 3);
            let ok = messaging::send_vote(pool, &account_id, &chat_id, msg_id, &options).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:create-poll" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let question = arg_str(args, &["question"], 2)?;
            let answers = arg_str_vec(args, &["answers"], 3);
            let options: Option<CreatePollOptions> = arg_typed(args, &["options"], 4);
            let ok =
                messaging::create_poll(pool, &account_id, &chat_id, &question, &answers, options)
                    .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:send-location" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let params_val = arg_val(args, &["params"], 2).cloned().unwrap_or_else(|| json!({}));
            let lat = params_val.get("lat").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let long = params_val.get("long").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let media = if let Some(period) = params_val.get("livePeriod").and_then(|v| v.as_i64()) {
                json!({
                    "_": "inputMediaGeoLive",
                    "geoPoint": { "_": "inputGeoPoint", "lat": lat, "long": long },
                    "period": period
                })
            } else {
                json!({
                    "_": "inputMediaGeoPoint",
                    "geoPoint": { "_": "inputGeoPoint", "lat": lat, "long": long }
                })
            };
            let res = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.sendMedia",
                json!({
                    "peer": chat_id,
                    "media": media,
                    "message": "",
                    "randomId": rand::random::<i64>().abs().max(1),
                }),
            )
            .await;
            return match res {
                Ok(r) => Ok(json!({ "success": true, "result": r })),
                Err(e) => Ok(json!({ "success": false, "error": e })),
            };
        }
        "telegram:edit-live-location" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let params_val = arg_val(args, &["params"], 3).cloned().unwrap_or_else(|| json!({}));
            let mut rpc_params = json!({ "peer": chat_id, "id": msg_id });
            if let Some(obj) = rpc_params.as_object_mut() {
                if params_val.get("stopped").and_then(|v| v.as_bool()) == Some(true) {
                    obj.insert("stop".to_string(), Value::Bool(true));
                }
                if let (Some(lat), Some(long)) = (
                    params_val.get("lat").and_then(|v| v.as_f64()),
                    params_val.get("long").and_then(|v| v.as_f64()),
                ) {
                    obj.insert(
                        "geoPoint".to_string(),
                        json!({ "_": "inputGeoPoint", "lat": lat, "long": long }),
                    );
                }
            }
            let _ = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.editMessage",
                rpc_params,
            )
            .await?;
            return Ok(Value::Bool(true));
        }
        "telegram:stop-live-location" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let _ = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.editMessage",
                json!({ "peer": chat_id, "id": msg_id, "stop": true }),
            )
            .await?;
            return Ok(Value::Bool(true));
        }
        "telegram:get-recent-locations" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let limit = arg_i32(args, &["limit"], 2).unwrap_or(50);
            let res = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getRecentLocations",
                json!({ "peer": chat_id, "limit": limit, "hash": 0 }),
            )
            .await?;
            let locs = res
                .get("messages")
                .and_then(|v| v.as_array())
                .cloned()
                .unwrap_or_default();
            return Ok(json!({ "count": locs.len(), "locations": locs }));
        }

        // --- Calls & Secret Chats ---
        "telegram:get-group-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let call_id = arg_opt_nonempty_str(args, &["callId", "call_id"], 2);
            let access_hash = arg_opt_nonempty_str(args, &["accessHash", "access_hash"], 3);
            let res = calls::get_group_call(
                pool,
                &account_id,
                &chat_id,
                call_id.as_deref(),
                access_hash.as_deref(),
            )
            .await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:create-group-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let title = arg_opt_nonempty_str(args, &["title"], 2);
            let res = calls::create_group_call(pool, &account_id, &chat_id, title.as_deref()).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:join-group-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let muted = arg_bool(args, &["muted"], 3).unwrap_or(false);
            let ok = calls::join_group_call(pool, &account_id, &call_id, &access_hash, muted).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:leave-group-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let ok = calls::leave_group_call(pool, &account_id, &call_id, &access_hash).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:edit-group-call-participant" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let participant_id = arg_str(args, &["participantId", "participant_id"], 3)?;
            let muted = arg_bool(args, &["muted"], 4);
            let raise_hand = arg_bool(args, &["raiseHand", "raise_hand"], 5);
            let volume = arg_i32(args, &["volume"], 6);
            let ok = calls::edit_group_call_participant(
                pool,
                &account_id,
                &call_id,
                &access_hash,
                &participant_id,
                muted,
                raise_hand,
                volume,
            )
            .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:discard-group-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let ok = calls::discard_group_call(pool, &account_id, &call_id, &access_hash).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-call-config" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            return raw_rpc::invoke_mtproto_rpc(pool, &account_id, "phone.getCallConfig", json!({}))
                .await;
        }
        "telegram:get-call-log" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let limit = arg_i32(args, &["limit"], 1).unwrap_or(50);
            let offset_id = arg_i32(args, &["offsetId", "offset_id"], 2).unwrap_or(0);
            let missed_only = arg_bool(args, &["missedOnly", "missed_only"], 3).unwrap_or(false);
            return messaging::get_call_log(pool, &account_id, limit, offset_id, missed_only).await;
        }
        "telegram:request-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_str(args, &["userId", "user_id"], 1)?;
            let is_video = arg_bool(args, &["isVideo", "is_video", "video"], 2).unwrap_or(false);
            let g_a_hash = if let Some(hex_str) =
                arg_opt_nonempty_str(args, &["gAHashHex", "g_a_hash", "gAHex"], 3)
            {
                decode_hex_bytes(&hex_str, "gAHex")?
            } else {
                let prime = SecretChatCrypto::get_standard_group14_prime();
                let kp = SecretChatCrypto::generate_dh_keypair(&prime, 3)?;
                let (_, hash) = SecretChatCrypto::generate_phone_call_commitment(&kp.public_key)?;
                hash.to_vec()
            };
            let client = pool.get_connected_client(&account_id)?;
            let input_user = pool.resolve_input_user(&account_id, &user_id).await?;
            let random_id = arg_i32(args, &["randomId", "random_id"], 4)
                .unwrap_or_else(|| rand::random::<i32>().abs().max(1));
            let res = client
                .invoke(&tl::functions::phone::RequestCall {
                    video: is_video,
                    user_id: input_user,
                    random_id,
                    g_a_hash,
                    protocol: default_phone_call_protocol(),
                })
                .await
                .map_err(|e| format!("phone.requestCall failed: {e}"))?;
            return normalize_tl_response(&res);
        }
        "telegram:accept-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_i64(args, &["callId", "call_id"], 1)
                .ok_or_else(|| "Missing callId".to_string())?;
            let access_hash = arg_i64(args, &["accessHash", "access_hash"], 2)
                .ok_or_else(|| "Missing accessHash".to_string())?;
            let g_b = if let Some(hex_str) = arg_opt_nonempty_str(args, &["gBHex", "g_b"], 3) {
                decode_hex_bytes(&hex_str, "gBHex")?
            } else {
                let prime = SecretChatCrypto::get_standard_group14_prime();
                SecretChatCrypto::generate_dh_keypair(&prime, 3)?.public_key
            };
            let client = pool.get_connected_client(&account_id)?;
            let res = client
                .invoke(&tl::functions::phone::AcceptCall {
                    peer: tl::enums::InputPhoneCall::Call(tl::types::InputPhoneCall {
                        id: call_id,
                        access_hash,
                    }),
                    g_b,
                    protocol: default_phone_call_protocol(),
                })
                .await
                .map_err(|e| format!("phone.acceptCall failed: {e}"))?;
            return normalize_tl_response(&res);
        }
        "telegram:confirm-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_i64(args, &["callId", "call_id"], 1)
                .ok_or_else(|| "Missing callId".to_string())?;
            let access_hash = arg_i64(args, &["accessHash", "access_hash"], 2)
                .ok_or_else(|| "Missing accessHash".to_string())?;
            let (g_a, key_fingerprint) =
                match (
                    arg_opt_nonempty_str(args, &["gAHex", "g_a"], 3),
                    arg_i64(args, &["keyFingerprint", "key_fingerprint"], 4),
                ) {
                    (Some(hex_str), Some(fp)) => (decode_hex_bytes(&hex_str, "gAHex")?, fp),
                    (Some(hex_str), None) => {
                        let g_a_bytes = decode_hex_bytes(&hex_str, "gAHex")?;
                        let (fp, _) = SecretChatCrypto::compute_key_fingerprint(&g_a_bytes)
                            .unwrap_or((0, String::new()));
                        (g_a_bytes, fp)
                    }
                    (None, fp_opt) => {
                        let prime = SecretChatCrypto::get_standard_group14_prime();
                        let kp = SecretChatCrypto::generate_dh_keypair(&prime, 3)?;
                        let fp = match fp_opt {
                            Some(f) => f,
                            None => SecretChatCrypto::compute_key_fingerprint(&kp.private_key)
                                .map(|(f, _)| f)
                                .unwrap_or(0),
                        };
                        (kp.public_key, fp)
                    }
                };
            let client = pool.get_connected_client(&account_id)?;
            let res = client
                .invoke(&tl::functions::phone::ConfirmCall {
                    peer: tl::enums::InputPhoneCall::Call(tl::types::InputPhoneCall {
                        id: call_id,
                        access_hash,
                    }),
                    g_a,
                    key_fingerprint,
                    protocol: default_phone_call_protocol(),
                })
                .await
                .map_err(|e| format!("phone.confirmCall failed: {e}"))?;
            return normalize_tl_response(&res);
        }
        "telegram:received-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "phone.receivedCall",
                json!({ "peer": { "_": "inputPhoneCall", "id": call_id, "accessHash": access_hash } }),
            )
            .await;
        }
        "telegram:discard-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let duration = arg_i32(args, &["duration"], 3).unwrap_or(0);
            let reason = arg_opt_str(args, &["reason"], 4).unwrap_or_else(|| "hangup".to_string());
            let reason_tl = match reason.as_str() {
                "missed" => json!({ "_": "phoneCallDiscardReasonMissed" }),
                "busy" => json!({ "_": "phoneCallDiscardReasonBusy" }),
                "disconnect" => json!({ "_": "phoneCallDiscardReasonDisconnect" }),
                _ => json!({ "_": "phoneCallDiscardReasonHangup" }),
            };
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "phone.discardCall",
                json!({
                    "peer": { "_": "inputPhoneCall", "id": call_id, "accessHash": access_hash },
                    "duration": duration,
                    "reason": reason_tl,
                    "connectionId": 0,
                }),
            )
            .await;
        }
        "telegram:send-call-signaling-data" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let data_hex = arg_str(args, &["dataHex", "data_hex"], 3)?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "phone.sendSignalingData",
                json!({
                    "peer": { "_": "inputPhoneCall", "id": call_id, "accessHash": access_hash },
                    "data": data_hex,
                }),
            )
            .await;
        }
        "telegram:invite-to-group-call" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let users = arg_str_vec(args, &["userIds", "user_ids"], 3);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "phone.inviteToGroupCall",
                json!({
                    "call": { "_": "inputGroupCall", "id": call_id, "accessHash": access_hash },
                    "users": users,
                }),
            )
            .await;
        }
        "telegram:export-group-call-invite" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let can_self_unmute = arg_bool(args, &["canSelfUnmute", "can_self_unmute"], 3).unwrap_or(false);
            let res = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "phone.exportGroupCallInvite",
                json!({
                    "call": { "_": "inputGroupCall", "id": call_id, "accessHash": access_hash },
                    "canSelfUnmute": can_self_unmute,
                }),
            )
            .await?;
            return Ok(res.get("link").cloned().unwrap_or(Value::Null));
        }
        "telegram:generate-secret-chat-dh" => {
            let prime = arg_opt_nonempty_str(args, &["primeHex", "prime_hex"], 0)
                .and_then(|h| hex::decode(h.trim()).ok())
                .unwrap_or_else(SecretChatCrypto::get_standard_group14_prime);
            let g = arg_u64(args, &["g"], 1).unwrap_or(3) as u32;
            let kp = SecretChatCrypto::generate_dh_keypair(&prime, g)?;
            return Ok(json!({
                "privateKeyHex": hex::encode(&kp.private_key),
                "publicKeyHex": hex::encode(&kp.public_key),
            }));
        }
        "telegram:compute-secret-chat-auth" => {
            let priv_hex = arg_str(args, &["privateKeyHex", "private_key_hex"], 0)?;
            let peer_pub_hex = arg_str(args, &["peerPublicKeyHex", "peer_public_key_hex"], 1)?;
            let prime = arg_opt_nonempty_str(args, &["primeHex", "prime_hex"], 2)
                .and_then(|h| hex::decode(h.trim()).ok())
                .unwrap_or_else(SecretChatCrypto::get_standard_group14_prime);
            let priv_bytes = hex::decode(priv_hex.trim())
                .map_err(|e| format!("Invalid privateKeyHex: {e}"))?;
            let peer_bytes = hex::decode(peer_pub_hex.trim())
                .map_err(|e| format!("Invalid peerPublicKeyHex: {e}"))?;
            let shared = SecretChatCrypto::compute_shared_key(&priv_bytes, &peer_bytes, &prime)?;
            let details = SecretChatCrypto::compute_auth_key_and_fingerprint(&shared)?;
            return Ok(json!({
                "authKeyHex": hex::encode(&details.auth_key),
                "fingerprint": details.fingerprint.to_string(),
                "fingerprintHex": details.fingerprint_hex,
                "visualFingerprint": details.visual_fingerprint,
            }));
        }
        "telegram:get-dh-config" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let version = arg_i32(args, &["version"], 1).unwrap_or(0);
            let random_length = arg_i32(args, &["randomLength", "random_length"], 2).unwrap_or(256);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getDhConfig",
                json!({ "version": version, "randomLength": random_length }),
            )
            .await;
        }
        "telegram:request-encryption" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_str(args, &["userId", "user_id"], 1)?;
            let g_a = if let Some(hex_str) = arg_opt_nonempty_str(args, &["gAHex", "g_a"], 2) {
                decode_hex_bytes(&hex_str, "gAHex")?
            } else {
                let prime = SecretChatCrypto::get_standard_group14_prime();
                SecretChatCrypto::generate_dh_keypair(&prime, 3)?.public_key
            };
            let client = pool.get_connected_client(&account_id)?;
            let input_user = pool.resolve_input_user(&account_id, &user_id).await?;
            let random_id = arg_i32(args, &["randomId", "random_id"], 3)
                .unwrap_or_else(|| rand::random::<i32>().abs().max(1));
            let res = client
                .invoke(&tl::functions::messages::RequestEncryption {
                    user_id: input_user,
                    random_id,
                    g_a,
                })
                .await
                .map_err(|e| format!("messages.requestEncryption failed: {e}"))?;
            return normalize_tl_response(&res);
        }
        "telegram:accept-encryption" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_i32(args, &["chatId", "chat_id"], 1)
                .ok_or_else(|| "Missing chatId".to_string())?;
            let access_hash = arg_i64(args, &["accessHash", "access_hash"], 2).unwrap_or(0);
            let (g_b, key_fingerprint) =
                match (
                    arg_val(args, &["gBHex", "g_b"], 3),
                    arg_i64(args, &["keyFingerprint", "key_fingerprint"], 4),
                ) {
                    (Some(v), Some(fp)) if !v.is_null() => (decode_flex_bytes(v, "gBHex")?, fp),
                    (Some(v), None) if !v.is_null() => {
                        let bytes = decode_flex_bytes(v, "gBHex")?;
                        let fp = SecretChatCrypto::compute_key_fingerprint(&bytes)
                            .map(|(f, _)| f)
                            .unwrap_or(0);
                        (bytes, fp)
                    }
                    (None, fp_opt) | (Some(_), fp_opt) => {
                        let prime = SecretChatCrypto::get_standard_group14_prime();
                        let kp = SecretChatCrypto::generate_dh_keypair(&prime, 3)?;
                        let fp = match fp_opt {
                            Some(f) => f,
                            None => SecretChatCrypto::compute_key_fingerprint(&kp.private_key)
                                .map(|(f, _)| f)
                                .unwrap_or(0),
                        };
                        (kp.public_key, fp)
                    }
                };
            let client = pool.get_connected_client(&account_id)?;
            let res = client
                .invoke(&tl::functions::messages::AcceptEncryption {
                    peer: tl::enums::InputEncryptedChat::Chat(tl::types::InputEncryptedChat {
                        chat_id,
                        access_hash,
                    }),
                    g_b,
                    key_fingerprint,
                })
                .await
                .map_err(|e| format!("messages.acceptEncryption failed: {e}"))?;
            return normalize_tl_response(&res);
        }
        "telegram:discard-encryption" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_i32(args, &["chatId", "chat_id"], 1)
                .ok_or_else(|| "Missing chatId".to_string())?;
            let delete_history =
                arg_bool(args, &["deleteHistory", "delete_history"], 2).unwrap_or(true);
            let client = pool.get_connected_client(&account_id)?;
            let ok = client
                .invoke(&tl::functions::messages::DiscardEncryption {
                    delete_history,
                    chat_id,
                })
                .await
                .map_err(|e| format!("messages.discardEncryption failed: {e}"))?;
            return Ok(Value::Bool(ok));
        }
        "telegram:set-encrypted-typing" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_i32(args, &["chatId", "chat_id"], 1)
                .ok_or_else(|| "Missing chatId".to_string())?;
            let access_hash = arg_i64(args, &["accessHash", "access_hash"], 2).unwrap_or(0);
            let typing = arg_bool(args, &["typing"], 3).unwrap_or(true);
            let client = pool.get_connected_client(&account_id)?;
            let ok = client
                .invoke(&tl::functions::messages::SetEncryptedTyping {
                    peer: tl::enums::InputEncryptedChat::Chat(tl::types::InputEncryptedChat {
                        chat_id,
                        access_hash,
                    }),
                    typing,
                })
                .await
                .map_err(|e| format!("messages.setEncryptedTyping failed: {e}"))?;
            return Ok(Value::Bool(ok));
        }
        "telegram:read-encrypted-history" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_i32(args, &["chatId", "chat_id"], 1)
                .ok_or_else(|| "Missing chatId".to_string())?;
            let access_hash = arg_i64(args, &["accessHash", "access_hash"], 2).unwrap_or(0);
            let max_date = arg_i32(args, &["maxDate", "max_date"], 3)
                .unwrap_or_else(|| chrono::Utc::now().timestamp() as i32);
            let client = pool.get_connected_client(&account_id)?;
            let ok = client
                .invoke(&tl::functions::messages::ReadEncryptedHistory {
                    peer: tl::enums::InputEncryptedChat::Chat(tl::types::InputEncryptedChat {
                        chat_id,
                        access_hash,
                    }),
                    max_date,
                })
                .await
                .map_err(|e| format!("messages.readEncryptedHistory failed: {e}"))?;
            return Ok(Value::Bool(ok));
        }
        "telegram:send-encrypted" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_i32(args, &["chatId", "chat_id"], 1)
                .ok_or_else(|| "Missing chatId".to_string())?;
            let access_hash = arg_i64(args, &["accessHash", "access_hash"], 2).unwrap_or(0);
            let data = arg_val(args, &["dataHex", "data"], 3)
                .map(|v| decode_flex_bytes(v, "dataHex"))
                .transpose()?
                .unwrap_or_default();
            let silent = arg_bool(args, &["silent"], 4).unwrap_or(false);
            let client = pool.get_connected_client(&account_id)?;
            let res = client
                .invoke(&tl::functions::messages::SendEncrypted {
                    silent,
                    peer: tl::enums::InputEncryptedChat::Chat(tl::types::InputEncryptedChat {
                        chat_id,
                        access_hash,
                    }),
                    random_id: rand::random::<i64>().abs().max(1),
                    data,
                })
                .await
                .map_err(|e| format!("messages.sendEncrypted failed: {e}"))?;
            return normalize_tl_response(&res);
        }
        "telegram:send-encrypted-service" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_i32(args, &["chatId", "chat_id"], 1)
                .ok_or_else(|| "Missing chatId".to_string())?;
            let access_hash = arg_i64(args, &["accessHash", "access_hash"], 2).unwrap_or(0);
            let data = arg_val(args, &["dataHex", "data"], 3)
                .map(|v| decode_flex_bytes(v, "dataHex"))
                .transpose()?
                .unwrap_or_default();
            let client = pool.get_connected_client(&account_id)?;
            let res = client
                .invoke(&tl::functions::messages::SendEncryptedService {
                    peer: tl::enums::InputEncryptedChat::Chat(tl::types::InputEncryptedChat {
                        chat_id,
                        access_hash,
                    }),
                    random_id: rand::random::<i64>().abs().max(1),
                    data,
                })
                .await
                .map_err(|e| format!("messages.sendEncryptedService failed: {e}"))?;
            return normalize_tl_response(&res);
        }
        "telegram:send-encrypted-file" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_i32(args, &["chatId", "chat_id"], 1)
                .ok_or_else(|| "Missing chatId".to_string())?;
            let access_hash = arg_i64(args, &["accessHash", "access_hash"], 2).unwrap_or(0);
            let data = arg_val(args, &["dataHex", "data"], 3)
                .map(|v| decode_flex_bytes(v, "dataHex"))
                .transpose()?
                .unwrap_or_default();
            let file = parse_input_encrypted_file(arg_val(args, &["fileInput", "file"], 4))?;
            let silent = arg_bool(args, &["silent"], 5).unwrap_or(false);
            let client = pool.get_connected_client(&account_id)?;
            let res = client
                .invoke(&tl::functions::messages::SendEncryptedFile {
                    silent,
                    peer: tl::enums::InputEncryptedChat::Chat(tl::types::InputEncryptedChat {
                        chat_id,
                        access_hash,
                    }),
                    random_id: rand::random::<i64>().abs().max(1),
                    data,
                    file,
                })
                .await
                .map_err(|e| format!("messages.sendEncryptedFile failed: {e}"))?;
            return normalize_tl_response(&res);
        }

        // --- Offline Queue / Dead Letters (SQLite KV backed) ---
        "telegram:get-offline-stats" => {
            return Ok(runtime.get_offline_stats());
        }
        "telegram:get-dead-letters" => {
            let items = kv_repo::kv_get(&runtime.db, "offline_dead_letters")
                .ok()
                .flatten()
                .and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok())
                .unwrap_or_default();
            return Ok(Value::Array(items));
        }
        "telegram:retry-dead-letter" => {
            let id = arg_str(args, &["id"], 0)?;
            return retry_dead_letter_impl(runtime, pool, &id).await;
        }
        "telegram:purge-dead-letters" => {
            let _ = kv_repo::kv_set(&runtime.db, "offline_dead_letters", "[]");
            return Ok(json!({ "success": true, "purged": true }));
        }

        // --- Channels, Groups, Admin, Invites, Forum Topics, Stats ---
        "telegram:get-chat-stats" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let dark = arg_bool(args, &["dark"], 2).unwrap_or(false);
            let days = arg_i32(args, &["timeframeDays", "timeframe_days"], 3);
            return stats::get_chat_stats(pool, &account_id, &chat_id, dark, days).await;
        }
        "telegram:export-chat-invite" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let val =
                channels::export_invite_link(pool, &account_id, &chat_id, None, None, None, false)
                    .await?;
            return Ok(val.get("link").cloned().unwrap_or(Value::Null));
        }
        "telegram:join-chat-invite" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let link = arg_str(args, &["inviteLink", "invite_link"], 1)?;
            return channels::join_chat(pool, &account_id, &link).await;
        }
        "telegram:get-chat-invite-links" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let query = arg_val(args, &["query"], 2).cloned().unwrap_or_else(|| json!({}));
            let revoked = query.get("revoked").and_then(|v| v.as_bool()).unwrap_or(false);
            let limit = query.get("limit").and_then(|v| v.as_i64()).unwrap_or(50);
            let res = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getExportedChatInvites",
                json!({
                    "peer": chat_id,
                    "adminId": "me",
                    "revoked": revoked,
                    "limit": limit,
                }),
            )
            .await?;
            let links = res
                .get("invites")
                .and_then(|v| v.as_array())
                .cloned()
                .unwrap_or_default();
            let count = res.get("count").and_then(|v| v.as_i64()).unwrap_or(links.len() as i64);
            return Ok(json!({ "links": links, "count": count }));
        }
        "telegram:create-chat-invite-link" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let input = arg_val(args, &["input"], 2).cloned().unwrap_or_else(|| json!({}));
            let title = input.get("title").and_then(|v| v.as_str());
            let expire_date = input
                .get("expireDate")
                .and_then(|v| v.as_i64())
                .and_then(|i| i32::try_from(i).ok());
            let usage_limit = input
                .get("usageLimit")
                .and_then(|v| v.as_i64())
                .and_then(|i| i32::try_from(i).ok());
            let request_needed = input
                .get("requestNeeded")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            return channels::export_invite_link(
                pool,
                &account_id,
                &chat_id,
                title,
                expire_date,
                usage_limit,
                request_needed,
            )
            .await;
        }
        "telegram:edit-chat-invite-link" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let link = arg_str(args, &["link"], 2)?;
            let input = arg_val(args, &["input"], 3).cloned().unwrap_or_else(|| json!({}));
            let mut params = json!({ "peer": chat_id, "link": link });
            if let (Some(dst), Some(src)) = (params.as_object_mut(), input.as_object()) {
                for (k, v) in src {
                    dst.insert(k.clone(), v.clone());
                }
            }
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.editExportedChatInvite",
                params,
            )
            .await;
        }
        "telegram:revoke-chat-invite-link" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let link = arg_str(args, &["link"], 2)?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.editExportedChatInvite",
                json!({ "peer": chat_id, "link": link, "revoked": true }),
            )
            .await;
        }
        "telegram:delete-chat-invite-link" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let link = arg_str(args, &["link"], 2)?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.deleteExportedChatInvite",
                json!({ "peer": chat_id, "link": link }),
            )
            .await;
        }
        "telegram:get-chat-join-requests" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let link = arg_opt_nonempty_str(args, &["link"], 2);
            let query_obj = arg_val(args, &["query"], 3).cloned().unwrap_or_else(|| json!({}));
            let q = query_obj.get("query").and_then(|v| v.as_str());
            let limit = query_obj
                .get("limit")
                .and_then(|v| v.as_i64())
                .and_then(|i| i32::try_from(i).ok());
            let offset_date = query_obj
                .get("offsetDate")
                .and_then(|v| v.as_i64())
                .and_then(|i| i32::try_from(i).ok());
            return channels::get_join_requests(
                pool,
                &account_id,
                &chat_id,
                link.as_deref(),
                q,
                limit,
                offset_date,
            )
            .await;
        }
        "telegram:hide-chat-join-request" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let user_id = arg_str(args, &["userId", "user_id"], 2)?;
            let action = arg_opt_str(args, &["action"], 3).unwrap_or_else(|| "approve".to_string());
            let approved = action == "approve" || action == "approved";
            return channels::hide_join_request(pool, &account_id, &chat_id, &user_id, approved)
                .await;
        }
        "telegram:hide-all-chat-join-requests" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let action = arg_opt_str(args, &["action"], 2).unwrap_or_else(|| "approve".to_string());
            let link = arg_opt_nonempty_str(args, &["link"], 3);
            let approved = action == "approve" || action == "approved";
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.hideAllChatJoinRequests",
                json!({ "peer": chat_id, "approved": approved, "link": link }),
            )
            .await;
        }
        "telegram:get-chat-details" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let details = users::get_chat_details(pool, &account_id, &chat_id).await?;
            return serde_json::to_value(details).map_err(|e| e.to_string());
        }
        "telegram:get-chat-members" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let opts = arg_val(args, &["options"], 2).cloned().unwrap_or_else(|| json!({}));
            let filter_name = opts
                .get("filter")
                .or_else(|| opts.get("filterName"))
                .and_then(|v| v.as_str());
            let query = opts.get("q").or_else(|| opts.get("query")).and_then(|v| v.as_str());
            let offset = opts.get("offset").and_then(|v| v.as_i64()).unwrap_or(0) as i32;
            let limit = opts.get("limit").and_then(|v| v.as_i64()).unwrap_or(100) as i32;
            return channels::get_chat_participants(
                pool,
                &account_id,
                &chat_id,
                filter_name,
                query,
                offset,
                limit,
            )
            .await;
        }
        "telegram:add-chat-members" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let user_ids = arg_str_vec(args, &["userIds", "user_ids"], 2);
            if chat_id.starts_with("-100") {
                return raw_rpc::invoke_mtproto_rpc(
                    pool,
                    &account_id,
                    "channels.inviteToChannel",
                    json!({ "channel": chat_id, "users": user_ids }),
                )
                .await;
            }
            for uid in &user_ids {
                let _ = raw_rpc::invoke_mtproto_rpc(
                    pool,
                    &account_id,
                    "messages.addChatUser",
                    json!({ "chatId": chat_id.trim_start_matches('-'), "userId": uid, "fwdLimit": 50 }),
                )
                .await?;
            }
            return Ok(json!({ "success": true, "addedCount": user_ids.len() }));
        }
        "telegram:kick-chat-member" | "telegram:ban-chat-member" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let user_id = arg_str(args, &["userId", "user_id"], 2)?;
            let until_date = arg_i32(args, &["untilDate", "until_date"], 3);
            let rights = BannedRightsInput {
                view_messages: Some(true),
                until_date,
                ..Default::default()
            };
            channels::edit_banned(pool, &account_id, &chat_id, &user_id, rights).await?;
            return Ok(Value::Null);
        }
        "telegram:unban-chat-member" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let user_id = arg_str(args, &["userId", "user_id"], 2)?;
            channels::edit_banned(
                pool,
                &account_id,
                &chat_id,
                &user_id,
                BannedRightsInput::default(),
            )
            .await?;
            return Ok(Value::Null);
        }
        "telegram:restrict-chat-member" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let user_id = arg_str(args, &["userId", "user_id"], 2)?;
            let rights: BannedRightsInput =
                arg_typed(args, &["restrictions"], 3).unwrap_or_default();
            channels::edit_banned(pool, &account_id, &chat_id, &user_id, rights).await?;
            return Ok(Value::Null);
        }
        "telegram:promote-chat-member" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let user_id = arg_str(args, &["userId", "user_id"], 2)?;
            let rights: AdminRightsInput = arg_typed(args, &["rights"], 3).unwrap_or_default();
            let rank = arg_opt_nonempty_str(args, &["rank"], 4);
            channels::edit_admin(pool, &account_id, &chat_id, &user_id, rights, rank.as_deref())
                .await?;
            return Ok(Value::Null);
        }
        "telegram:set-chat-member-rank" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let user_id = arg_str(args, &["userId", "user_id"], 2)?;
            let rank = arg_opt_str(args, &["rank"], 3).unwrap_or_default();
            let _ = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.editChatParticipantRank",
                json!({ "peer": chat_id, "participant": user_id, "rank": rank }),
            )
            .await?;
            return Ok(Value::Null);
        }
        "telegram:demote-chat-member" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let user_id = arg_str(args, &["userId", "user_id"], 2)?;
            channels::edit_admin(
                pool,
                &account_id,
                &chat_id,
                &user_id,
                AdminRightsInput::default(),
                None,
            )
            .await?;
            return Ok(Value::Null);
        }
        "telegram:transfer-chat-ownership" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let user_id = arg_str(args, &["userId", "user_id"], 2)?;
            let password = arg_opt_str(args, &["password"], 3).unwrap_or_default();
            let client = pool.get_connected_client(&account_id)?;
            let peer = pool.resolve_input_peer(&account_id, &chat_id).await?;
            let user = pool.resolve_input_user(&account_id, &user_id).await?;
            let srp = compute_srp_password(&client, &password).await?;
            let _ = client
                .invoke(&tl::functions::messages::EditChatCreator {
                    peer,
                    user_id: user,
                    password: srp,
                })
                .await
                .map_err(|e| format!("messages.editChatCreator failed: {e}"))?;
            return Ok(Value::Null);
        }
        "telegram:update-chat-settings" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let settings = arg_val(args, &["settings"], 2)
                .cloned()
                .unwrap_or_else(|| json!({}));
            if let Some(title) = settings.get("title").and_then(|v| v.as_str()) {
                channels::update_chat_title(pool, &account_id, &chat_id, title).await?;
            }
            if let Some(about) = settings.get("about").and_then(|v| v.as_str()) {
                channels::update_chat_about(pool, &account_id, &chat_id, about).await?;
            }
            if let Some(username) = settings.get("username").and_then(|v| v.as_str()) {
                channels::update_chat_username(pool, &account_id, &chat_id, username).await?;
            }
            if let Some(slow) = settings
                .get("slowModeSeconds")
                .and_then(|v| v.as_i64())
                .and_then(|i| i32::try_from(i).ok())
            {
                channels::set_slow_mode(pool, &account_id, &chat_id, slow).await?;
            }
            if let Some(anti) = settings.get("antiSpam").and_then(|v| v.as_bool()) {
                channels::toggle_anti_spam(pool, &account_id, &chat_id, anti).await?;
            }
            return Ok(json!({ "success": true }));
        }
        "telegram:get-discussion-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["msgId", "msg_id", "messageId", "message_id"], 2)
                .ok_or_else(|| "Missing msgId".to_string())?;
            return messaging::get_discussion_message(pool, &account_id, &peer_id, msg_id).await;
        }
        "telegram:set-discussion-group" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let broadcast_id = arg_str(args, &["broadcastId", "broadcast_id"], 1)?;
            let group_id = arg_str(args, &["groupId", "group_id"], 2)?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "channels.setDiscussionGroup",
                json!({ "broadcast": broadcast_id, "group": group_id }),
            )
            .await;
        }
        "telegram:get-forum-topics" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let list = channels::get_forum_topics(pool, &account_id, &chat_id).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:set-chat-forum-enabled" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let enabled = arg_bool(args, &["enabled"], 2).unwrap_or(true);
            channels::set_chat_forum_enabled(pool, &account_id, &chat_id, enabled).await?;
            let details = users::get_chat_details(pool, &account_id, &chat_id).await?;
            return serde_json::to_value(details).map_err(|e| e.to_string());
        }
        "telegram:create-forum-topic" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let title = arg_str(args, &["title"], 2)?;
            let icon_color = arg_i32(args, &["iconColor", "icon_color"], 3);
            let icon_emoji_id = arg_opt_nonempty_str(args, &["iconEmojiId", "icon_emoji_id"], 4);
            return channels::create_forum_topic(
                pool,
                &account_id,
                &chat_id,
                &title,
                icon_color,
                icon_emoji_id.as_deref(),
            )
            .await;
        }
        "telegram:edit-forum-topic" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let topic_id = arg_i32(args, &["topicId", "topic_id"], 2)
                .ok_or_else(|| "Missing topicId".to_string())?;
            let input: ForumTopicInput = arg_typed(args, &["input", "options"], 3).unwrap_or_default();
            return channels::edit_forum_topic(pool, &account_id, &chat_id, topic_id, input).await;
        }
        "telegram:set-forum-topic-pinned" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let topic_id = arg_i32(args, &["topicId", "topic_id"], 2)
                .ok_or_else(|| "Missing topicId".to_string())?;
            let pinned = arg_bool(args, &["pinned"], 3).unwrap_or(true);
            return channels::set_forum_topic_pinned(pool, &account_id, &chat_id, topic_id, pinned)
                .await;
        }
        "telegram:delete-forum-topic" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let topic_id = arg_i32(args, &["topicId", "topic_id"], 2)
                .ok_or_else(|| "Missing topicId".to_string())?;
            return channels::delete_forum_topic_history(pool, &account_id, &chat_id, topic_id)
                .await;
        }
        "telegram:get-admin-log" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let channel_id = arg_str(args, &["channelId", "channel_id"], 1)?;
            let q = arg_opt_nonempty_str(args, &["q"], 2);
            let limit = arg_i32(args, &["limit"], 3);
            let max_id = arg_opt_nonempty_str(args, &["maxId", "max_id"], 4);
            let log = channels::get_admin_log(
                pool,
                &account_id,
                &channel_id,
                q.as_deref(),
                limit,
                max_id.as_deref(),
            )
            .await?;
            return serde_json::to_value(log).map_err(|e| e.to_string());
        }
        "telegram:create-group" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let title = arg_str(args, &["title"], 1)?;
            let user_ids = arg_str_vec(args, &["userIds", "user_ids"], 2);
            let dlg = channels::create_group(pool, &account_id, &title, &user_ids).await?;
            return serde_json::to_value(dlg).map_err(|e| e.to_string());
        }
        "telegram:create-channel" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let title = arg_str(args, &["title"], 1)?;
            let about = arg_opt_str(args, &["about"], 2).unwrap_or_default();
            let is_megagroup = arg_bool(args, &["isMegagroup", "is_megagroup"], 3).unwrap_or(false);
            let dlg =
                channels::create_channel(pool, &account_id, &title, &about, is_megagroup).await?;
            return serde_json::to_value(dlg).map_err(|e| e.to_string());
        }

        // --- Contacts & Activity Tracker & Export ---
        "telegram:get-contacts" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let list = contacts::get_contacts(pool, &account_id).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:block-user" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_str(args, &["userId", "user_id"], 1)?;
            let blocked = arg_bool(args, &["blocked"], 2).unwrap_or(true);
            let ok = if blocked {
                contacts::block_user(pool, &account_id, &user_id, false).await?
            } else {
                contacts::unblock_user(pool, &account_id, &user_id, false).await?
            };
            return Ok(Value::Bool(ok));
        }
        "telegram:block-peer" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let my_stories = arg_bool(args, &["myStoriesFrom", "my_stories_from"], 2).unwrap_or(false);
            let ok = contacts::block_user(pool, &account_id, &peer_id, my_stories).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:unblock-peer" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let my_stories = arg_bool(args, &["myStoriesFrom", "my_stories_from"], 2).unwrap_or(false);
            let ok = contacts::unblock_user(pool, &account_id, &peer_id, my_stories).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-blocked-peers" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let offset = arg_i32(args, &["offset"], 1).unwrap_or(0);
            let limit = arg_i32(args, &["limit"], 2).unwrap_or(50);
            let my_stories = arg_bool(args, &["myStoriesFrom", "my_stories_from"], 3).unwrap_or(false);
            return contacts::get_blocked_users(pool, &account_id, offset, limit, my_stories).await;
        }
        "telegram:get-common-chats" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_str(args, &["userId", "user_id"], 1)?;
            let limit = arg_i32(args, &["limit"], 2);
            let list = contacts::get_common_chats(pool, &account_id, &user_id, limit).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:get-user-activity" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_str(args, &["userId", "user_id"], 1)?;
            let cfg = config_repo::get_config(&runtime.db).unwrap_or_default();
            let ignored = cfg.ignored_user_tracking_ids.unwrap_or_default();
            let enabled = cfg.activity_tracker_enabled.unwrap_or(true) && !ignored.contains(&user_id);
            let stats =
                activity_repo::get_user_activity_stats(&runtime.db, &account_id, &user_id, enabled)?;
            return serde_json::to_value(stats).map_err(|e| e.to_string());
        }
        "telegram:get-contact-changes" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let filter = arg_val(args, &["filter"], 1).cloned().unwrap_or_else(|| json!({}));
            let change_type = filter.get("changeType").and_then(|v| v.as_str());
            let query = filter.get("query").and_then(|v| v.as_str());
            let limit = filter.get("limit").and_then(|v| v.as_u64()).unwrap_or(200) as usize;
            let events = activity_repo::get_contact_changes(
                &runtime.db,
                &account_id,
                change_type,
                query,
                limit,
            )?;
            return serde_json::to_value(events).map_err(|e| e.to_string());
        }
        "telegram:get-online-timeline" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let now = chrono::Utc::now().timestamp();
            let start = now - 86_400;
            let data = activity_repo::get_account_online_timeline(&runtime.db, &account_id, start, now)?;
            return serde_json::to_value(data).map_err(|e| e.to_string());
        }
        "telegram:sync-contacts-audit" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            return contacts::sync_contacts_audit(pool, &runtime.db, app, &account_id).await;
        }
        "telegram:get-user-change-history" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_str(args, &["userId", "user_id"], 1)?;
            let events = activity_repo::get_contact_changes(
                &runtime.db,
                &account_id,
                None,
                Some(&user_id),
                200,
            )?;
            return serde_json::to_value(events).map_err(|e| e.to_string());
        }
        "telegram:set-user-tracking" => {
            let user_id = arg_str(args, &["userId", "user_id"], 0)?;
            let enabled = arg_bool(args, &["enabled"], 1).unwrap_or(true);
            let cfg = config_repo::get_config(&runtime.db).unwrap_or_default();
            let mut ignored = cfg.ignored_user_tracking_ids.unwrap_or_default();
            if enabled {
                ignored.retain(|id| id != &user_id);
            } else if !ignored.contains(&user_id) {
                ignored.push(user_id.clone());
            }
            let _ = config_repo::update_config(&runtime.db, json!({ "ignoredUserTrackingIds": ignored }));
            let _ = app.emit("telegram:user-tracking-changed", json!({ "userId": user_id, "enabled": enabled }));
            return Ok(Value::Bool(true));
        }
        "telegram:get-user-tracking" => {
            let _account_id = arg_opt_str(args, &["accountId", "account_id"], 0);
            let user_id = arg_str(args, &["userId", "user_id"], 1)?;
            let cfg = config_repo::get_config(&runtime.db).unwrap_or_default();
            let ignored = cfg.ignored_user_tracking_ids.unwrap_or_default();
            return Ok(Value::Bool(!ignored.contains(&user_id)));
        }
        "telegram:clear-activity-data" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let kind = arg_opt_str(args, &["type"], 1).unwrap_or_else(|| "all".to_string());
            runtime.db.with_writer(|conn| {
                if kind == "all" || kind == "status" {
                    let _ = conn.execute(
                        "DELETE FROM activity_sessions WHERE account_id = ?1",
                        rusqlite::params![account_id],
                    );
                }
                if kind == "all" || kind == "changes" {
                    let _ = conn.execute(
                        "DELETE FROM contact_changes WHERE account_id = ?1",
                        rusqlite::params![account_id],
                    );
                }
                Ok(())
            })?;
            return Ok(Value::Bool(true));
        }
        "telegram:get-activity-stats" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let stats = runtime.db.with_reader(|conn| {
                let total_events: i64 = conn
                    .query_row(
                        "SELECT COUNT(*) FROM contact_changes WHERE account_id = ?1",
                        rusqlite::params![account_id],
                        |r| r.get(0),
                    )
                    .unwrap_or(0);
                let total_sessions: i64 = conn
                    .query_row(
                        "SELECT COUNT(*) FROM activity_sessions WHERE account_id = ?1",
                        rusqlite::params![account_id],
                        |r| r.get(0),
                    )
                    .unwrap_or(0);
                let total_users: i64 = conn
                    .query_row(
                        "SELECT COUNT(DISTINCT user_id) FROM activity_sessions WHERE account_id = ?1",
                        rusqlite::params![account_id],
                        |r| r.get(0),
                    )
                    .unwrap_or(0);
                Ok(json!({
                    "totalEvents": total_events,
                    "totalSessions": total_sessions,
                    "totalUsersTracked": total_users,
                    "dataSizeBytes": (total_events + total_sessions) * 256,
                }))
            })?;
            return Ok(stats);
        }
        "telegram:prune-activity-data" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            return prune_activity_data_impl(runtime, &account_id, args);
        }
        "telegram:get-full-user" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_str(args, &["userId", "user_id"], 1)?;
            let details = users::get_user_details(pool, &account_id, &user_id).await?;
            return serde_json::to_value(details).map_err(|e| e.to_string());
        }
        "telegram:import-contacts" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let list: Vec<ImportContactInput> = arg_typed(args, &["contacts"], 1).unwrap_or_default();
            return contacts::import_contacts(pool, &account_id, &list).await;
        }
        "telegram:add-contact" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_str(args, &["userId", "user_id"], 1)?;
            let first_name = arg_str(args, &["firstName", "first_name"], 2)?;
            let last_name = arg_opt_str(args, &["lastName", "last_name"], 3);
            let phone = arg_opt_str(args, &["phone"], 4);
            let exc = arg_bool(args, &["addPhonePrivacyException", "add_phone_privacy_exception"], 5)
                .unwrap_or(false);
            let note = arg_opt_nonempty_str(args, &["note"], 6);
            return contacts::add_contact(
                pool,
                &account_id,
                &user_id,
                &first_name,
                last_name.as_deref(),
                phone.as_deref(),
                exc,
                note.as_deref(),
            )
            .await;
        }
        "telegram:search-contacts" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let query = arg_opt_str(args, &["query"], 1).unwrap_or_default();
            let limit = arg_i32(args, &["limit"], 2);
            let res = contacts::search_contacts(pool, &account_id, &query, limit).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:get-top-peers" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let options = arg_val(args, &["options"], 1).cloned().unwrap_or_else(|| json!({}));
            return raw_rpc::invoke_mtproto_rpc(pool, &account_id, "contacts.getTopPeers", options)
                .await;
        }
        "telegram:get-birthdays" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let res =
                raw_rpc::invoke_mtproto_rpc(pool, &account_id, "contacts.getBirthdays", json!({}))
                    .await?;
            return Ok(res.get("contacts").cloned().unwrap_or_else(|| json!([])));
        }
        "telegram:get-requirements-to-contact" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_ids = arg_str_vec(args, &["userIds", "user_ids"], 1);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "users.getRequirementsToContact",
                json!({ "id": user_ids }),
            )
            .await;
        }
        "telegram:export-contact-card" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            return raw_rpc::invoke_mtproto_rpc(pool, &account_id, "contacts.exportContactToken", json!({}))
                .await;
        }
        "telegram:export-chat-history" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let options = arg_val(args, &["options"], 2).cloned().unwrap_or_else(|| json!({}));
            let save_to_file = arg_bool(args, &["saveToFile", "save_to_file"], 3).unwrap_or(true);
            return export_chat_history_impl(runtime, pool, &account_id, &chat_id, &options, save_to_file).await;
        }
        "telegram:get-my-full-profile" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let prof = users::get_my_full_profile(pool, &account_id).await?;
            return serde_json::to_value(prof).map_err(|e| e.to_string());
        }

        // --- Media / Stickers / Emoji / Ephemeral ---
        "telegram:send-media" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let file_path = arg_str(args, &["filePath", "file_path"], 2)?;
            let mut opts: SendMediaOptions =
                parse_send_media_options(arg_val(args, &["options"], 3), &file_path);
            opts.file_path = file_path;
            let msg = media_transfer::send_media(pool, &account_id, &chat_id, opts).await?;
            return serde_json::to_value(msg).map_err(|e| e.to_string());
        }
        "telegram:send-media-group" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let items = arg_val(args, &["items"], 2)
                .and_then(|v| v.as_array())
                .cloned()
                .unwrap_or_default();
            let base_opts: SendMediaOptions =
                parse_send_media_options(arg_val(args, &["options"], 3), "");
            let mut sent = Vec::with_capacity(items.len());
            for item in items {
                let Some(fp) = item.get("filePath").and_then(|v| v.as_str()) else {
                    continue;
                };
                let mut opts = base_opts.clone();
                opts.file_path = fp.to_string();
                if let Some(cap) = item.get("caption").and_then(|v| v.as_str()) {
                    opts.caption = Some(cap.to_string());
                }
                if item.get("forceDocument").and_then(|v| v.as_bool()) == Some(true) {
                    opts.force_document = Some(true);
                }
                let msg = media_transfer::send_media(pool, &account_id, &chat_id, opts).await?;
                sent.push(msg);
            }
            return serde_json::to_value(sent).map_err(|e| e.to_string());
        }
        "telegram:get-profile-photo" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let is_big = arg_bool(args, &["isBig", "is_big"], 2).unwrap_or(false);
            let url = media_transfer::download_avatar(pool, &account_id, &peer_id, is_big).await?;
            return serde_json::to_value(url).map_err(|e| e.to_string());
        }
        "telegram:get-user-profile-photos" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "userId", "user_id"], 1)?;
            let limit = arg_usize(args, &["limit"], 2).unwrap_or(20);
            let list = users::get_user_profile_photos(pool, &account_id, &peer_id, limit).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:download-media" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let thumb = arg_bool(args, &["thumb"], 3).unwrap_or(false);
            let res =
                media_transfer::download_media(pool, &account_id, &chat_id, msg_id, thumb).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:cancel-download-media" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let ok = media_transfer::cancel_download(pool, &account_id, &chat_id, msg_id);
            return Ok(Value::Bool(ok));
        }
        "telegram:get-custom-emoji" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let doc_id = arg_str(args, &["documentId", "document_id"], 1)?;
            let data = media_transfer::get_custom_emoji_data(pool, &account_id, &doc_id).await?;
            return Ok(data
                .and_then(|d| d.url)
                .map(Value::String)
                .unwrap_or(Value::Null));
        }
        "telegram:get-custom-emoji-data" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let doc_id = arg_str(args, &["documentId", "document_id"], 1)?;
            let data = media_transfer::get_custom_emoji_data(pool, &account_id, &doc_id).await?;
            return serde_json::to_value(data).map_err(|e| e.to_string());
        }
        "telegram:save-media-to-file" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let default_name = arg_opt_nonempty_str(args, &["defaultName", "default_name"], 3);
            let prompt_save_as = arg_bool(args, &["promptSaveAs", "prompt_save_as"], 4).unwrap_or(true);
            let Some(media_url) =
                media_transfer::download_media(pool, &account_id, &chat_id, msg_id, false).await?
            else {
                return Ok(json!({ "success": false, "error": "Media unavailable" }));
            };
            let src_path = resolve_media_url_to_path(&media_url)?;
            let file_name = default_name.unwrap_or_else(|| {
                src_path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("media.bin")
                    .to_string()
            });
            let dest_path = if prompt_save_as {
                let Some(dest) =
                    save_file_dialog_native("Save Media As", &file_name, "All Files (*.*)|*.*")
                        .await?
                else {
                    return Ok(json!({ "success": false, "canceled": true }));
                };
                PathBuf::from(dest)
            } else {
                let dl_dir = config_repo::get_config(&runtime.db)
                    .ok()
                    .and_then(|c| c.downloads_path)
                    .filter(|s| !s.trim().is_empty())
                    .map(PathBuf::from)
                    .unwrap_or_else(|| runtime.paths.downloads_dir.clone());
                let _ = std::fs::create_dir_all(&dl_dir);
                StorageGuardrails::get_non_colliding_path(&StorageGuardrails::resolve_safe_path(
                    &dl_dir, &file_name,
                )?)
            };
            std::fs::copy(&src_path, &dest_path)
                .map_err(|e| format!("Failed copying media file: {e}"))?;
            return Ok(json!({
                "success": true,
                "filePath": dest_path.to_string_lossy(),
                "fileName": file_name,
            }));
        }
        "telegram:show-media-in-folder" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let Some(media_url) =
                media_transfer::download_media(pool, &account_id, &chat_id, msg_id, false).await?
            else {
                return Ok(json!({ "success": false, "error": "Media not found" }));
            };
            let src_path = resolve_media_url_to_path(&media_url)?;
            let ok = reveal_in_file_manager(&src_path);
            return Ok(json!({ "success": ok, "filePath": src_path.to_string_lossy() }));
        }
        "telegram:open-media-file" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let Some(media_url) =
                media_transfer::download_media(pool, &account_id, &chat_id, msg_id, false).await?
            else {
                return Ok(json!({ "success": false, "error": "Media not found" }));
            };
            let src_path = resolve_media_url_to_path(&media_url)?;
            let _ = app
                .opener()
                .open_path(src_path.to_string_lossy().as_ref(), None::<&str>);
            return Ok(json!({ "success": true, "filePath": src_path.to_string_lossy() }));
        }
        "telegram:decode-waveform" => {
            let raw = extract_byte_buffer(arg_val(args, &["waveform"], 0))?;
            return serde_json::to_value(mappers::decode_waveform(&raw)).map_err(|e| e.to_string());
        }
        "telegram:encode-waveform" => {
            let samples: Vec<f64> = arg_typed(args, &["samples"], 0).unwrap_or_default();
            let encoded = mappers::encode_waveform(&samples);
            let as_u8: Vec<u8> = encoded;
            return serde_json::to_value(as_u8).map_err(|e| e.to_string());
        }
        "telegram:get-shared-media" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let filter_type = arg_opt_str(args, &["filterType", "filter_type"], 2)
                .unwrap_or_else(|| "media".to_string());
            let limit = arg_usize(args, &["limit"], 3).unwrap_or(50);
            let offset_id = arg_i32(args, &["offsetId", "offset_id"], 4).unwrap_or(0);
            let res = messaging::get_shared_media(
                pool,
                &account_id,
                &chat_id,
                &filter_type,
                offset_id,
                limit,
            )
            .await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:register-ephemeral-media" => {
            let token = arg_str(args, &["token"], 0)?;
            let file_path = arg_str(args, &["filePath", "file_path"], 1)?;
            let ttl = arg_u64(args, &["ttlSeconds", "ttl_seconds"], 2).unwrap_or(30);
            let view_once = arg_bool(args, &["viewOnce", "view_once"], 3).unwrap_or(false);
            let resolved = if file_path.starts_with("guidegram-media://")
                || file_path.starts_with("http://guidegram-media.localhost")
                || file_path.starts_with("https://guidegram-media.localhost")
            {
                resolve_media_url_to_path(&file_path)?
            } else {
                PathBuf::from(&file_path)
            };
            runtime.register_ephemeral_media(token, resolved, ttl, view_once);
            return Ok(Value::Bool(true));
        }
        "telegram:mark-ephemeral-played" => {
            let token = arg_str(args, &["token"], 0)?;
            let purged = runtime.purge_ephemeral_media(&token);
            return Ok(Value::Bool(purged));
        }
        "telegram:set-emoji-status" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let doc_id = arg_opt_nonempty_str(args, &["documentId", "document_id"], 1);
            let coll_id = arg_opt_nonempty_str(args, &["collectibleId", "collectible_id"], 2);
            let until = arg_i32(args, &["until"], 3);
            let ok = users::update_emoji_status(
                pool,
                &account_id,
                doc_id.as_deref(),
                coll_id.as_deref(),
                until,
            )
            .await?;
            return Ok(Value::Bool(ok));
        }

        // --- Cloud Folders ---
        "telegram:get-cloud-folders" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let list = folders::get_cloud_folders(pool, &account_id).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:update-dialog-filter" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let id = arg_i32(args, &["id"], 1).unwrap_or(0);
            let filter_data: Option<CloudFolderInput> = arg_typed(args, &["filterData", "filter_data"], 2);
            let ok = folders::update_cloud_folder(pool, &account_id, id, filter_data).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:update-dialog-filters-order" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let order = arg_i32_vec(args, &["order"], 1);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.updateDialogFiltersOrder",
                json!({ "order": order }),
            )
            .await;
        }
        "telegram:get-suggested-dialog-filters" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getSuggestedDialogFilters",
                json!({}),
            )
            .await;
        }
        "telegram:toggle-folder-pin" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let folder_id = arg_i32(args, &["folderId", "folder_id"], 1)
                .ok_or_else(|| "Missing folderId".to_string())?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 2)?;
            let pinned = arg_bool(args, &["pinned"], 3).unwrap_or(true);
            let existing = folders::get_cloud_folders(pool, &account_id).await?;
            let Some(target) = existing.into_iter().find(|f| f.id == folder_id) else {
                return Ok(Value::Bool(false));
            };
            let mut pinned_ids = target.pinned_peer_ids;
            if pinned {
                if !pinned_ids.contains(&chat_id) {
                    pinned_ids.push(chat_id);
                }
            } else {
                pinned_ids.retain(|id| id != &chat_id);
            }
            let input = CloudFolderInput {
                title: Some(target.title),
                emoticon: target.emoticon,
                include_peer_ids: Some(target.include_peer_ids),
                exclude_peer_ids: Some(target.exclude_peer_ids),
                pinned_peer_ids: Some(pinned_ids),
                contacts: target.contacts,
                non_contacts: target.non_contacts,
                groups: target.groups,
                broadcasts: target.broadcasts,
                bots: target.bots,
                exclude_muted: target.exclude_muted,
                exclude_read: target.exclude_read,
                exclude_archived: target.exclude_archived,
                color: target.color,
            };
            let ok = folders::update_cloud_folder(pool, &account_id, folder_id, Some(input)).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-folder-peer-dialogs" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_ids = arg_str_vec(args, &["peerIds", "peer_ids"], 1);
            let list = folders::get_folder_peer_dialogs(pool, &account_id, &peer_ids).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }

        // --- Stickers & GIFs ---
        "telegram:get-installed-stickers" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let list = stickers::get_installed_stickers(pool, &account_id).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:get-installed-emojis" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let list = stickers::get_installed_emojis(pool, &account_id).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:get-stickerset" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let set_id = arg_str(args, &["setId", "set_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let res = stickers::get_stickerset(pool, &account_id, &set_id, &access_hash).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:install-stickerset" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let set_id = arg_str(args, &["setId", "set_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let archived = arg_bool(args, &["archived"], 3).unwrap_or(false);
            let ok = stickers::install_stickerset(pool, &account_id, &set_id, &access_hash, archived)
                .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:uninstall-stickerset" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let set_id = arg_str(args, &["setId", "set_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let ok =
                stickers::uninstall_stickerset(pool, &account_id, &set_id, &access_hash).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:send-sticker" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let doc_id = arg_str(args, &["documentId", "document_id"], 2)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 3)?;
            let file_ref = arg_opt_nonempty_str(args, &["fileRef", "file_ref", "fileReferenceHex"], 4);
            let reply_to = arg_i32(args, &["replyToMsgId", "reply_to_msg_id"], 5);
            let msg = stickers::send_sticker(
                pool,
                &account_id,
                &chat_id,
                &doc_id,
                &access_hash,
                file_ref.as_deref(),
                reply_to,
            )
            .await?;
            return serde_json::to_value(msg).map_err(|e| e.to_string());
        }
        "telegram:get-sticker-data" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let doc_id = arg_str(args, &["documentId", "document_id"], 1)?;
            let access_hash = arg_opt_nonempty_str(args, &["accessHash", "access_hash"], 2);
            let file_ref = arg_opt_nonempty_str(args, &["fileRef", "file_ref", "fileReferenceHex"], 3);
            let dc_id = arg_i32(args, &["dcId", "dc_id"], 4);
            let res = media_transfer::get_sticker_data(
                pool,
                &account_id,
                &doc_id,
                access_hash.as_deref(),
                file_ref.as_deref(),
                dc_id,
            )
            .await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:get-recent-stickers" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let attached = arg_bool(args, &["attached"], 1).unwrap_or(false);
            let list = stickers::get_recent_stickers(pool, &account_id, attached).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:get-saved-gifs" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let list = media_transfer::get_saved_gifs(pool, &account_id).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:send-saved-gif" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let doc_id = arg_str(args, &["documentId", "document_id"], 2)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 3)?;
            let file_ref = arg_opt_str(args, &["fileRef", "file_ref", "fileReferenceHex"], 4)
                .unwrap_or_default();
            let reply_to = arg_i32(args, &["replyToMsgId", "reply_to_msg_id"], 5);
            let ok = media_transfer::send_saved_gif(
                pool,
                &account_id,
                &chat_id,
                &doc_id,
                &access_hash,
                &file_ref,
                reply_to,
            )
            .await?;
            return Ok(Value::Bool(ok));
        }

        // --- Stories & Boosts ---
        "telegram:get-all-stories" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let res = stories::get_all_stories(pool, &account_id).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:get-peer-stories" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let res = stories::get_peer_stories(pool, &account_id, &peer_id).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:get-story-media" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let story_id = arg_i32(args, &["storyId", "story_id"], 2)
                .ok_or_else(|| "Missing storyId".to_string())?;
            return download_story_media(pool, &account_id, &peer_id, story_id).await;
        }
        "telegram:read-stories" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let max_id = arg_i32(args, &["maxId", "max_id"], 2)
                .ok_or_else(|| "Missing maxId".to_string())?;
            let ok = stories::read_stories(pool, &account_id, &peer_id, max_id).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:send-story" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let file_path = arg_opt_nonempty_str(args, &["filePath", "file_path"], 1);
            let options = arg_val(args, &["options"], 2).cloned().unwrap_or_else(|| json!({}));
            return send_story_impl(pool, &account_id, file_path.as_deref(), &options, args).await;
        }
        "telegram:messaging-stories-send-story" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_opt_nonempty_str(args, &["peerId", "peer_id"], 1)
                .unwrap_or_else(|| "me".to_string());
            let media = arg_val(args, &["media"], 2).cloned().unwrap_or(Value::Null);
            let privacy_rules = arg_val(args, &["privacyRules", "privacy_rules"], 3)
                .cloned()
                .unwrap_or_else(|| json!([{ "_": "inputPrivacyValueAllowAll" }]));
            let caption = arg_opt_str(args, &["caption"], 4).unwrap_or_default();
            let mut params = json!({
                "peer": peer_id,
                "media": media,
                "privacy_rules": privacy_rules,
                "random_id": rand::random::<i64>().abs().max(1),
            });
            if !caption.is_empty() {
                if let Some(obj) = params.as_object_mut() {
                    obj.insert("caption".to_string(), Value::String(caption));
                }
            }
            return raw_rpc::invoke_mtproto_rpc(pool, &account_id, "stories.sendStory", params)
                .await;
        }
        "telegram:delete-story" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let story_id = arg_i32(args, &["storyId", "story_id"], 1)
                .ok_or_else(|| "Missing storyId".to_string())?;
            let peer_id = arg_opt_nonempty_str(args, &["peerId", "peer_id"], 2);
            let deleted =
                stories::delete_stories(pool, &account_id, &[story_id], peer_id.as_deref()).await?;
            return Ok(Value::Bool(!deleted.is_empty()));
        }
        "telegram:can-send-story" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_opt_str(args, &["peerId", "peer_id"], 1)
                .unwrap_or_else(|| "me".to_string());
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "stories.canSendStory",
                json!({ "peer": peer_id }),
            )
            .await;
        }
        "telegram:set-stories-privacy" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let privacy_val = arg_val(args, &["privacy"], 1).cloned().unwrap_or(Value::Null);
            let allowed_ids = arg_str_vec(args, &["allowedUserIds", "allowed_user_ids"], 2);
            let story_id = arg_i32(args, &["storyId", "story_id", "id"], 3);
            return set_stories_privacy_impl(
                pool,
                &runtime.db,
                &account_id,
                &privacy_val,
                &allowed_ids,
                story_id,
            )
            .await;
        }
        "telegram:export-story-link" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let story_id = arg_i32(args, &["storyId", "story_id"], 2)
                .ok_or_else(|| "Missing storyId".to_string())?;
            let res = raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "stories.exportStoryLink",
                json!({ "peer": peer_id, "id": story_id }),
            )
            .await?;
            return Ok(res.get("link").cloned().unwrap_or(res));
        }
        "telegram:toggle-story-pinned" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let story_ids = arg_i32_vec(args, &["storyIds", "story_ids"], 1);
            let pinned = arg_bool(args, &["pinned"], 2).unwrap_or(true);
            let peer_id = arg_opt_str(args, &["peerId", "peer_id"], 3)
                .unwrap_or_else(|| "me".to_string());
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "stories.togglePinned",
                json!({ "peer": peer_id, "id": story_ids, "pinned": pinned }),
            )
            .await;
        }
        "telegram:get-story-views-list" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let story_id = arg_i32(args, &["storyId", "story_id"], 1)
                .ok_or_else(|| "Missing storyId".to_string())?;
            let opts = arg_val(args, &["options"], 2).cloned().unwrap_or_else(|| json!({}));
            let peer_id = opts.get("peerId").and_then(|v| v.as_str());
            let offset = opts.get("offset").and_then(|v| v.as_str());
            let limit = opts
                .get("limit")
                .and_then(|v| v.as_i64())
                .and_then(|i| i32::try_from(i).ok());
            return stories::get_story_views(pool, &account_id, story_id, peer_id, offset, limit)
                .await;
        }
        "telegram:activate-story-stealth-mode" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let past = arg_bool(args, &["past"], 1).unwrap_or(true);
            let future = arg_bool(args, &["future"], 2).unwrap_or(true);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "stories.activateStealthMode",
                json!({ "past": past, "future": future }),
            )
            .await;
        }
        "telegram:send-story-reaction" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let story_id = arg_i32(args, &["storyId", "story_id"], 2)
                .ok_or_else(|| "Missing storyId".to_string())?;
            let reaction = arg_opt_str(args, &["reaction"], 3).unwrap_or_else(|| "❤️".to_string());
            return stories::send_story_reaction(pool, &account_id, &peer_id, story_id, &reaction)
                .await;
        }
        "telegram:get-stories-archive" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_opt_str(args, &["peerId", "peer_id"], 1)
                .unwrap_or_else(|| "me".to_string());
            let offset_id = arg_i32(args, &["offsetId", "offset_id"], 2).unwrap_or(0);
            let limit = arg_i32(args, &["limit"], 3).unwrap_or(50);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "stories.getStoriesArchive",
                json!({ "peer": peer_id, "offsetId": offset_id, "limit": limit }),
            )
            .await;
        }
        "telegram:get-pinned-stories" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_opt_nonempty_str(args, &["peerId", "peer_id"], 1);
            let offset_id = arg_i32(args, &["offsetId", "offset_id"], 2);
            let limit = arg_i32(args, &["limit"], 3);
            return stories::get_pinned_stories(
                pool,
                &account_id,
                peer_id.as_deref(),
                offset_id,
                limit,
            )
            .await;
        }
        "telegram:apply-channel-boost" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let channel_id = arg_str(args, &["channelId", "channel_id"], 1)?;
            let slots = arg_i32_vec(args, &["slots"], 2);
            let s_opt = if slots.is_empty() { None } else { Some(slots) };
            return channels::apply_boost(pool, &account_id, &channel_id, s_opt).await;
        }
        "telegram:get-my-boosts" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            return raw_rpc::invoke_mtproto_rpc(pool, &account_id, "premium.getMyBoosts", json!({}))
                .await;
        }
        "telegram:get-channel-boosts" | "telegram:get-channel-boost-status" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let channel_id = arg_str(args, &["channelId", "channel_id"], 1)?;
            let status = channels::get_channel_boosts(pool, &account_id, &channel_id).await?;
            return serde_json::to_value(status).map_err(|e| e.to_string());
        }

        // --- Business ---
        "telegram:get-business-profile" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let prof = business::get_business_profile(pool, &account_id).await?;
            return serde_json::to_value(prof).map_err(|e| e.to_string());
        }
        "telegram:update-business-intro" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let intro = arg_typed(args, &["intro"], 1);
            let ok = business::update_business_intro(pool, &account_id, intro).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:update-business-work-hours" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let wh = arg_typed(args, &["workHours", "work_hours"], 1);
            let ok = business::update_business_work_hours(pool, &account_id, wh).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:update-business-location" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let loc = arg_typed(args, &["location"], 1);
            let ok = business::update_business_location(pool, &account_id, loc).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:create-business-chat-link" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let link = arg_val(args, &["link"], 1).cloned().unwrap_or_else(|| json!({}));
            let message = link
                .get("message")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let title = link.get("title").and_then(|v| v.as_str());
            let res =
                business::create_business_chat_link(pool, &account_id, &message, title).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:edit-business-chat-link" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let slug = arg_str(args, &["slug"], 1)?;
            let link = arg_val(args, &["link"], 2).cloned().unwrap_or_else(|| json!({}));
            let message = link
                .get("message")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let title = link.get("title").and_then(|v| v.as_str());
            let res =
                business::edit_business_chat_link(pool, &account_id, &slug, &message, title).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:delete-business-chat-link" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let slug = arg_str(args, &["slug"], 1)?;
            let ok = business::delete_business_chat_link(pool, &account_id, &slug).await?;
            return Ok(Value::Bool(ok));
        }

        // --- Payments / Stars / Star Gifts ---
        "telegram:get-star-gifts" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_opt_nonempty_str(args, &["userId", "user_id"], 1);
            let list =
                payments::get_saved_star_gifts(pool, &account_id, user_id.as_deref(), None, None)
                    .await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:get-star-gift-catalog" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let list = payments::get_star_gifts(pool, &account_id, None).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:get-star-gift-media" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let doc_id = arg_str(args, &["documentId", "document_id"], 1)?;
            let res = media_transfer::get_sticker_data(pool, &account_id, &doc_id, None, None, None)
                .await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:get-star-gift-collection-traits" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let slug = arg_opt_nonempty_str(args, &["slug"], 1);
            return payments::get_star_gift_collection_traits(pool, &account_id, slug.as_deref()).await;
        }
        "telegram:convert-star-gift" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let msg_id = arg_i32(args, &["stargiftMsgId", "stargift_msg_id"], 1)
                .ok_or_else(|| "Missing stargiftMsgId".to_string())?;
            let peer_id = arg_opt_nonempty_str(args, &["peerId", "peer_id"], 2);
            let saved_id = arg_i64(args, &["savedId", "saved_id"], 3);
            let res = payments::convert_star_gift(
                pool,
                &account_id,
                msg_id,
                peer_id.as_deref(),
                saved_id,
            )
            .await?;
            return Ok(json!({ "success": true, "result": res }));
        }
        "telegram:send-paid-reaction" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let count = arg_i32(args, &["count"], 3).unwrap_or(1);
            let is_private = arg_bool(args, &["isPrivate", "is_private"], 4).unwrap_or(false);
            let ok = payments::send_paid_reaction(
                pool,
                &account_id,
                &chat_id,
                msg_id,
                count,
                is_private,
            )
            .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-stars-status" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let status = payments::get_stars_status(pool, &account_id, None, false).await?;
            return serde_json::to_value(status).map_err(|e| e.to_string());
        }
        "telegram:get-stars-transactions" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let offset = arg_opt_nonempty_str(args, &["offset"], 1);
            let limit = arg_i32(args, &["limit"], 2);
            let list = payments::get_stars_transactions(
                pool,
                &account_id,
                None,
                offset.as_deref(),
                limit,
            )
            .await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }

        // --- Security & Audit Vault ---
        "telegram:get-active-sessions" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let list = security_api::get_active_sessions(pool, &account_id).await?;
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "telegram:terminate-session" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let hash = arg_str(args, &["hash"], 1)?;
            let ok = security_api::terminate_session(pool, &account_id, &hash).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-privacy-settings" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let res = security_api::get_privacy_settings(pool, &account_id).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:get-two-factor-status" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let res = security_api::get_two_factor_status(pool, &account_id).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:security-set-privacy" | "telegram:set-privacy" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let key_val = arg_val(args, &["key"], 1)
                .ok_or_else(|| "Missing privacy key".to_string())?;
            let key_str = match key_val {
                Value::String(s) => s.clone(),
                other => serde_json::to_string(other).unwrap_or_default(),
            };
            let rules = arg_val(args, &["rules"], 2)
                .cloned()
                .unwrap_or_else(|| json!([]));
            return security_api::set_privacy_rules(pool, &account_id, &key_str, &rules).await;
        }
        "telegram:security-get-privacy" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let key_val = arg_val(args, &["key"], 1)
                .ok_or_else(|| "Missing privacy key".to_string())?;
            let key_str = match key_val {
                Value::String(s) => s.clone(),
                other => serde_json::to_string(other).unwrap_or_default(),
            };
            return security_api::get_privacy_rules(pool, &account_id, &key_str).await;
        }
        "telegram:security-get-notify-settings" | "telegram:get-notify-settings" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let scope = arg_opt_nonempty_str(args, &["peerId", "peer_id", "scope"], 1)
                .unwrap_or_else(|| "default".to_string());
            return security_api::get_notify_settings(pool, &account_id, &scope).await;
        }
        "telegram:security-update-notify-settings" | "telegram:update-notify-settings" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let scope = arg_opt_nonempty_str(args, &["peerId", "peer_id", "scope"], 1)
                .unwrap_or_else(|| "default".to_string());
            let settings_val = arg_val(args, &["settings"], 2)
                .cloned()
                .unwrap_or_else(|| json!({}));
            let input = security_api::parse_notify_settings_input(&settings_val);
            let ok =
                security_api::update_notify_settings(pool, &account_id, &scope, input).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:security-reset-notify-settings" | "telegram:reset-notify-settings" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let ok = security_api::reset_notify_settings(pool, &account_id).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:security-update-password" | "telegram:update-password-settings" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let password = arg_val(args, &["password"], 1)
                .cloned()
                .unwrap_or(Value::Null);
            let new_settings = arg_val(args, &["newSettings", "new_settings"], 2)
                .cloned()
                .unwrap_or_else(|| json!({}));
            let ok =
                security_api::update_password(pool, &account_id, &password, &new_settings).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:security-get-wallpapers" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let hash = arg_i64(args, &["hash"], 1);
            return security_api::get_wallpapers(pool, &account_id, hash).await;
        }
        "telegram:security-update-personal-channel" | "telegram:update-personal-channel" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let channel_id = arg_opt_nonempty_str(args, &["channelId", "channel_id"], 1);
            let ok = security_api::update_personal_channel(
                pool,
                &account_id,
                channel_id.as_deref(),
            )
            .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:security-update-color" | "telegram:update-color" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let is_short = channel == "telegram:update-color";
            let color = arg_i32(args, &["color"], if is_short { 2 } else { 1 });
            let bg_emoji_id = if is_short {
                arg_i64(args, &["backgroundEmojiId", "background_emoji_id"], 3)
            } else {
                arg_i64(args, &["backgroundEmojiId", "background_emoji_id"], 2)
            };
            let for_profile = arg_bool(
                args,
                &["forProfile", "for_profile"],
                if is_short { 1 } else { 3 },
            )
            .unwrap_or(false);
            let ok = security_api::update_color(
                pool,
                &account_id,
                color,
                bg_emoji_id,
                for_profile,
            )
            .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:payment-get-payment-form" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let invoice = arg_val(args, &["invoice"], 1)
                .cloned()
                .unwrap_or_else(|| json!({}));
            let theme_params = arg_val(args, &["themeParams", "theme_params"], 2).cloned();
            return payments::get_payment_form_with_theme(
                pool,
                &account_id,
                &invoice,
                theme_params.as_ref(),
            )
            .await;
        }
        "telegram:payment-send-payment-form" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let form_id = arg_i64(args, &["formId", "form_id"], 1)
                .ok_or_else(|| "Missing formId".to_string())?;
            let invoice = arg_val(args, &["invoice"], 2)
                .cloned()
                .unwrap_or_else(|| json!({}));
            let credentials = arg_val(args, &["credentials"], 3).cloned();
            let requested_info_id =
                arg_opt_nonempty_str(args, &["requestedInfoId", "requested_info_id"], 4);
            let shipping_option_id =
                arg_opt_nonempty_str(args, &["shippingOptionId", "shipping_option_id"], 5);
            let tip_amount = arg_i64(args, &["tipAmount", "tip_amount"], 6);
            return payments::send_payment_form(
                pool,
                &account_id,
                form_id,
                &invoice,
                credentials.as_ref(),
                requested_info_id.as_deref(),
                shipping_option_id.as_deref(),
                tip_amount,
            )
            .await;
        }
        "telegram:payment-send-star-gift" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "chatId", "chat_id"], 1)?;
            let gift_id = arg_str(args, &["giftId", "gift_id"], 2)?;
            let message = arg_opt_nonempty_str(args, &["message"], 3);
            let hide_name = arg_bool(args, &["hideName", "hide_name"], 4).unwrap_or(false);
            let include_upgrade =
                arg_bool(args, &["includeUpgrade", "include_upgrade"], 5).unwrap_or(false);
            return payments::send_star_gift(
                pool,
                &account_id,
                &peer_id,
                &gift_id,
                message.as_deref(),
                hide_name,
                include_upgrade,
            )
            .await;
        }
        "telegram:get-shield-audit-stats" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_opt_nonempty_str(args, &["chatId", "chat_id"], 1);
            let stats = audit_repo::get_audit_stats(&runtime.db, &account_id, chat_id.as_deref())?;
            return serde_json::to_value(stats).map_err(|e| e.to_string());
        }
        "telegram:purge-chat-deleted-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let count = audit_repo::purge_chat_deleted_messages(&runtime.db, &account_id, &chat_id)?;
            return Ok(json!({ "purgedCount": count }));
        }
        "telegram:purge-single-audit-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let ok =
                audit_repo::purge_single_audit_message(&runtime.db, &account_id, &chat_id, msg_id)?;
            return Ok(Value::Bool(ok));
        }
        "telegram:purge-all-shield-vault" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let ok = audit_repo::purge_all_shield_vault(&runtime.db, &account_id)?;
            return Ok(Value::Bool(ok));
        }
        "telegram:get-shield-vault-summary" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let summary = audit_repo::get_shield_vault_summary(&runtime.db, &account_id)?;
            return serde_json::to_value(summary).map_err(|e| e.to_string());
        }

        // --- Translation & Bots & Profile ---
        "telegram:translate-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let to_lang = arg_opt_str(args, &["toLang", "to_lang"], 3)
                .unwrap_or_else(|| "en".to_string());
            let res =
                messaging::translate_message(pool, &account_id, &chat_id, msg_id, &to_lang).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "telegram:send-bot-callback" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let data = arg_opt_nonempty_str(args, &["data"], 3);
            let row = arg_usize(args, &["row"], 4);
            let col = arg_usize(args, &["col"], 5);
            return bots::send_bot_callback_query(
                pool,
                &account_id,
                &chat_id,
                msg_id,
                data.as_deref(),
                row,
                col,
            )
            .await;
        }
        "telegram:request-web-view" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let bot_id = arg_str(args, &["botId", "bot_id"], 2)?;
            let url = arg_opt_nonempty_str(args, &["url"], 3);
            let start_param = arg_opt_nonempty_str(args, &["startParam", "start_param"], 4);
            let from_bot_menu = arg_bool(args, &["fromBotMenu", "from_bot_menu"], 5).unwrap_or(false);
            return bots::request_web_view(
                pool,
                &account_id,
                &peer_id,
                &bot_id,
                url.as_deref(),
                start_param.as_deref(),
                from_bot_menu,
            )
            .await;
        }
        "telegram:prolong-web-view" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id"], 1)?;
            let bot_id = arg_str(args, &["botId", "bot_id"], 2)?;
            let query_id = arg_str(args, &["queryId", "query_id"], 3)?;
            let silent = arg_bool(args, &["silent"], 4).unwrap_or(false);
            let ok = bots::prolong_web_view(pool, &account_id, &peer_id, &bot_id, &query_id, silent)
                .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:send-web-view-data" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_peer_id = arg_str(args, &["botPeerId", "bot_peer_id", "botId"], 1)?;
            let button_text = arg_opt_str(args, &["buttonText", "button_text"], 2).unwrap_or_default();
            let data = arg_opt_str(args, &["data"], 3).unwrap_or_default();
            let ok =
                bots::send_web_view_data(pool, &account_id, &bot_peer_id, &button_text, &data)
                    .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:start-bot" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_peer_id = arg_str(args, &["botPeerId", "bot_peer_id", "botId"], 1)?;
            let start_param = arg_opt_nonempty_str(args, &["startParam", "start_param"], 2);
            let cmd_text = match start_param {
                Some(p) => format!("/start {p}"),
                None => "/start".to_string(),
            };
            match messaging::send_message(pool, &account_id, &bot_peer_id, &cmd_text, None).await {
                Ok(msg) => return Ok(json!({ "success": true, "messageId": msg.id })),
                Err(e) => return Ok(json!({ "success": false, "error": e })),
            }
        }
        "telegram:get-bot-info" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_id = arg_opt_nonempty_str(args, &["botPeerId", "bot_peer_id", "botId"], 1);
            return bots::get_bot_info(pool, &account_id, bot_id.as_deref(), None).await;
        }
        "telegram:get-bot-menu-button" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_id = arg_str(args, &["botPeerId", "bot_peer_id", "botId", "bot_id", "userId"], 1)?;
            return bots::get_bot_menu_button(pool, &account_id, &bot_id).await;
        }
        "telegram:bot-set-commands" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let commands: Vec<BotCommandInput> =
                arg_typed(args, &["commands"], 1).unwrap_or_default();
            let scope_val = arg_val(args, &["scope"], 2).cloned();
            let lang_code = arg_opt_nonempty_str(args, &["langCode", "lang_code"], 3);
            let ok = set_bot_commands_impl(
                pool,
                &account_id,
                &commands,
                scope_val.as_ref(),
                lang_code.as_deref(),
            )
            .await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:update-profile" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let first_name = arg_opt_str(args, &["firstName", "first_name"], 1);
            let last_name = arg_opt_str(args, &["lastName", "last_name"], 2);
            let about = arg_opt_str(args, &["about"], 3);
            return users::update_profile(
                pool,
                &account_id,
                first_name.as_deref(),
                last_name.as_deref(),
                about.as_deref(),
            )
            .await;
        }
        "telegram:update-birthday" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let birthday: Option<BirthdayInput> = arg_typed(args, &["birthday"], 1);
            let ok = users::update_birthday(pool, &account_id, birthday).await?;
            return Ok(Value::Bool(ok));
        }
        "telegram:resolve-username" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let username = arg_str(args, &["username"], 1)?;
            let referer = arg_opt_nonempty_str(args, &["referer"], 2);
            let dlg =
                users::resolve_username(pool, &account_id, &username, referer.as_deref()).await?;
            return serde_json::to_value(dlg).map_err(|e| e.to_string());
        }

        // --- Paid Media & Explicit High-Traffic Alias Contract Mappings ---
        "telegram:send-paid-media" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let stars_amount = arg_i64(args, &["starsAmount", "stars_amount"], 2).unwrap_or(1);
            let media_val = arg_val(args, &["media"], 3).cloned().unwrap_or_else(|| json!([]));
            let caption = arg_opt_str(args, &["caption"], 4).unwrap_or_default();
            let payload = arg_opt_nonempty_str(args, &["payload"], 5);
            return send_paid_media_impl(
                pool,
                &account_id,
                &chat_id,
                stars_amount,
                &media_val,
                &caption,
                payload.as_deref(),
            )
            .await;
        }
        "telegram:send-quick-reply-messages" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "chatId", "chat_id"], 1)?;
            let shortcut_id = arg_i32(args, &["shortcutId", "shortcut_id"], 2)
                .ok_or_else(|| "Missing shortcutId".to_string())?;

            let mut ids: Vec<i32> = arg_val(args, &["id", "ids", "messageIds", "message_ids"], 3)
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|x| {
                            x.as_i64()
                                .map(|n| n as i32)
                                .or_else(|| x.as_str().and_then(|s| s.trim().parse::<i32>().ok()))
                        })
                        .filter(|&id| id > 0)
                        .collect()
                })
                .unwrap_or_default();

            let client = pool.get_connected_client(&account_id)?;
            let input_peer = pool.resolve_input_peer(&account_id, &peer_id).await?;

            if ids.is_empty() {
                let qr_msgs = client
                    .invoke(&tl::functions::messages::GetQuickReplyMessages {
                        shortcut_id,
                        id: None,
                        hash: 0,
                    })
                    .await
                    .map_err(|e| format!("messages.getQuickReplyMessages failed: {e}"))?;
                let raw_msgs = match qr_msgs {
                    tl::enums::messages::Messages::Messages(m) => m.messages,
                    tl::enums::messages::Messages::Slice(m) => m.messages,
                    tl::enums::messages::Messages::ChannelMessages(m) => m.messages,
                    tl::enums::messages::Messages::NotModified(_) => Vec::new(),
                };
                ids = raw_msgs
                    .into_iter()
                    .filter(|m| !matches!(m, tl::enums::Message::Empty(_)))
                    .map(|m| m.id())
                    .filter(|&id| id > 0)
                    .collect();
                ids.sort_unstable();
                ids.dedup();
                if ids.is_empty() {
                    return Err(format!(
                        "Quick reply shortcut {shortcut_id} has no messages."
                    ));
                }
            }

            let mut random_ids: Vec<i64> = arg_val(args, &["randomId", "random_id"], 4)
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|x| {
                            x.as_i64()
                                .or_else(|| x.as_str().and_then(|s| s.trim().parse::<i64>().ok()))
                        })
                        .collect()
                })
                .unwrap_or_default();
            if random_ids.len() != ids.len() {
                random_ids = (0..ids.len())
                    .map(|_| rand::random::<i64>().abs().max(1))
                    .collect();
            }

            let res = client
                .invoke(&tl::functions::messages::SendQuickReplyMessages {
                    peer: input_peer,
                    shortcut_id,
                    id: ids,
                    random_id: random_ids,
                })
                .await
                .map_err(|e| format!("messages.sendQuickReplyMessages failed: {e}"))?;
            let val = serde_json::to_value(&res).map_err(|e| e.to_string())?;
            return Ok(raw_rpc_norm::normalize_rpc_response(val));
        }
        "telegram:transcribe-audio" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id", "peerId", "peer_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id", "msgId", "msg_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.transcribeAudio",
                json!({ "peer": chat_id, "msg_id": msg_id }),
            )
            .await;
        }
        "telegram:bot-get-menu-button" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_id = arg_str(
                args,
                &["botId", "bot_id", "userId", "user_id", "botPeerId"],
                1,
            )?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "bots.getBotMenuButton",
                json!({ "user_id": bot_id }),
            )
            .await;
        }
        "telegram:bot-set-menu-button" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_id = arg_str(
                args,
                &["botId", "bot_id", "userId", "user_id", "botPeerId"],
                1,
            )?;
            let button = arg_val(args, &["button"], 2)
                .cloned()
                .filter(|v| !v.is_null())
                .unwrap_or_else(|| json!({ "_": "botMenuButtonDefault" }));
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "bots.setBotMenuButton",
                json!({ "user_id": bot_id, "button": button }),
            )
            .await;
        }
        "telegram:bot-get-info" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_id = arg_opt_nonempty_str(
                args,
                &["botId", "bot_id", "bot", "botPeerId", "bot_peer_id"],
                1,
            );
            let lang_code = arg_opt_str(args, &["langCode", "lang_code"], 2).unwrap_or_default();
            let mut params = Map::new();
            if let Some(bid) = bot_id {
                params.insert("bot".to_string(), Value::String(bid));
            }
            params.insert("lang_code".to_string(), Value::String(lang_code));
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "bots.getBotInfo",
                Value::Object(params),
            )
            .await;
        }
        "telegram:bot-set-info" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_id = arg_opt_nonempty_str(args, &["botId", "bot_id", "bot"], 1);
            let lang_code = arg_opt_str(args, &["langCode", "lang_code"], 2).unwrap_or_default();
            let name = arg_opt_str(args, &["name"], 3);
            let about = arg_opt_str(args, &["about"], 4);
            let description = arg_opt_str(args, &["description"], 5);
            let mut params = Map::new();
            if let Some(bid) = bot_id {
                params.insert("bot".to_string(), Value::String(bid));
            }
            params.insert("lang_code".to_string(), Value::String(lang_code));
            if let Some(n) = name {
                params.insert("name".to_string(), Value::String(n));
            }
            if let Some(a) = about {
                params.insert("about".to_string(), Value::String(a));
            }
            if let Some(d) = description {
                params.insert("description".to_string(), Value::String(d));
            }
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "bots.setBotInfo",
                Value::Object(params),
            )
            .await;
        }
        "telegram:bot-get-recommendations" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_id = arg_str(args, &["botId", "bot_id", "bot"], 1)?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "bots.getBotRecommendations",
                json!({ "bot": bot_id }),
            )
            .await;
        }
        "telegram:bot-invoke-webview-custom-method" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_id = arg_str(args, &["botId", "bot_id", "bot"], 1)?;
            let custom_method = arg_str(args, &["customMethod", "custom_method"], 2)?;
            let raw_params = arg_val(args, &["params"], 3).cloned().unwrap_or_else(|| json!({}));
            let data_json = if raw_params.get("_").and_then(|v| v.as_str()) == Some("dataJSON") {
                raw_params
            } else {
                let data_str = match raw_params {
                    Value::String(s) => s,
                    other => serde_json::to_string(&other).unwrap_or_else(|_| "{}".to_string()),
                };
                json!({ "_": "dataJSON", "data": data_str })
            };
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "bots.invokeWebViewCustomMethod",
                json!({
                    "bot": bot_id,
                    "custom_method": custom_method,
                    "params": data_json,
                }),
            )
            .await;
        }
        "telegram:update-business-away-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let msg = arg_val(args, &["away", "message"], 1).cloned().unwrap_or(Value::Null);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "account.updateBusinessAwayMessage",
                json!({ "message": msg }),
            )
            .await;
        }
        "telegram:update-business-greeting-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let msg = arg_val(args, &["greeting", "message"], 1).cloned().unwrap_or(Value::Null);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "account.updateBusinessGreetingMessage",
                json!({ "message": msg }),
            )
            .await;
        }
        "telegram:toggle-save-star-gift" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let raw_gift = arg_val(args, &["stargiftMsgId", "stargift", "stargift_msg_id"], 1)
                .ok_or_else(|| "Missing stargiftMsgId".to_string())?;
            let unsave = arg_bool(args, &["unsave"], 2).unwrap_or(false);
            let stargift = build_input_saved_star_gift(raw_gift)?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "payments.saveStarGift",
                json!({ "unsave": unsave, "stargift": stargift }),
            )
            .await;
        }
        "telegram:toggle-paid-reaction-privacy" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id", "peerId"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id", "msgId", "msg_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let is_private = arg_bool(args, &["isPrivate", "is_private", "private"], 3).unwrap_or(false);
            let priv_tl = if is_private {
                json!({ "_": "paidReactionPrivacyAnonymous" })
            } else {
                json!({ "_": "paidReactionPrivacyDefault" })
            };
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.togglePaidReactionPrivacy",
                json!({ "peer": chat_id, "msg_id": msg_id, "private": priv_tl }),
            )
            .await;
        }
        "telegram:channel-get-participants" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let channel_id = arg_str(args, &["channelId", "channel_id", "channel"], 1)?;
            let filter_name =
                arg_opt_nonempty_str(args, &["filterName", "filter_name", "filter"], 2)
                    .unwrap_or_else(|| "recent".to_string());
            let offset = arg_i32(args, &["offset"], 3).unwrap_or(0);
            let limit = arg_i32(args, &["limit"], 4).unwrap_or(50);
            let q = arg_opt_str(args, &["q", "query"], 5);
            let filter = build_channel_participants_filter(&filter_name, q.as_deref());
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "channels.getParticipants",
                json!({
                    "channel": channel_id,
                    "filter": filter,
                    "offset": offset,
                    "limit": limit,
                    "hash": 0,
                }),
            )
            .await;
        }
        "telegram:channel-get-admin-log" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let channel_id = arg_str(args, &["channelId", "channel_id", "channel"], 1)?;
            let opts = arg_val(args, &["options"], 2).cloned().unwrap_or_else(|| json!({}));
            let q = opts
                .get("q")
                .or_else(|| opts.get("query"))
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .or_else(|| arg_opt_str(args, &["q", "query"], 3))
                .unwrap_or_default();
            let limit = opts
                .get("limit")
                .and_then(|v| v.as_i64())
                .and_then(|i| i32::try_from(i).ok())
                .or_else(|| arg_i32(args, &["limit"], 4))
                .unwrap_or(50);
            let max_id = opts
                .get("maxId")
                .or_else(|| opts.get("max_id"))
                .cloned()
                .unwrap_or_else(|| json!(0));
            let min_id = opts
                .get("minId")
                .or_else(|| opts.get("min_id"))
                .cloned()
                .unwrap_or_else(|| json!(0));
            let mut params = json!({
                "channel": channel_id,
                "q": q,
                "max_id": max_id,
                "min_id": min_id,
                "limit": limit,
            });
            if let Some(obj) = params.as_object_mut() {
                if let Some(ef) = opts.get("eventsFilter").or_else(|| opts.get("events_filter")) {
                    obj.insert("events_filter".to_string(), ef.clone());
                }
                if let Some(admins) = opts.get("admins") {
                    obj.insert("admins".to_string(), admins.clone());
                }
            }
            return raw_rpc::invoke_mtproto_rpc(pool, &account_id, "channels.getAdminLog", params)
                .await;
        }
        "telegram:channel-toggle-forum" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let channel_id = arg_str(args, &["channelId", "channel_id", "channel"], 1)?;
            let enabled = arg_bool(args, &["enabled"], 2).unwrap_or(true);
            let tabs = arg_bool(args, &["tabs"], 3).unwrap_or(true);
            let sidebar = arg_bool(args, &["sidebar"], 4).unwrap_or(false);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "channels.toggleForum",
                json!({
                    "channel": channel_id,
                    "enabled": enabled,
                    "tabs": tabs,
                    "sidebar": sidebar,
                }),
            )
            .await;
        }
        "telegram:channel-update-paid-messages-price" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let channel_id = arg_str(args, &["channelId", "channel_id", "channel"], 1)?;
            let stars = arg_i64(args, &["stars", "sendPaidMessagesStars", "send_paid_messages_stars"], 2)
                .unwrap_or(0);
            let broadcast_allowed = arg_bool(
                args,
                &["broadcastMessagesAllowed", "broadcast_messages_allowed"],
                3,
            )
            .unwrap_or(true);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "channels.updatePaidMessagesPrice",
                json!({
                    "broadcast_messages_allowed": broadcast_allowed,
                    "channel": channel_id,
                    "send_paid_messages_stars": stars,
                }),
            )
            .await;
        }
        "telegram:get-inline-bot-results" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let bot_username = arg_str(args, &["botUsername", "bot_username", "bot"], 1)?;
            let query = arg_opt_str(args, &["query"], 2).unwrap_or_default();
            let offset = arg_opt_str(args, &["offset"], 3);
            let peer_id = arg_opt_nonempty_str(args, &["peerId", "peer_id", "peer"], 4);
            return bots::get_inline_bot_results(
                pool,
                &account_id,
                &bot_username,
                &query,
                offset.as_deref(),
                peer_id.as_deref(),
            )
            .await;
        }
        "telegram:send-inline-bot-result" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "peer"], 1)?;
            let query_id = arg_str(args, &["queryId", "query_id"], 2)?;
            let result_id = arg_str(args, &["resultId", "result_id", "id"], 3)?;
            let options: bots::SendInlineResultOptions =
                arg_typed(args, &["options"], 4).unwrap_or_default();
            return bots::send_inline_bot_result(
                pool,
                &account_id,
                &peer_id,
                &query_id,
                &result_id,
                options,
            )
            .await;
        }
        "telegram:get-game-high-scores" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "chatId"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id", "id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let user_id = arg_opt_nonempty_str(args, &["userId", "user_id"], 3)
                .unwrap_or_else(|| "me".to_string());
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.getGameHighScores",
                json!({ "peer": peer_id, "id": msg_id, "user_id": user_id }),
            )
            .await;
        }
        "telegram:set-game-score" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "chatId"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id", "id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let score = arg_i32(args, &["score"], 3).unwrap_or(0);
            let user_id = arg_opt_nonempty_str(args, &["userId", "user_id"], 4)
                .unwrap_or_else(|| "me".to_string());
            let force = arg_bool(args, &["force"], 5).unwrap_or(false);
            let edit_message = arg_bool(args, &["editMessage", "edit_message"], 6).unwrap_or(true);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.setGameScore",
                json!({
                    "peer": peer_id,
                    "id": msg_id,
                    "user_id": user_id,
                    "score": score,
                    "force": force,
                    "edit_message": edit_message,
                }),
            )
            .await;
        }
        "telegram:set-chat-theme" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id", "peerId"], 1)?;
            let theme = if let Some(t) = arg_val(args, &["theme"], 2).filter(|v| v.is_object()) {
                t.clone()
            } else {
                let emoticon = arg_opt_str(args, &["emoticon"], 2).unwrap_or_default();
                if emoticon.trim().is_empty() {
                    json!({ "_": "inputChatThemeEmpty" })
                } else {
                    json!({ "_": "inputChatTheme", "emoticon": emoticon })
                }
            };
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.setChatTheme",
                json!({ "peer": chat_id, "theme": theme }),
            )
            .await;
        }
        "telegram:set-chat-wallpaper" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id", "peerId"], 1)?;
            let slug = arg_opt_nonempty_str(args, &["wallpaperSlug", "wallpaper_slug"], 2);
            let for_both = arg_bool(args, &["forBoth", "for_both"], 3).unwrap_or(false);
            let mut params = json!({
                "peer": chat_id,
                "for_both": for_both,
                "revert": slug.is_none(),
            });
            if let Some(s) = slug {
                if let Some(obj) = params.as_object_mut() {
                    obj.insert(
                        "wallpaper".to_string(),
                        json!({ "_": "inputWallPaperSlug", "slug": s }),
                    );
                }
            }
            return raw_rpc::invoke_mtproto_rpc(pool, &account_id, "messages.setChatWallPaper", params)
                .await;
        }
        "telegram:set-account-ttl" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let days = arg_i32(args, &["days"], 1).unwrap_or(180);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "account.setAccountTTL",
                json!({ "ttl": { "_": "accountDaysTTL", "days": days } }),
            )
            .await;
        }
        "telegram:get-users" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let mut user_ids = arg_str_vec(args, &["userIds", "user_ids", "id"], 1);
            if user_ids.is_empty() {
                user_ids.push("me".to_string());
            }
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "users.getUsers",
                json!({ "id": user_ids }),
            )
            .await;
        }
        "telegram:delete-contacts" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_ids = arg_str_vec(args, &["userIds", "user_ids", "id"], 1);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "contacts.deleteContacts",
                json!({ "id": user_ids }),
            )
            .await;
        }
        "telegram:edit-close-friends" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let raw_ids = arg_str_vec(args, &["userIds", "user_ids", "id"], 1);
            let parsed_ids: Vec<i64> = raw_ids
                .iter()
                .filter_map(|s| s.trim().parse::<i64>().ok())
                .collect();
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "contacts.editCloseFriends",
                json!({ "id": parsed_ids }),
            )
            .await;
        }
        "telegram:block-contact" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "id"], 1)?;
            let my_stories = arg_bool(args, &["myStoriesFrom", "my_stories_from"], 2).unwrap_or(false);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "contacts.block",
                json!({ "id": peer_id, "my_stories_from": my_stories }),
            )
            .await;
        }
        "telegram:suggest-birthday" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let user_id = arg_str(args, &["userId", "user_id", "id"], 1)?;
            let day = arg_i32(args, &["day"], 2).unwrap_or(1);
            let month = arg_i32(args, &["month"], 3).unwrap_or(1);
            let year = arg_i32(args, &["year"], 4);
            let mut bd = json!({ "_": "birthday", "day": day, "month": month });
            if let Some(y) = year {
                if let Some(obj) = bd.as_object_mut() {
                    obj.insert("year".to_string(), Value::Number(y.into()));
                }
            }
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "users.suggestBirthday",
                json!({ "id": user_id, "birthday": bd }),
            )
            .await;
        }
        "telegram:get-located" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let lat = arg_val(args, &["lat"], 1).and_then(|v| v.as_f64()).unwrap_or(0.0);
            let long = arg_val(args, &["long"], 2).and_then(|v| v.as_f64()).unwrap_or(0.0);
            let background = arg_bool(args, &["background"], 3).unwrap_or(false);
            let self_expires = arg_i32(args, &["selfExpires", "self_expires"], 4);
            let mut params = json!({
                "background": background,
                "geo_point": { "_": "inputGeoPoint", "lat": lat, "long": long },
            });
            if let Some(exp) = self_expires {
                if let Some(obj) = params.as_object_mut() {
                    obj.insert("self_expires".to_string(), Value::Number(exp.into()));
                }
            }
            return raw_rpc::invoke_mtproto_rpc(pool, &account_id, "contacts.getLocated", params)
                .await;
        }
        "telegram:get-sponsored-peers" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let q = arg_opt_str(args, &["query", "q"], 1).unwrap_or_default();
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "contacts.getSponsoredPeers",
                json!({ "q": q }),
            )
            .await;
        }
        "telegram:view-sponsored-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let random_id = arg_val(args, &["randomIdHex", "random_id", "randomId"], 1)
                .cloned()
                .unwrap_or_else(|| Value::String(String::new()));
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.viewSponsoredMessage",
                json!({ "random_id": random_id }),
            )
            .await;
        }
        "telegram:click-sponsored-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let random_id = arg_val(args, &["randomIdHex", "random_id", "randomId"], 1)
                .cloned()
                .unwrap_or_else(|| Value::String(String::new()));
            let media = arg_bool(args, &["media"], 2).unwrap_or(false);
            let fullscreen = arg_bool(args, &["fullscreen"], 3).unwrap_or(false);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.clickSponsoredMessage",
                json!({ "random_id": random_id, "media": media, "fullscreen": fullscreen }),
            )
            .await;
        }
        "telegram:report-sponsored-message" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let random_id = arg_val(args, &["randomIdHex", "random_id", "randomId"], 1)
                .cloned()
                .unwrap_or_else(|| Value::String(String::new()));
            let option = arg_val(args, &["optionHex", "option"], 2)
                .cloned()
                .unwrap_or_else(|| Value::String(String::new()));
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.reportSponsoredMessage",
                json!({ "random_id": random_id, "option": option }),
            )
            .await;
        }
        "telegram:payment-get-saved-star-gifts" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_opt_nonempty_str(args, &["peerId", "peer_id", "peer"], 1)
                .unwrap_or_else(|| "me".to_string());
            let opts = arg_val(args, &["options"], 2).cloned().unwrap_or_else(|| json!({}));
            let offset = opts
                .get("offset")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let limit = opts
                .get("limit")
                .and_then(|v| v.as_i64())
                .unwrap_or(50);
            let mut params = json!({
                "peer": peer_id,
                "offset": offset,
                "limit": limit,
            });
            if let (Some(dst), Some(src)) = (params.as_object_mut(), opts.as_object()) {
                for (k, v) in src {
                    if !dst.contains_key(k) {
                        dst.insert(k.clone(), v.clone());
                    }
                }
            }
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "payments.getSavedStarGifts",
                params,
            )
            .await;
        }
        "telegram:payment-connect-star-ref-bot" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "peer"], 1)?;
            let bot_id = arg_str(args, &["botId", "bot_id", "bot"], 2)?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "payments.connectStarRefBot",
                json!({ "peer": peer_id, "bot": bot_id }),
            )
            .await;
        }
        "telegram:join-chatlist-invite" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let slug = arg_str(args, &["slug"], 1)?;
            let peer_ids = arg_str_vec(args, &["peerIds", "peer_ids", "peers"], 2);
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "chatlists.joinChatlistInvite",
                json!({ "slug": slug, "peers": peer_ids }),
            )
            .await;
        }
        "telegram:system-chatlists-get-exported-invites" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chatlist_id = arg_i32(args, &["chatlistId", "chatlist_id", "filterId"], 1)
                .ok_or_else(|| "Missing chatlistId".to_string())?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "chatlists.getExportedInvites",
                json!({
                    "chatlist": { "_": "inputChatlistDialogFilter", "filter_id": chatlist_id }
                }),
            )
            .await;
        }
        "telegram:update-connected-bot" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let deleted = arg_bool(args, &["deleted"], 1).unwrap_or(false);
            let rights = arg_val(args, &["rights"], 2).cloned();
            let bot_id = arg_str(args, &["botId", "bot_id", "bot"], 3)?;
            let recipients = arg_val(args, &["recipients"], 4)
                .cloned()
                .filter(|v| !v.is_null())
                .unwrap_or_else(|| json!({ "_": "inputBusinessBotRecipients" }));
            let mut params = json!({
                "deleted": deleted,
                "bot": bot_id,
                "recipients": recipients,
            });
            if let Some(r) = rights.filter(|v| !v.is_null()) {
                if let Some(obj) = params.as_object_mut() {
                    obj.insert("rights".to_string(), r);
                }
            }
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "account.updateConnectedBot",
                params,
            )
            .await;
        }
        "telegram:toggle-no-paid-messages-exception" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let refund_charged =
                arg_bool(args, &["refundCharged", "refund_charged"], 1).unwrap_or(false);
            let require_payment =
                arg_bool(args, &["requirePayment", "require_payment"], 2).unwrap_or(false);
            let parent_peer_id =
                arg_opt_nonempty_str(args, &["parentPeerId", "parent_peer_id", "parentPeer"], 3);
            let user_id = arg_str(
                args,
                &["userIdId", "user_id_id", "userId", "user_id"],
                4,
            )?;
            let mut params = json!({
                "refund_charged": refund_charged,
                "require_payment": require_payment,
                "user_id": user_id,
            });
            if let Some(pp) = parent_peer_id {
                if let Some(obj) = params.as_object_mut() {
                    obj.insert("parent_peer".to_string(), Value::String(pp));
                }
            }
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "account.toggleNoPaidMessagesException",
                params,
            )
            .await;
        }
        "telegram:toggle-web-browser-settings-exception" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let delete =
                arg_bool(args, &["deleteException", "delete_exception", "delete"], 1).unwrap_or(false);
            let open_external =
                arg_bool(args, &["openExternalBrowser", "open_external_browser"], 2);
            let url = arg_str(args, &["url"], 3)?;
            let mut params = json!({ "delete": delete, "url": url });
            if let Some(oe) = open_external {
                if let Some(obj) = params.as_object_mut() {
                    obj.insert("open_external_browser".to_string(), Value::Bool(oe));
                }
            }
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "account.toggleWebBrowserSettingsException",
                params,
            )
            .await;
        }

        // --- Layer 239 Specialized (-raw) Channels ---
        "telegram:messages:report-not-spam-raw" => {
            let account_id = runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let params = extract_raw_rpc_params(args);
            let peer_val = params
                .get("peer")
                .or_else(|| params.get("peerId"))
                .or_else(|| params.get("peer_id"))
                .or_else(|| params.get("chatId"))
                .or_else(|| params.get("chat_id"))
                .cloned()
                .filter(|v| !v.is_null())
                .or_else(|| {
                    arg_opt_nonempty_str(args, &["peer", "peerId", "peer_id", "chatId"], 1)
                        .map(Value::String)
                })
                .ok_or_else(|| {
                    "Missing required peer parameter for messages.reportNotSpam".to_string()
                })?;
            return raw_rpc::invoke_mtproto_rpc(
                pool,
                &account_id,
                "messages.reportNotSpam",
                json!({ "peer": peer_val }),
            )
            .await;
        }
        "telegram:payments:get-resale-star-gifts-merged-raw" => {
            let account_id = runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let params = extract_raw_rpc_params(args);
            let mut target_gift_ids: Vec<Value> = Vec::new();
            if let Some(gid) = params
                .get("giftId")
                .or_else(|| params.get("gift_id"))
                .cloned()
                .filter(|v| !v.is_null())
            {
                target_gift_ids.push(gid);
            } else if let Some(arr) = params
                .get("giftIds")
                .or_else(|| params.get("gift_ids"))
                .and_then(|v| v.as_array())
            {
                for item in arr.iter().take(5) {
                    if !item.is_null() {
                        target_gift_ids.push(item.clone());
                    }
                }
            }

            if target_gift_ids.len() == 1 {
                let mut rpc_params = params.as_object().cloned().unwrap_or_default();
                rpc_params.insert("gift_id".to_string(), target_gift_ids.remove(0));
                rpc_params
                    .entry("offset".to_string())
                    .or_insert_with(|| Value::String(String::new()));
                rpc_params
                    .entry("limit".to_string())
                    .or_insert_with(|| Value::Number(50.into()));
                return raw_rpc::invoke_mtproto_rpc(
                    pool,
                    &account_id,
                    "payments.getResaleStarGifts",
                    Value::Object(rpc_params),
                )
                .await;
            }

            if target_gift_ids.is_empty() {
                let catalog = raw_rpc::invoke_mtproto_rpc(
                    pool,
                    &account_id,
                    "payments.getStarGifts",
                    json!({ "hash": 0 }),
                )
                .await?;
                if let Some(gifts) = catalog.get("gifts").and_then(|v| v.as_array()) {
                    for g in gifts {
                        let inner = g.get("Gift").or_else(|| g.get("Unique")).unwrap_or(g);
                        let has_resale = inner
                            .get("availability_resale")
                            .or_else(|| inner.get("availabilityResale"))
                            .and_then(|v| {
                                v.as_i64()
                                    .or_else(|| v.as_str().and_then(|s| s.parse::<i64>().ok()))
                            })
                            .is_some_and(|n| n > 0)
                            || inner
                                .get("resell_min_stars")
                                .or_else(|| inner.get("resale_min_stars"))
                                .or_else(|| inner.get("resellMinStars"))
                                .and_then(|v| {
                                    v.as_i64()
                                        .or_else(|| v.as_str().and_then(|s| s.parse::<i64>().ok()))
                                })
                                .is_some_and(|n| n > 0);
                        if has_resale {
                            if let Some(id_val) = inner
                                .get("gift_id")
                                .or_else(|| inner.get("id"))
                                .cloned()
                                .filter(|v| !v.is_null())
                            {
                                target_gift_ids.push(id_val);
                                if target_gift_ids.len() >= 5 {
                                    break;
                                }
                            }
                        }
                    }
                }
            }

            let mut merged: Vec<Value> = Vec::new();
            let base_offset = params
                .get("offset")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let per_gift_limit = params
                .get("limit")
                .and_then(|v| v.as_i64())
                .unwrap_or(20)
                .clamp(1, 50);

            for gid in target_gift_ids {
                let mut rpc_params = params.as_object().cloned().unwrap_or_default();
                rpc_params.insert("gift_id".to_string(), gid);
                rpc_params.insert("offset".to_string(), Value::String(base_offset.clone()));
                rpc_params.insert("limit".to_string(), Value::Number(per_gift_limit.into()));
                if let Ok(res) = raw_rpc::invoke_mtproto_rpc(
                    pool,
                    &account_id,
                    "payments.getResaleStarGifts",
                    Value::Object(rpc_params),
                )
                .await
                {
                    if let Some(arr) = res.get("gifts").and_then(|v| v.as_array()) {
                        merged.extend(arr.iter().cloned());
                    }
                }
            }

            return Ok(json!({
                "gifts": merged,
                "count": merged.len(),
                "layer": 239,
            }));
        }

        // --- Agent.*, AiCompose.setChatStyle & BYOK Encrypted Vault (M2 / L2) ---
        "agent:get-providers" => {
            let account_id =
                runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let hash = arg_i64(args, &["hash"], 1).unwrap_or(0);
            let res = agent::get_providers(pool, &account_id, hash).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "agent:get-models" => {
            let account_id =
                runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let provider = arg_str(args, &["provider"], 1)?;
            let query = arg_opt_nonempty_str(args, &["query"], 2);
            let offset = arg_opt_nonempty_str(args, &["offset"], 3);
            let limit = arg_i32(args, &["limit"], 4).unwrap_or(50);
            let res = agent::get_models(pool, &account_id, &provider, query, offset, limit).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "agent:get-settings" => {
            let account_id =
                runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let res = agent::get_settings(pool, &account_id).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "agent:connect" => {
            let account_id =
                runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let use_vault_key_id =
                arg_opt_nonempty_str(args, &["useVaultKeyId", "use_vault_key_id"], 3);
            let (provider, secret_key) = if let Some(vault_id) = use_vault_key_id {
                let (summary, decrypted) = vault_repo::resolve_byok_secret_internal(&runtime.db, &vault_id)?
                    .ok_or_else(|| format!("BYOK vault key '{vault_id}' not found"))?;
                let prov = arg_opt_nonempty_str(args, &["provider"], 1)
                    .unwrap_or(summary.provider);
                (prov, decrypted)
            } else {
                let prov = arg_str(args, &["provider"], 1)?;
                let raw = arg_str_raw(args, &["key", "apiKey", "api_key"], 2)?;
                (prov, vault_repo::ZeroizedSecret::new(raw))
            };
            let res = agent::connect(pool, &account_id, &provider, secret_key.as_str())
                .await
                .map_err(|e| vault_repo::scrub_secret_text(&e, Some(secret_key.as_str())))?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "agent:disconnect" => {
            let account_id =
                runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let provider = arg_str(args, &["provider"], 1)?;
            let res = agent::disconnect(pool, &account_id, &provider).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "agent:set-active-provider" => {
            let account_id =
                runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let provider = arg_str(args, &["provider"], 1)?;
            let res = agent::set_active_provider(pool, &account_id, &provider).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "agent:set-model" => {
            let account_id =
                runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let model = arg_str(args, &["model"], 1)?;
            let res = agent::set_model(pool, &account_id, &model).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "agent:set-effort" => {
            let account_id =
                runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let effort = arg_str(args, &["effort"], 1)?;
            let res = agent::set_effort(pool, &account_id, &effort).await?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "aicompose:set-chat-style" => {
            let account_id =
                runtime.resolve_default_account_id(account_hint_from_args(args))?;
            let peer_id = arg_str(args, &["peerId", "peer_id", "peer", "chatId"], 1)?;
            let style: Option<agent::AiComposeStyleInput> =
                arg_typed(args, &["style"], 2);
            let ok = agent::set_chat_style(pool, &account_id, &peer_id, style).await?;
            return Ok(Value::Bool(ok));
        }
        "byok:list-keys" => {
            let provider = arg_opt_nonempty_str(args, &["provider"], 0);
            let keys = vault_repo::list_byok_keys(&runtime.db, provider.as_deref())?;
            return serde_json::to_value(keys).map_err(|e| e.to_string());
        }
        "byok:save-key" => {
            let api_key = arg_str_raw(args, &["apiKey", "api_key", "key"], 2)?;
            let input = vault_repo::SaveByokKeyInput {
                id: arg_opt_nonempty_str(args, &["id"], 0),
                provider: arg_str(args, &["provider"], 1)?,
                label: arg_opt_nonempty_str(args, &["label"], 3),
                api_key: api_key.clone(),
                model_default: arg_opt_nonempty_str(args, &["modelDefault", "model_default"], 4),
            };
            let saved = vault_repo::save_byok_key(&runtime.db, input)
                .map_err(|e| vault_repo::scrub_secret_text(&e, Some(&api_key)))?;
            return serde_json::to_value(saved).map_err(|e| e.to_string());
        }
        "byok:delete-key" => {
            let id = arg_str(args, &["id"], 0)?;
            let ok = vault_repo::delete_byok_key(&runtime.db, &id)?;
            return Ok(Value::Bool(ok));
        }
        "byok:set-default-model" => {
            let id = arg_str(args, &["id"], 0)?;
            let model_default = arg_str_raw(args, &["modelDefault", "model_default", "model"], 1)?;
            let updated =
                vault_repo::update_byok_default_model(&runtime.db, &id, &model_default)?;
            return serde_json::to_value(updated).map_err(|e| e.to_string());
        }
        "byok:get-bridge-status" => {
            let mcp_status = runtime.mcp_server.get_status();
            let summary =
                crate::mcp::tools::get_byok_agent_bridge_summary(pool, &runtime.db, mcp_status)?;
            return Ok(summary);
        }
        "byok:run-workflow" => {
            let workflow = arg_str(args, &["workflow"], 0)?;
            let account_id = arg_opt_nonempty_str(args, &["accountId", "account_id"], 1);
            let limit = arg_usize(args, &["limit"], 2).unwrap_or(20);
            let out = crate::mcp::tools::execute_byok_agent_workflow(
                pool,
                &runtime.db,
                &workflow,
                account_id.as_deref(),
                limit,
            )
            .await?;
            return Ok(out);
        }

        // --- M8: TinyASR, TinyLID, FTS5 Voice Search, Offline Translate/Spell & L4 Encrypted Backup ---
        "asr:get-model-status" => {
            let models_dir = runtime.paths.data_dir.join("models");
            let model_id = arg_opt_nonempty_str(args, &["modelId", "model_id"], 0);
            if let Some(id) = model_id {
                let sha = arg_opt_nonempty_str(args, &["expectedSha256", "expected_sha256"], 1);
                let st = asr_engine::check_model_pack(&models_dir, &id, sha.as_deref());
                return serde_json::to_value(st).map_err(|e| e.to_string());
            }
            let list = asr_engine::list_model_packs(&models_dir);
            return serde_json::to_value(list).map_err(|e| e.to_string());
        }
        "asr:transcribe-local" => {
            let audio_path_opt = arg_opt_nonempty_str(args, &["filePath", "file_path", "audioPath"], 0);
            let audio_b64_opt = arg_opt_nonempty_str(args, &["audioBase64", "audio_base64"], 1);
            let account_id = arg_opt_nonempty_str(args, &["accountId", "account_id"], 2);
            let chat_id = arg_opt_nonempty_str(args, &["chatId", "chat_id"], 3);
            let msg_id = arg_i32(args, &["messageId", "message_id", "msgId", "msg_id"], 4);
            let lang_hint = arg_opt_nonempty_str(args, &["languageHint", "language_hint", "lang"], 5);
            let expected_sha = arg_opt_nonempty_str(args, &["expectedSha256", "expected_sha256"], 6);
            let index_fts = arg_bool(args, &["indexTranscript", "index_transcript"], 7).unwrap_or(true);

            let audio_bytes: Vec<u8> = if let Some(b64) = audio_b64_opt {
                BASE64
                    .decode(b64.trim())
                    .map_err(|e| format!("Invalid base64 audio payload: {e}"))?
            } else if let Some(ref fp) = audio_path_opt {
                let resolved = if fp.starts_with("guidegram-media://")
                    || fp.starts_with("http://guidegram-media.localhost")
                    || fp.starts_with("https://guidegram-media.localhost")
                {
                    resolve_media_url_to_path(fp)?
                } else {
                    PathBuf::from(fp)
                };
                let allowed = runtime
                    .storage_guardrails
                    .read()
                    .map(|g| g.is_path_within_authorized_bounds(&resolved))
                    .unwrap_or(false);
                if !allowed {
                    return Err("Access denied: audio file path is outside authorized storage bounds".to_string());
                }
                tokio::fs::read(&resolved)
                    .await
                    .map_err(|e| format!("Failed reading audio file {}: {e}", resolved.display()))?
            } else if let (Some(ref acc), Some(ref cid), Some(mid)) =
                (&account_id, &chat_id, msg_id)
            {
                let media_url = media_transfer::download_media(pool, acc, cid, mid, false)
                    .await?
                    .ok_or_else(|| "Could not download voice message audio".to_string())?;
                let resolved = resolve_media_url_to_path(&media_url)?;
                tokio::fs::read(&resolved)
                    .await
                    .map_err(|e| format!("Failed reading cached voice audio: {e}"))?
            } else {
                Vec::new()
            };

            let models_dir = runtime.paths.data_dir.join("models");
            let _permit = asr_worker_semaphore()
                .acquire()
                .await
                .map_err(|_| "ASR worker semaphore closed".to_string())?;
            let res = tokio::task::spawn_blocking(move || {
                asr_engine::transcribe_audio_bytes(
                    &models_dir,
                    &audio_bytes,
                    lang_hint.as_deref(),
                    expected_sha.as_deref(),
                )
            })
            .await
            .map_err(|e| format!("ASR worker task panicked: {e}"))?;

            if res.ok && index_fts && !res.text.trim().is_empty() {
                if let (Some(acc), Some(cid), Some(mid)) =
                    (account_id.as_deref(), chat_id.as_deref(), msg_id)
                {
                    let _ = voice_repo::upsert_voice_transcript(
                        &runtime.db,
                        acc,
                        cid,
                        mid,
                        Some(&res.language),
                        &res.text,
                        &res.engine,
                    );
                }
            }
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "asr:index-transcript" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id", "msgId", "msg_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let text = arg_str(args, &["text"], 3)?;
            let lang = arg_opt_nonempty_str(args, &["lang", "language"], 4);
            let engine = arg_opt_nonempty_str(args, &["engine"], 5)
                .unwrap_or_else(|| "telegram".to_string());
            let record = voice_repo::upsert_voice_transcript(
                &runtime.db,
                &account_id,
                &chat_id,
                msg_id,
                lang.as_deref(),
                &text,
                &engine,
            )?;
            return serde_json::to_value(record).map_err(|e| e.to_string());
        }
        "asr:get-transcript" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let chat_id = arg_str(args, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(args, &["messageId", "message_id", "msgId", "msg_id"], 2)
                .ok_or_else(|| "Missing messageId".to_string())?;
            let rec = voice_repo::get_voice_transcript(&runtime.db, &account_id, &chat_id, msg_id)?;
            return serde_json::to_value(rec).map_err(|e| e.to_string());
        }
        "asr:search-transcripts" => {
            let query = arg_str(args, &["query"], 0)?;
            let account_id = arg_opt_nonempty_str(args, &["accountId", "account_id"], 1);
            let chat_id = arg_opt_nonempty_str(args, &["chatId", "chat_id"], 2);
            let limit = arg_usize(args, &["limit"], 3).unwrap_or(30);
            let hits = voice_repo::search_voice_transcripts_fts(
                &runtime.db,
                account_id.as_deref(),
                chat_id.as_deref(),
                &query,
                limit,
            )?;
            return serde_json::to_value(hits).map_err(|e| e.to_string());
        }
        "lid:detect-text" => {
            let text = arg_opt_str(args, &["text"], 0).unwrap_or_default();
            let res = text_lid::detect_text_language_impl(&text);
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "lid:detect-audio" => {
            let audio_path_opt = arg_opt_nonempty_str(args, &["filePath", "file_path"], 0);
            let audio_b64_opt = arg_opt_nonempty_str(args, &["audioBase64", "audio_base64"], 1);
            let expected_sha = arg_opt_nonempty_str(args, &["expectedSha256", "expected_sha256"], 2);

            let audio_bytes: Vec<u8> = if let Some(b64) = audio_b64_opt {
                BASE64
                    .decode(b64.trim())
                    .map_err(|e| format!("Invalid base64 audio payload: {e}"))?
            } else if let Some(ref fp) = audio_path_opt {
                let path = PathBuf::from(fp);
                let allowed = runtime
                    .storage_guardrails
                    .read()
                    .map(|g| g.is_path_within_authorized_bounds(&path))
                    .unwrap_or(false);
                if !allowed {
                    return Err("Access denied: audio path outside authorized bounds".to_string());
                }
                tokio::fs::read(&path)
                    .await
                    .map_err(|e| format!("Failed reading audio file: {e}"))?
            } else {
                Vec::new()
            };

            let models_dir = runtime.paths.data_dir.join("models");
            let _permit = asr_worker_semaphore()
                .acquire()
                .await
                .map_err(|_| "ASR/LID worker semaphore closed".to_string())?;
            let res = tokio::task::spawn_blocking(move || {
                asr_engine::detect_audio_language(&models_dir, &audio_bytes, expected_sha.as_deref())
            })
            .await
            .map_err(|e| format!("Audio LID task failed: {e}"))?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "offline:translate-text" => {
            let text = arg_str(args, &["text"], 0)?;
            let target_lang = arg_opt_nonempty_str(args, &["targetLang", "target_lang", "toLang"], 1)
                .unwrap_or_else(|| "fa".to_string());
            let source_lang = arg_opt_nonempty_str(args, &["sourceLang", "source_lang", "fromLang"], 2);
            let res = offline_nlp::translate_offline(
                &runtime.db,
                &text,
                &target_lang,
                source_lang.as_deref(),
            )?;
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "offline:save-translation-memory" => {
            let source_lang = arg_str(args, &["sourceLang", "source_lang", "fromLang"], 0)?;
            let target_lang = arg_str(args, &["targetLang", "target_lang", "toLang"], 1)?;
            let source_text = arg_str(args, &["sourceText", "source_text"], 2)?;
            let translated_text = arg_str(args, &["translatedText", "translated_text"], 3)?;
            offline_nlp::save_translation_memory(
                &runtime.db,
                &source_lang,
                &target_lang,
                &source_text,
                &translated_text,
            )?;
            return Ok(Value::Bool(true));
        }
        "offline:spellcheck" => {
            let text = arg_opt_str(args, &["text"], 0).unwrap_or_default();
            let lang = arg_opt_nonempty_str(args, &["lang", "language"], 1);
            let res = offline_nlp::check_spelling(&runtime.paths.data_dir, &text, lang.as_deref());
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "offline:add-custom-word" => {
            let word = arg_str(args, &["word"], 0)?;
            let (added, total_custom_words) =
                offline_nlp::add_custom_dictionary_word(&runtime.paths.data_dir, &word)?;
            return Ok(json!({
                "added": added,
                "totalCustomWords": total_custom_words,
            }));
        }
        "offline:list-dictionaries" => {
            let res = offline_nlp::list_dictionaries(&runtime.paths.data_dir);
            return serde_json::to_value(res).map_err(|e| e.to_string());
        }
        "backup:export-encrypted-data" => {
            let passphrase = arg_str_raw(args, &["passphrase", "password"], 0)?;
            let explicit_out = arg_opt_nonempty_str(args, &["outputPath", "output_path"], 1);
            let output_path = if let Some(p) = explicit_out {
                let pb = PathBuf::from(&p);
                let allowed = runtime
                    .storage_guardrails
                    .read()
                    .map(|g| g.is_path_within_authorized_bounds(&pb))
                    .unwrap_or(false);
                if !allowed {
                    return Err("Access denied: backup output path outside authorized bounds".to_string());
                }
                pb
            } else {
                let default_name = format!(
                    "guidegram_data_snapshot_{}.ggbackup",
                    chrono::Utc::now().format("%Y%m%d_%H%M%S")
                );
                let Some(chosen) = save_file_dialog_native(
                    "Export Encrypted Portable Backup",
                    &default_name,
                    "Guidegram Encrypted Backup (*.ggbackup)|*.ggbackup|All Files (*.*)|*.*",
                )
                .await?
                else {
                    return Ok(json!({ "canceled": true }));
                };
                PathBuf::from(chosen)
            };

            let db = Arc::clone(&runtime.db);
            let data_dir = runtime.paths.data_dir.clone();
            let summary = tokio::task::spawn_blocking(move || {
                backup::export_encrypted_data_snapshot(Some(&db), &data_dir, &output_path, &passphrase)
            })
            .await
            .map_err(|e| format!("Encrypted backup export task failed: {e}"))??;
            return serde_json::to_value(summary).map_err(|e| e.to_string());
        }
        "backup:inspect-encrypted-data" => {
            let archive_path = arg_str(args, &["archivePath", "archive_path", "filePath"], 0)?;
            let passphrase = arg_str_raw(args, &["passphrase", "password"], 1)?;
            let pb = PathBuf::from(&archive_path);
            let allowed = runtime
                .storage_guardrails
                .read()
                .map(|g| g.is_path_within_authorized_bounds(&pb))
                .unwrap_or(false);
            if !allowed {
                return Err("Access denied: archive path outside authorized bounds".to_string());
            }
            let manifest = tokio::task::spawn_blocking(move || {
                backup::inspect_encrypted_data_snapshot(&pb, &passphrase)
            })
            .await
            .map_err(|e| format!("Encrypted backup inspect task failed: {e}"))??;
            return serde_json::to_value(manifest).map_err(|e| e.to_string());
        }
        "backup:restore-encrypted-data" => {
            let archive_path = arg_str(args, &["archivePath", "archive_path", "filePath"], 0)?;
            let passphrase = arg_str_raw(args, &["passphrase", "password"], 1)?;
            let overwrite = arg_bool(args, &["overwrite"], 2).unwrap_or(true);
            let target_dir = match arg_opt_nonempty_str(args, &["targetDir", "target_dir"], 3) {
                Some(t) => {
                    let pb = PathBuf::from(&t);
                    let allowed = runtime
                        .storage_guardrails
                        .read()
                        .map(|g| g.is_path_within_authorized_bounds(&pb))
                        .unwrap_or(false);
                    if !allowed {
                        return Err("Access denied: restore target directory outside authorized bounds".to_string());
                    }
                    pb
                }
                None => runtime.paths.data_dir.clone(),
            };
            let pb = PathBuf::from(&archive_path);
            let allowed = runtime
                .storage_guardrails
                .read()
                .map(|g| g.is_path_within_authorized_bounds(&pb))
                .unwrap_or(false);
            if !allowed {
                return Err("Access denied: archive path outside authorized bounds".to_string());
            }
            let summary = tokio::task::spawn_blocking(move || {
                backup::restore_encrypted_data_snapshot(&pb, &target_dir, &passphrase, overwrite)
            })
            .await
            .map_err(|e| format!("Encrypted backup restore task failed: {e}"))??;
            return serde_json::to_value(summary).map_err(|e| e.to_string());
        }

        // --- M9: Pure-Rust TON Wallet Engine & WebRTC / Conference E2E Calls ---
        "wallet:local-get-summary" => {
            let raw_acc = arg_opt_nonempty_str(args, &["accountId", "account_id"], 0)
                .unwrap_or_else(|| "default".to_string());
            let safe_acc = sanitize_ton_wallet_account_key(&raw_acc)?;
            let kv_key = format!("ton_local_wallet:{safe_acc}");
            if let Some(raw_json) = kv_repo::kv_get(&runtime.db, &kv_key)? {
                let record: ton_wallet::SealedWalletRecord = serde_json::from_str(&raw_json)
                    .map_err(|e| format!("Failed decoding stored TON wallet record: {e}"))?;
                let summary = ton_wallet::summarize_sealed_record(&record);
                return serde_json::to_value(summary).map_err(|e| e.to_string());
            }
            return Ok(json!({
                "initialized": false,
                "version": "v4r2",
                "derivationMode": "ton",
                "workchain": 0,
                "subwalletId": ton_wallet::DEFAULT_SUBWALLET_ID,
                "publicKeyHex": "",
                "address": "",
                "nonBounceableAddress": "",
                "rawAddress": "",
                "custody": "aes256-gcm-sealed",
                "createdAt": 0,
                "updatedAt": 0,
            }));
        }
        "wallet:local-create" => {
            let raw_acc = arg_opt_nonempty_str(args, &["accountId", "account_id"], 0)
                .unwrap_or_else(|| "default".to_string());
            let safe_acc = sanitize_ton_wallet_account_key(&raw_acc)?;
            let word_count = arg_usize(args, &["wordCount", "word_count"], 1).unwrap_or(24);
            let version_str = arg_opt_nonempty_str(args, &["version"], 2);
            let derivation_str = arg_opt_nonempty_str(args, &["derivationMode", "derivation_mode"], 3);
            let passphrase = arg_opt_str(args, &["passphrase"], 4).unwrap_or_default();

            let version = ton_wallet::TonWalletVersion::parse(version_str.as_deref())?;
            let derivation_mode = ton_wallet::DerivationMode::parse(derivation_str.as_deref())?;
            let words = ton_wallet::generate_ton_mnemonic(word_count)?;
            let mnemonic_joined = words.join(" ");
            let vault_key = derive_ton_wallet_vault_key();
            let now_ms = chrono::Utc::now().timestamp_millis();
            let sealed = ton_wallet::seal_wallet_custody(
                &vault_key,
                &safe_acc,
                &mnemonic_joined,
                &passphrase,
                version,
                derivation_mode,
                now_ms,
            )?;
            let kv_key = format!("ton_local_wallet:{safe_acc}");
            let encoded = serde_json::to_string(&sealed).map_err(|e| e.to_string())?;
            kv_repo::kv_set(&runtime.db, &kv_key, &encoded)?;
            runtime.record_vault_write();
            let summary = ton_wallet::summarize_sealed_record(&sealed);
            return serde_json::to_value(summary).map_err(|e| e.to_string());
        }
        "wallet:local-import" => {
            let raw_acc = arg_opt_nonempty_str(args, &["accountId", "account_id"], 0)
                .unwrap_or_else(|| "default".to_string());
            let safe_acc = sanitize_ton_wallet_account_key(&raw_acc)?;
            let mnemonic_raw = arg_str_raw(args, &["mnemonic"], 1)?;
            let version_str = arg_opt_nonempty_str(args, &["version"], 2);
            let derivation_str = arg_opt_nonempty_str(args, &["derivationMode", "derivation_mode"], 3);
            let passphrase = arg_opt_str(args, &["passphrase"], 4).unwrap_or_default();

            let version = ton_wallet::TonWalletVersion::parse(version_str.as_deref())?;
            let derivation_mode = ton_wallet::DerivationMode::parse(derivation_str.as_deref())?;
            let vault_key = derive_ton_wallet_vault_key();
            let now_ms = chrono::Utc::now().timestamp_millis();
            let sealed = ton_wallet::seal_wallet_custody(
                &vault_key,
                &safe_acc,
                &mnemonic_raw,
                &passphrase,
                version,
                derivation_mode,
                now_ms,
            )?;
            let kv_key = format!("ton_local_wallet:{safe_acc}");
            let encoded = serde_json::to_string(&sealed).map_err(|e| e.to_string())?;
            kv_repo::kv_set(&runtime.db, &kv_key, &encoded)?;
            runtime.record_vault_write();
            let summary = ton_wallet::summarize_sealed_record(&sealed);
            return serde_json::to_value(summary).map_err(|e| e.to_string());
        }
        "wallet:local-export-mnemonic" => {
            let raw_acc = arg_opt_nonempty_str(args, &["accountId", "account_id"], 0)
                .unwrap_or_else(|| "default".to_string());
            let safe_acc = sanitize_ton_wallet_account_key(&raw_acc)?;
            let confirm_export = arg_bool(args, &["confirmExport", "confirm_export"], 1).unwrap_or(false);
            if !confirm_export {
                return Err("Explicit confirmExport=true is required to export wallet mnemonic".to_string());
            }
            let kv_key = format!("ton_local_wallet:{safe_acc}");
            let raw_json = kv_repo::kv_get(&runtime.db, &kv_key)?
                .ok_or_else(|| "No local TON wallet initialized for this account".to_string())?;
            let record: ton_wallet::SealedWalletRecord = serde_json::from_str(&raw_json)
                .map_err(|e| format!("Failed decoding stored TON wallet record: {e}"))?;
            let vault_key = derive_ton_wallet_vault_key();
            let mnemonic = ton_wallet::export_mnemonic_from_sealed_custody(
                &vault_key,
                &safe_acc,
                &record,
            )?;
            runtime.record_vault_read();
            return Ok(json!({
                "accountId": safe_acc,
                "address": record.address,
                "version": record.version,
                "mnemonic": mnemonic.as_str(),
            }));
        }
        "wallet:local-delete" => {
            let raw_acc = arg_opt_nonempty_str(args, &["accountId", "account_id"], 0)
                .unwrap_or_else(|| "default".to_string());
            let safe_acc = sanitize_ton_wallet_account_key(&raw_acc)?;
            let kv_key = format!("ton_local_wallet:{safe_acc}");
            let deleted = kv_repo::kv_delete(&runtime.db, &kv_key)?;
            if deleted {
                runtime.record_vault_purge();
            }
            return Ok(json!({ "deleted": deleted }));
        }
        "wallet:local-sign-transfer" => {
            let raw_acc = arg_opt_nonempty_str(args, &["accountId", "account_id"], 0)
                .unwrap_or_else(|| "default".to_string());
            let safe_acc = sanitize_ton_wallet_account_key(&raw_acc)?;
            let to_address = arg_str(args, &["toAddress", "to_address"], 1)?;
            let amount_nano = parse_u64_flex(
                arg_val(args, &["amountNano", "amount_nano", "amount"], 2)
                    .ok_or_else(|| "Missing amountNano".to_string())?,
            )?;
            let seqno = arg_u64(args, &["seqno"], 3).unwrap_or(0) as u32;
            let valid_until = arg_u64(args, &["validUntil", "valid_until"], 4).map(|v| v as u32);
            let comment = arg_opt_str(args, &["comment"], 5);
            let bounce = arg_bool(args, &["bounce"], 6);
            let send_mode = arg_u64(args, &["sendMode", "send_mode"], 7).map(|v| v as u8);

            let kv_key = format!("ton_local_wallet:{safe_acc}");
            let raw_json = kv_repo::kv_get(&runtime.db, &kv_key)?
                .ok_or_else(|| "No local TON wallet initialized for this account".to_string())?;
            let record: ton_wallet::SealedWalletRecord = serde_json::from_str(&raw_json)
                .map_err(|e| format!("Failed decoding stored TON wallet record: {e}"))?;
            let vault_key = derive_ton_wallet_vault_key();
            let now_secs = chrono::Utc::now().timestamp().max(0) as u32;
            let signed = ton_wallet::sign_transfer_with_sealed_custody(
                &vault_key,
                &safe_acc,
                &record,
                &ton_wallet::TransferSignRequest {
                    to_address,
                    amount_nano,
                    seqno,
                    valid_until,
                    comment,
                    bounce,
                    send_mode,
                },
                now_secs,
            )?;
            return serde_json::to_value(signed).map_err(|e| e.to_string());
        }
        "wallet:local-verify-address" => {
            let address = arg_str(args, &["address"], 0)?;
            let meta = ton_wallet::inspect_ton_address(&address)?;
            return serde_json::to_value(meta).map_err(|e| e.to_string());
        }
        "calls:webrtc-ice-config" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            return calls::get_webrtc_ice_config(pool, &account_id).await;
        }
        "calls:webrtc-join-group" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let payload: calls::WebRtcJoinPayload =
                arg_typed(args, &["payload", "webrtc"], 3).unwrap_or_else(|| calls::WebRtcJoinPayload {
                    sdp_offer: arg_opt_nonempty_str(args, &["sdpOffer", "sdp_offer"], 3),
                    ice_ufrag: arg_opt_nonempty_str(args, &["iceUfrag", "ice_ufrag"], 4),
                    ice_pwd: arg_opt_nonempty_str(args, &["icePwd", "ice_pwd"], 5),
                    ssrc: arg_u64(args, &["ssrc"], 6).map(|n| n as u32),
                    audio_only: arg_bool(args, &["audioOnly", "audio_only"], 7),
                    muted: arg_bool(args, &["muted"], 8),
                    video_stopped: arg_bool(args, &["videoStopped", "video_stopped"], 9),
                    invite_hash: arg_opt_nonempty_str(args, &["inviteHash", "invite_hash"], 10),
                    public_key_hex: arg_opt_nonempty_str(args, &["publicKeyHex", "public_key_hex"], 11),
                    block_hex: arg_opt_nonempty_str(args, &["blockHex", "block_hex"], 12),
                });
            return calls::join_group_call_with_webrtc(
                pool,
                &account_id,
                &call_id,
                &access_hash,
                payload,
            )
            .await;
        }
        "calls:webrtc-send-signal" => {
            let account_id = arg_str(args, &["accountId", "account_id"], 0)?;
            let call_id = arg_str(args, &["callId", "call_id"], 1)?;
            let access_hash = arg_str(args, &["accessHash", "access_hash"], 2)?;
            let mode = arg_opt_nonempty_str(args, &["mode"], 3)
                .unwrap_or_else(|| "p2p".to_string());
            let signal_payload = arg_val(args, &["signalPayload", "signal_payload", "signal"], 4)
                .cloned()
                .unwrap_or_else(|| json!({}));
            return calls::send_webrtc_signaling(
                pool,
                &account_id,
                &call_id,
                &access_hash,
                &mode,
                &signal_payload,
            )
            .await;
        }
        "calls:e2e-fingerprint" => {
            let call_id = arg_str(args, &["callId", "call_id"], 0)?;
            let participant_keys = arg_str_vec(args, &["participantKeys", "participant_keys"], 1);
            let epoch = arg_u64(args, &["epoch"], 2).unwrap_or(1) as u32;
            let block_commitment_hex =
                arg_opt_nonempty_str(args, &["blockCommitmentHex", "block_commitment_hex"], 3);
            let details = SecretChatCrypto::compute_conference_fingerprint(
                &call_id,
                &participant_keys,
                epoch,
                block_commitment_hex.as_deref(),
            )?;
            return serde_json::to_value(details).map_err(|e| e.to_string());
        }

        _ => {}
    }

    // 4. Generic Raw / Alias / Bare TL RPC fallback for all remaining Layer 239 methods
    if let Some(tl_method) = lookup_tl_alias(channel) {
        let account_id = runtime.resolve_default_account_id(account_hint_from_args(args))?;
        let params = extract_raw_rpc_params(args);
        return raw_rpc::invoke_mtproto_rpc(pool, &account_id, tl_method, params).await;
    }

    if let Some(meta) = raw_rpc::lookup_function_meta(channel) {
        let account_id = runtime.resolve_default_account_id(account_hint_from_args(args))?;
        let params = extract_raw_rpc_params(args);
        return raw_rpc::invoke_mtproto_rpc(pool, &account_id, meta.tl_name, params).await;
    }

    if let Some(tl_method) = lookup_bare_tl_method(channel) {
        let account_id = runtime.resolve_default_account_id(account_hint_from_args(args))?;
        let params = extract_raw_rpc_params(args);
        return raw_rpc::invoke_mtproto_rpc(pool, &account_id, tl_method, params).await;
    }

    Err(format!("Unknown IPC channel: {channel}"))
}

fn account_hint_from_args(args: &Value) -> Option<String> {
    arg_opt_nonempty_str(args, &["accountId", "account_id"], 0)
}

fn parse_reaction_inputs(val: Option<&Value>) -> Vec<ReactionInput> {
    let Some(v) = val else {
        return Vec::new();
    };
    let mut out = Vec::new();
    let push_one = |item: &Value, out: &mut Vec<ReactionInput>| {
        if let Some(s) = item.as_str() {
            if !s.trim().is_empty() {
                out.push(ReactionInput {
                    emoji: Some(s.to_string()),
                    custom_emoji_id: None,
                });
            }
        } else if let Some(obj) = item.as_object() {
            let emoji = obj
                .get("emoji")
                .and_then(|x| x.as_str())
                .map(str::to_string);
            let custom = obj
                .get("customEmojiId")
                .or_else(|| obj.get("documentId"))
                .and_then(|x| x.as_str())
                .map(str::to_string);
            if emoji.is_some() || custom.is_some() {
                out.push(ReactionInput {
                    emoji,
                    custom_emoji_id: custom,
                });
            }
        }
    };

    if let Some(arr) = v.as_array() {
        for item in arr {
            push_one(item, &mut out);
        }
    } else if !v.is_null() {
        push_one(v, &mut out);
    }
    out
}

fn extract_byte_buffer(val: Option<&Value>) -> Result<Vec<u8>, String> {
    let Some(v) = val else {
        return Err("Missing binary buffer".to_string());
    };
    match v {
        Value::Array(arr) => Ok(arr
            .iter()
            .filter_map(|n| n.as_u64().and_then(|x| u8::try_from(x).ok()))
            .collect()),
        Value::Object(map) => {
            if let Some(Value::Array(data)) = map.get("data") {
                return Ok(data
                    .iter()
                    .filter_map(|n| n.as_u64().and_then(|x| u8::try_from(x).ok()))
                    .collect());
            }
            let mut pairs: Vec<(usize, u8)> = map
                .iter()
                .filter_map(|(k, val)| {
                    let idx = k.parse::<usize>().ok()?;
                    let byte = val.as_u64().and_then(|x| u8::try_from(x).ok())?;
                    Some((idx, byte))
                })
                .collect();
            pairs.sort_by_key(|(idx, _)| *idx);
            Ok(pairs.into_iter().map(|(_, b)| b).collect())
        }
        Value::String(s) => BASE64
            .decode(s.trim())
            .map_err(|e| format!("Invalid base64 buffer: {e}")),
        _ => Err("Unsupported binary buffer type".to_string()),
    }
}

fn normalize_external_url(raw: &str) -> Result<String, String> {
    let mut target = raw.trim().to_string();
    if target.is_empty() {
        return Err("Empty external URL".to_string());
    }
    if target.starts_with("//") {
        target = format!("https:{target}");
    } else if !target.contains("://")
        && !target.starts_with("mailto:")
        && !target.starts_with("tel:")
    {
        target = format!("https://{target}");
    }
    let parsed = url::Url::parse(&target).map_err(|e| format!("Invalid external URL: {e}"))?;
    match parsed.scheme() {
        "http" | "https" | "tg" | "mailto" | "tel" => Ok(target),
        other => Err(format!("Blocked unsafe external URL scheme: {other}")),
    }
}

fn reveal_in_file_manager(path: &Path) -> bool {
    #[cfg(target_os = "windows")]
    {
        return std::process::Command::new("explorer.exe")
            .arg(format!("/select,{}", path.display()))
            .spawn()
            .is_ok();
    }
    #[cfg(target_os = "macos")]
    {
        return std::process::Command::new("open")
            .args(["-R", &path.to_string_lossy()])
            .spawn()
            .is_ok();
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        if let Some(parent) = path.parent() {
            return std::process::Command::new("xdg-open")
                .arg(parent)
                .spawn()
                .is_ok();
        }
        false
    }
}

fn resolve_mcp_bridge_path(app: &AppHandle) -> String {
    if let Ok(res) = app.path().resource_dir() {
        let cand = res.join("scripts").join("mcp-bridge.mjs");
        if cand.exists() {
            return cand.to_string_lossy().replace('\\', "/");
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        for base in [cwd.as_path(), cwd.parent().unwrap_or(cwd.as_path())] {
            let cand = base.join("scripts").join("mcp-bridge.mjs");
            if cand.exists() {
                return cand.to_string_lossy().replace('\\', "/");
            }
        }
    }
    "scripts/mcp-bridge.mjs".to_string()
}

fn sanitize_dropped_file_impl(runtime: &AppRuntime, args: &Value) -> Value {
    let raw_name = arg_opt_str(args, &["name"], 0).unwrap_or_default();
    let mut tel = runtime
        .drag_drop_telemetry
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    tel.total_drops_inspected += 1;

    let trimmed = raw_name.trim();
    if trimmed.is_empty() {
        tel.dangerous_files_blocked += 1;
        return json!({ "safe": false, "sanitizedName": "", "reason": "Empty or invalid file payload" });
    }
    if trimmed.contains("..")
        || trimmed.contains('/')
        || trimmed.contains('\\')
        || trimmed.contains('\0')
        || trimmed.to_ascii_lowercase().contains("%00")
    {
        tel.dangerous_files_blocked += 1;
        tel.path_traversals_blocked += 1;
        return json!({
            "safe": false,
            "sanitizedName": "",
            "reason": "Path traversal or null byte injection detected"
        });
    }

    let parts: Vec<&str> = trimmed.split('.').filter(|s| !s.is_empty()).collect();
    if parts.is_empty() {
        return json!({ "safe": true, "sanitizedName": trimmed, "extension": "" });
    }
    let ext = parts.last().unwrap().to_ascii_lowercase();
    let is_double_extension = parts.len() >= 3
        && matches!(
            parts[parts.len() - 2].to_ascii_lowercase().as_str(),
            "pdf" | "doc" | "docx" | "jpg" | "jpeg" | "png" | "txt"
        );

    if DANGEROUS_EXTENSIONS.contains(&ext.as_str()) {
        tel.dangerous_files_blocked += 1;
        tel.executable_extensions_blocked += 1;
        return json!({
            "safe": false,
            "sanitizedName": trimmed,
            "extension": ext,
            "isDoubleExtension": is_double_extension,
            "reason": format!("Executable or dangerous file extension blocked: .{ext}")
        });
    }

    let sanitized: String = trimmed
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | ' ' | '(' | ')') {
                c
            } else {
                '_'
            }
        })
        .collect();

    json!({
        "safe": true,
        "sanitizedName": sanitized,
        "extension": ext,
        "isDoubleExtension": is_double_extension,
    })
}

fn sanitize_dropped_text_impl(runtime: &AppRuntime, args: &Value) -> Value {
    let raw_text = arg_opt_str(args, &["text"], 0).unwrap_or_default();
    let mut tel = runtime
        .drag_drop_telemetry
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    tel.total_drops_inspected += 1;

    let sanitized_text: String = raw_text
        .chars()
        .filter(|&c| {
            let b = c as u32;
            !(b <= 0x08 || b == 0x0B || b == 0x0C || (0x0E..=0x1F).contains(&b) || b == 0x7F)
        })
        .collect();

    let raw_lower = raw_text.trim().to_ascii_lowercase();
    let clean_lower = sanitized_text.trim().to_ascii_lowercase();
    let is_dangerous = DANGEROUS_SCHEMES
        .iter()
        .any(|s| raw_lower.starts_with(s) || clean_lower.starts_with(s));
    if is_dangerous {
        tel.dangerous_uris_blocked += 1;
        return json!({
            "safe": false,
            "sanitizedText": "",
            "isUrl": true,
            "isDangerousUri": true,
            "warning": "Dangerous URI scheme blocked",
        });
    }
    let is_url = clean_lower.starts_with("http://")
        || clean_lower.starts_with("https://")
        || clean_lower.starts_with("tg://");
    json!({
        "safe": true,
        "sanitizedText": sanitized_text,
        "isUrl": is_url,
        "isDangerousUri": false,
    })
}

fn sanitize_ton_wallet_account_key(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok("default".to_string());
    }
    if trimmed == "default" {
        return Ok("default".to_string());
    }
    locator::sanitize_account_id(trimmed)
}

fn derive_ton_wallet_vault_key() -> [u8; 32] {
    let hostname = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_default();
    let username = std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_default();
    let platform = if cfg!(target_os = "windows") {
        "win32"
    } else if cfg!(target_os = "macos") {
        "darwin"
    } else {
        "linux"
    };
    *ton_wallet::derive_device_vault_key(
        &hostname,
        platform,
        &username,
        "guidegram-ton-wallet-vault-v1",
    )
}

fn parse_u64_flex(val: &Value) -> Result<u64, String> {
    match val {
        Value::Number(n) => n
            .as_u64()
            .ok_or_else(|| "Expected non-negative integer for amountNano".to_string()),
        Value::String(s) => s
            .trim()
            .parse::<u64>()
            .map_err(|_| format!("Invalid unsigned integer '{s}'")),
        _ => Err("Expected integer or numeric string for amountNano".to_string()),
    }
}

fn default_phone_call_protocol() -> tl::enums::PhoneCallProtocol {
    tl::enums::PhoneCallProtocol::Protocol(tl::types::PhoneCallProtocol {
        udp_p2p: true,
        udp_reflector: true,
        min_layer: 65,
        max_layer: 92,
        library_versions: vec!["3.0.0".to_string()],
    })
}

fn decode_hex_bytes(hex_str: &str, field: &str) -> Result<Vec<u8>, String> {
    let trimmed = hex_str
        .trim()
        .strip_prefix("hex:")
        .or_else(|| hex_str.trim().strip_prefix("0x"))
        .or_else(|| hex_str.trim().strip_prefix("0X"))
        .unwrap_or_else(|| hex_str.trim());
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }
    hex::decode(trimmed).map_err(|e| format!("Invalid hex bytes for {field}: {e}"))
}

fn decode_flex_bytes(val: &Value, field: &str) -> Result<Vec<u8>, String> {
    match val {
        Value::String(s) => {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                return Ok(Vec::new());
            }
            if let Some(h) = trimmed
                .strip_prefix("hex:")
                .or_else(|| trimmed.strip_prefix("0x"))
                .or_else(|| trimmed.strip_prefix("0X"))
            {
                return hex::decode(h).map_err(|e| format!("Invalid hex for {field}: {e}"));
            }
            if let Some(b) = trimmed
                .strip_prefix("b64:")
                .or_else(|| trimmed.strip_prefix("base64:"))
            {
                return BASE64
                    .decode(b)
                    .map_err(|e| format!("Invalid base64 for {field}: {e}"));
            }
            if trimmed.len() % 2 == 0 && trimmed.chars().all(|c| c.is_ascii_hexdigit()) {
                return hex::decode(trimmed).map_err(|e| format!("Invalid hex for {field}: {e}"));
            }
            BASE64
                .decode(trimmed)
                .or_else(|_| raw_rpc_norm::decode_bytes_value(val))
                .map_err(|e| format!("Invalid byte payload for {field}: {e}"))
        }
        Value::Array(arr) => arr
            .iter()
            .map(|item| {
                item.as_u64()
                    .and_then(|n| u8::try_from(n).ok())
                    .ok_or_else(|| format!("Invalid byte array element in {field}"))
            })
            .collect(),
        Value::Object(obj) => {
            if let Some(inner) = obj.get("data") {
                return decode_flex_bytes(inner, field);
            }
            raw_rpc_norm::decode_bytes_value(val)
        }
        _ => Err(format!("Expected bytes value for {field}")),
    }
}

fn normalize_tl_response<T: serde::Serialize>(val: &T) -> Result<Value, String> {
    let raw = serde_json::to_value(val).map_err(|e| e.to_string())?;
    Ok(raw_rpc_norm::normalize_rpc_response(raw))
}

fn parse_input_encrypted_file(val: Option<&Value>) -> Result<tl::enums::InputEncryptedFile, String> {
    let Some(v) = val.filter(|v| !v.is_null()) else {
        return Ok(tl::enums::InputEncryptedFile::Empty);
    };
    let Some(obj) = v.as_object() else {
        return Ok(tl::enums::InputEncryptedFile::Empty);
    };
    let tag = obj
        .get("_")
        .or_else(|| obj.get("type"))
        .and_then(|t| t.as_str())
        .unwrap_or("");
    if tag.eq_ignore_ascii_case("inputEncryptedFileEmpty") || tag.eq_ignore_ascii_case("empty") {
        return Ok(tl::enums::InputEncryptedFile::Empty);
    }

    let parse_i64_field = |keys: &[&str]| -> Option<i64> {
        keys.iter().find_map(|k| {
            obj.get(*k).and_then(|val| {
                val.as_i64()
                    .or_else(|| val.as_str().and_then(|s| s.trim().parse::<i64>().ok()))
            })
        })
    };
    let parse_i32_field = |keys: &[&str]| -> Option<i32> {
        keys.iter().find_map(|k| {
            obj.get(*k).and_then(|val| {
                val.as_i64()
                    .and_then(|n| i32::try_from(n).ok())
                    .or_else(|| val.as_str().and_then(|s| s.trim().parse::<i32>().ok()))
            })
        })
    };

    let id = parse_i64_field(&["id", "fileId", "file_id"])
        .ok_or_else(|| "Missing id in encrypted file descriptor".to_string())?;

    if tag.eq_ignore_ascii_case("inputEncryptedFileBigUploaded")
        || (tag.is_empty()
            && obj.contains_key("parts")
            && obj.get("md5Checksum").or_else(|| obj.get("md5_checksum")).is_none())
    {
        let parts = parse_i32_field(&["parts"]).unwrap_or(1);
        let key_fingerprint =
            parse_i32_field(&["keyFingerprint", "key_fingerprint"]).unwrap_or(0);
        return Ok(tl::enums::InputEncryptedFile::BigUploaded(
            tl::types::InputEncryptedFileBigUploaded {
                id,
                parts,
                key_fingerprint,
            },
        ));
    }

    if tag.eq_ignore_ascii_case("inputEncryptedFileUploaded")
        || obj.contains_key("parts")
        || obj.contains_key("md5Checksum")
        || obj.contains_key("md5_checksum")
    {
        let parts = parse_i32_field(&["parts"]).unwrap_or(1);
        let md5_checksum = obj
            .get("md5Checksum")
            .or_else(|| obj.get("md5_checksum"))
            .and_then(|s| s.as_str())
            .unwrap_or("")
            .to_string();
        let key_fingerprint =
            parse_i32_field(&["keyFingerprint", "key_fingerprint"]).unwrap_or(0);
        return Ok(tl::enums::InputEncryptedFile::Uploaded(
            tl::types::InputEncryptedFileUploaded {
                id,
                parts,
                md5_checksum,
                key_fingerprint,
            },
        ));
    }

    let access_hash = parse_i64_field(&["accessHash", "access_hash"])
        .ok_or_else(|| "Missing accessHash in InputEncryptedFile".to_string())?;
    Ok(tl::enums::InputEncryptedFile::File(
        tl::types::InputEncryptedFile { id, access_hash },
    ))
}

fn parse_send_media_options(opt_val: Option<&Value>, file_path: &str) -> SendMediaOptions {
    let mut map = opt_val
        .and_then(|v| v.as_object())
        .cloned()
        .unwrap_or_default();
    if !file_path.is_empty() || (!map.contains_key("filePath") && !map.contains_key("file_path")) {
        map.insert(
            "filePath".to_string(),
            Value::String(file_path.to_string()),
        );
    }
    for key in ["scheduleDate", "schedule_date"] {
        if let Some(val) = map.get(key).cloned() {
            let coerced = match val {
                Value::Number(ref n) => n
                    .as_i64()
                    .or_else(|| n.as_u64().map(|u| u as i64))
                    .or_else(|| n.as_f64().map(|f| f.round() as i64)),
                Value::String(ref s) => s
                    .trim()
                    .parse::<i64>()
                    .ok()
                    .or_else(|| s.trim().parse::<f64>().ok().map(|f| f.round() as i64)),
                _ => None,
            };
            if let Some(ts) = coerced {
                map.insert(key.to_string(), Value::Number(ts.into()));
            }
        }
    }
    serde_json::from_value::<SendMediaOptions>(Value::Object(map)).unwrap_or_else(|_| {
        SendMediaOptions {
            file_path: file_path.to_string(),
            ..Default::default()
        }
    })
}

fn sha256_chunks(chunks: &[&[u8]]) -> [u8; 32] {
    let total_len: usize = chunks.iter().map(|c| c.len()).sum();
    let mut buf = Vec::with_capacity(total_len);
    for chunk in chunks {
        buf.extend_from_slice(chunk);
    }
    sha256_impl(&buf)
}

fn hmac_sha512(key: &[u8], data: &[u8]) -> [u8; 64] {
    const BLOCK_SIZE: usize = 128;
    let mut key_block = [0u8; BLOCK_SIZE];
    if key.len() > BLOCK_SIZE {
        let mut hasher = Sha512::new();
        hasher.update(key);
        let digest = hasher.finalize();
        key_block[..64].copy_from_slice(&digest);
    } else {
        key_block[..key.len()].copy_from_slice(key);
    }

    let mut ipad = [0x36u8; BLOCK_SIZE];
    let mut opad = [0x5cu8; BLOCK_SIZE];
    for i in 0..BLOCK_SIZE {
        ipad[i] ^= key_block[i];
        opad[i] ^= key_block[i];
    }

    let mut inner = Sha512::new();
    inner.update(ipad);
    inner.update(data);
    let inner_digest = inner.finalize();

    let mut outer = Sha512::new();
    outer.update(opad);
    outer.update(inner_digest);
    let outer_digest = outer.finalize();

    let mut out = [0u8; 64];
    out.copy_from_slice(&outer_digest);
    out
}

fn pbkdf2_hmac_sha512(password: &[u8], salt: &[u8], iterations: u32) -> [u8; 64] {
    let mut salt_block = Vec::with_capacity(salt.len() + 4);
    salt_block.extend_from_slice(salt);
    salt_block.extend_from_slice(&1u32.to_be_bytes());

    let mut u = hmac_sha512(password, &salt_block);
    let mut result = u;
    for _ in 1..iterations {
        u = hmac_sha512(password, &u);
        for (acc, byte) in result.iter_mut().zip(u.iter()) {
            *acc ^= *byte;
        }
    }
    result
}

fn pad_to_256(data: &[u8]) -> Result<[u8; 256], String> {
    if data.len() > 256 {
        return Err(format!("SRP integer exceeds 256 bytes ({} bytes)", data.len()));
    }
    let mut out = [0u8; 256];
    out[256 - data.len()..].copy_from_slice(data);
    Ok(out)
}

fn compute_srp_m1_and_ga(
    salt1: &[u8],
    salt2: &[u8],
    p: &[u8],
    g: i32,
    g_b: &[u8],
    a: &[u8],
    password: &[u8],
) -> Result<([u8; 32], [u8; 256]), String> {
    let big_p = BigUint::from_bytes_be(p);
    if big_p == BigUint::from(0u8) {
        return Err("Invalid SRP prime p=0".to_string());
    }
    let g_b_pad = pad_to_256(g_b)?;
    let a_pad = pad_to_256(a)?;
    let g_byte = u8::try_from(g).map_err(|_| format!("Invalid SRP generator g={g}"))?;
    let g_for_hash = pad_to_256(&[g_byte])?;

    let big_g = BigUint::from(g_byte);
    let big_g_b = BigUint::from_bytes_be(&g_b_pad);
    let big_a = BigUint::from_bytes_be(&a_pad);

    let k = sha256_chunks(&[p, &g_for_hash]);
    let big_k = BigUint::from_bytes_be(&k);

    let g_a_big = big_g.modpow(&big_a, &big_p);
    let g_a = pad_to_256(&g_a_big.to_bytes_be())?;

    let u = BigUint::from_bytes_be(&sha256_chunks(&[&g_a, &g_b_pad]));

    // SH(data, salt) := H(salt | data | salt)
    let sh1 = sha256_chunks(&[salt1, password, salt1]);
    let ph1 = sha256_chunks(&[salt2, &sh1, salt2]);
    let dk = pbkdf2_hmac_sha512(&ph1, salt1, 100_000);
    let x_bytes = sha256_chunks(&[salt2, &dk, salt2]);
    let x = BigUint::from_bytes_be(&x_bytes);

    let big_v = big_g.modpow(&x, &big_p);
    let k_v = (big_k * big_v) % &big_p;
    let g_b_mod = &big_g_b % &big_p;
    let big_t = if g_b_mod >= k_v {
        g_b_mod - k_v
    } else {
        (&big_p + g_b_mod) - k_v
    };

    let exponent = big_a + (u * x);
    let s_a = big_t.modpow(&exponent, &big_p);
    let s_a_pad = pad_to_256(&s_a.to_bytes_be())?;
    let k_a = sha256_impl(&s_a_pad);

    let h_p = sha256_impl(p);
    let h_g = sha256_impl(&g_for_hash);
    let mut p_xor_g = [0u8; 32];
    for i in 0..32 {
        p_xor_g[i] = h_p[i] ^ h_g[i];
    }

    let h_salt1 = sha256_impl(salt1);
    let h_salt2 = sha256_impl(salt2);
    let m1 = sha256_chunks(&[&p_xor_g, &h_salt1, &h_salt2, &g_a, &g_b_pad, &k_a]);
    Ok((m1, g_a))
}

async fn compute_srp_password(
    client: &Client,
    password: &str,
) -> Result<tl::enums::InputCheckPasswordSrp, String> {
    if password.is_empty() {
        return Ok(tl::enums::InputCheckPasswordSrp::InputCheckPasswordEmpty);
    }

    let tl::enums::account::Password::Password(pwd) = client
        .invoke(&tl::functions::account::GetPassword {})
        .await
        .map_err(|e| format!("account.getPassword failed: {e}"))?;

    let Some(tl::enums::PasswordKdfAlgo::Sha256Sha256Pbkdf2Hmacsha512iter100000Sha256ModPow(alg)) =
        pwd.current_algo
    else {
        return Err("Unsupported or unset 2FA password KDF algorithm".to_string());
    };

    let srp_b = pwd
        .srp_b
        .ok_or_else(|| "Account has no active 2FA SRP challenge".to_string())?;
    let srp_id = pwd
        .srp_id
        .ok_or_else(|| "Account has no active 2FA srp_id".to_string())?;

    let mut random_a = [0u8; 256];
    for (i, byte) in random_a.iter_mut().enumerate() {
        let seed_byte = pwd.secure_random.get(i % pwd.secure_random.len().max(1)).copied().unwrap_or(0);
        *byte = rand::random::<u8>() ^ seed_byte;
    }

    let (m1, g_a) = compute_srp_m1_and_ga(
        &alg.salt1,
        &alg.salt2,
        &alg.p,
        alg.g,
        &srp_b,
        &random_a,
        password.as_bytes(),
    )?;

    Ok(tl::enums::InputCheckPasswordSrp::Srp(
        tl::types::InputCheckPasswordSrp {
            srp_id,
            a: g_a.to_vec(),
            m1: m1.to_vec(),
        },
    ))
}

struct RouterMd5 {
    state: [u32; 4],
    count: u64,
    buffer: [u8; 64],
}

impl RouterMd5 {
    fn new() -> Self {
        Self {
            state: [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476],
            count: 0,
            buffer: [0u8; 64],
        }
    }

    fn update(&mut self, input: &[u8]) {
        let mut idx = (self.count % 64) as usize;
        self.count += input.len() as u64;
        let mut pos = 0usize;
        if idx > 0 {
            let take = (64 - idx).min(input.len());
            self.buffer[idx..idx + take].copy_from_slice(&input[..take]);
            pos += take;
            idx += take;
            if idx == 64 {
                let block = self.buffer;
                Self::transform(&mut self.state, &block);
            }
        }
        while pos + 64 <= input.len() {
            let block: [u8; 64] = input[pos..pos + 64].try_into().unwrap();
            Self::transform(&mut self.state, &block);
            pos += 64;
        }
        if pos < input.len() {
            let rem = input.len() - pos;
            self.buffer[..rem].copy_from_slice(&input[pos..]);
        }
    }

    fn finalize_hex(mut self) -> String {
        let bit_len = self.count.wrapping_mul(8);
        let idx = (self.count % 64) as usize;
        let pad_len = if idx < 56 { 56 - idx } else { 120 - idx };
        let mut padding = vec![0u8; pad_len];
        padding[0] = 0x80;
        self.update(&padding);
        self.update(&bit_len.to_le_bytes());

        let mut out = [0u8; 16];
        for (i, &w) in self.state.iter().enumerate() {
            out[i * 4..i * 4 + 4].copy_from_slice(&w.to_le_bytes());
        }
        hex::encode(out)
    }

    fn transform(state: &mut [u32; 4], block: &[u8; 64]) {
        const S: [u32; 64] = [
            7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14,
            20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11,
            16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
        ];
        const K: [u32; 64] = [
            0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613,
            0xfd469501, 0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193,
            0xa679438e, 0x49b40821, 0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d,
            0x02441453, 0xd8a1e681, 0xe7d3fbc8, 0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed,
            0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a, 0xfffa3942, 0x8771f681, 0x6d9d6122,
            0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70, 0x289b7ec6, 0xeaa127fa,
            0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665, 0xf4292244,
            0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
            0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb,
            0xeb86d391,
        ];

        let mut m = [0u32; 16];
        for i in 0..16 {
            m[i] = u32::from_le_bytes(block[i * 4..i * 4 + 4].try_into().unwrap());
        }
        let [mut a, mut b, mut c, mut d] = *state;
        for i in 0..64 {
            let (f, g) = match i {
                0..=15 => ((b & c) | (!b & d), i),
                16..=31 => ((d & b) | (!d & c), (5 * i + 1) % 16),
                32..=47 => (b ^ c ^ d, (3 * i + 5) % 16),
                _ => (c ^ (b | !d), (7 * i) % 16),
            };
            let temp = d;
            d = c;
            c = b;
            let sum = a.wrapping_add(f).wrapping_add(K[i]).wrapping_add(m[g]);
            b = b.wrapping_add(sum.rotate_left(S[i]));
            a = temp;
        }
        state[0] = state[0].wrapping_add(a);
        state[1] = state[1].wrapping_add(b);
        state[2] = state[2].wrapping_add(c);
        state[3] = state[3].wrapping_add(d);
    }
}

async fn upload_file_to_input_media(
    client: &Client,
    file_path: &Path,
    options: Option<&Map<String, Value>>,
) -> Result<(tl::enums::InputMedia, bool), String> {
    let meta = tokio::fs::metadata(file_path)
        .await
        .map_err(|e| format!("Failed reading media metadata: {e}"))?;
    let file_size = meta.len();
    if file_size == 0 {
        return Err("Cannot upload empty file".to_string());
    }

    let file_name = options
        .and_then(|o| o.get("fileName").or_else(|| o.get("file_name")))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| {
            file_path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("upload.bin")
                .to_string()
        });

    let chunk_size: usize = 512 * 1024;
    let is_big = file_size > 10 * 1024 * 1024;
    let total_parts = ((file_size + chunk_size as u64 - 1) / chunk_size as u64) as i32;
    let file_id = rand::random::<i64>().abs().max(1);

    let mut file = tokio::fs::File::open(file_path)
        .await
        .map_err(|e| format!("Failed opening upload file: {e}"))?;
    let mut md5_hasher = RouterMd5::new();
    let mut part_idx: i32 = 0;
    let mut bytes_sent: u64 = 0;

    loop {
        let mut buf = vec![0u8; chunk_size];
        let mut read_total = 0usize;
        while read_total < chunk_size {
            let n = file
                .read(&mut buf[read_total..])
                .await
                .map_err(|e| format!("Failed reading upload chunk: {e}"))?;
            if n == 0 {
                break;
            }
            read_total += n;
        }
        if read_total == 0 && part_idx > 0 {
            break;
        }
        buf.truncate(read_total);
        if !is_big {
            md5_hasher.update(&buf);
        }

        if is_big {
            client
                .invoke(&tl::functions::upload::SaveBigFilePart {
                    file_id,
                    file_part: part_idx,
                    file_total_parts: total_parts,
                    bytes: buf,
                })
                .await
                .map_err(|e| format!("upload.saveBigFilePart failed: {e}"))?;
        } else {
            client
                .invoke(&tl::functions::upload::SaveFilePart {
                    file_id,
                    file_part: part_idx,
                    bytes: buf,
                })
                .await
                .map_err(|e| format!("upload.saveFilePart failed: {e}"))?;
        }

        bytes_sent += read_total as u64;
        part_idx += 1;
        if bytes_sent >= file_size {
            break;
        }
    }

    let input_file = if is_big {
        tl::enums::InputFile::Big(tl::types::InputFileBig {
            id: file_id,
            parts: part_idx,
            name: file_name.clone(),
        })
    } else {
        tl::enums::InputFile::File(tl::types::InputFile {
            id: file_id,
            parts: part_idx,
            name: file_name.clone(),
            md5_checksum: md5_hasher.finalize_hex(),
        })
    };

    let explicit_kind = options
        .and_then(|o| o.get("mediaType").or_else(|| o.get("media_type")))
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty() && s != "auto");
    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();
    let media_kind = explicit_kind.unwrap_or_else(|| match ext.as_str() {
        "jpg" | "jpeg" | "png" | "webp" | "bmp" | "heic" => "photo".to_string(),
        "mp4" | "mov" | "mkv" | "webm" | "avi" | "m4v" => "video".to_string(),
        "gif" => "gif".to_string(),
        _ => "document".to_string(),
    });
    let spoiler = options
        .and_then(|o| o.get("isSpoiler").or_else(|| o.get("spoiler")))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    if media_kind == "photo" || media_kind == "image" {
        return Ok((
            tl::enums::InputMedia::UploadedPhoto(tl::types::InputMediaUploadedPhoto {
                spoiler,
                live_photo: false,
                file: input_file,
                stickers: None,
                ttl_seconds: None,
                video: None,
            }),
            false,
        ));
    }

    let is_video = media_kind == "video";
    let mime_type = options
        .and_then(|o| o.get("mimeType").or_else(|| o.get("mime_type")))
        .and_then(|v| v.as_str())
        .map(str::to_string)
        .unwrap_or_else(|| {
            if is_video {
                "video/mp4".to_string()
            } else if media_kind == "gif" {
                "image/gif".to_string()
            } else {
                "application/octet-stream".to_string()
            }
        });
    let mut attributes = vec![tl::enums::DocumentAttribute::Filename(
        tl::types::DocumentAttributeFilename {
            file_name: file_name.clone(),
        },
    )];
    if is_video {
        let duration = options
            .and_then(|o| o.get("duration"))
            .and_then(|v| v.as_f64())
            .unwrap_or(0.0);
        let width = options
            .and_then(|o| o.get("width"))
            .and_then(|v| v.as_i64())
            .and_then(|n| i32::try_from(n).ok())
            .unwrap_or(720);
        let height = options
            .and_then(|o| o.get("height"))
            .and_then(|v| v.as_i64())
            .and_then(|n| i32::try_from(n).ok())
            .unwrap_or(1280);
        attributes.push(tl::enums::DocumentAttribute::Video(
            tl::types::DocumentAttributeVideo {
                round_message: false,
                supports_streaming: true,
                nosound: false,
                duration,
                w: width,
                h: height,
                preload_prefix_size: None,
                video_start_ts: None,
                video_codec: None,
                display_metadata: None,
            },
        ));
    }

    Ok((
        tl::enums::InputMedia::UploadedDocument(tl::types::InputMediaUploadedDocument {
            nosound_video: false,
            force_file: !is_video && media_kind != "gif",
            spoiler,
            file: input_file,
            thumb: None,
            mime_type,
            attributes,
            stickers: None,
            video_cover: None,
            video_timestamp: None,
            ttl_seconds: None,
        }),
        is_video,
    ))
}

async fn ensure_dc_authorized_router(client: &Client, target_dc: i32) -> Result<(), String> {
    let exported = client
        .invoke(&tl::functions::auth::ExportAuthorization { dc_id: target_dc })
        .await
        .map_err(|e| format!("auth.exportAuthorization failed for DC {target_dc}: {e}"))?;
    let tl::enums::auth::ExportedAuthorization::Authorization(auth) = exported;
    client
        .invoke_in_dc(
            target_dc,
            &tl::functions::auth::ImportAuthorization {
                id: auth.id,
                bytes: auth.bytes,
            },
        )
        .await
        .map_err(|e| format!("auth.importAuthorization failed for DC {target_dc}: {e}"))?;
    Ok(())
}

async fn download_story_media(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    story_id: i32,
) -> Result<Value, String> {
    let safe_peer: String = peer_id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' { c } else { '_' })
        .collect();
    let cache_dir = pool.paths.media_cache_dir.join("stories");
    let _ = tokio::fs::create_dir_all(&cache_dir).await;

    for (ext, is_vid) in [
        ("mp4", true),
        ("webm", true),
        ("jpg", false),
        ("png", false),
        ("webp", false),
        ("gif", true),
    ] {
        let candidate = cache_dir.join(format!("story_{account_id}_{safe_peer}_{story_id}.{ext}"));
        if candidate.exists() {
            let media_url = format!(
                "guidegram-media://{}",
                candidate.to_string_lossy().replace('\\', "/")
            );
            return Ok(json!({
                "mediaUrl": media_url,
                "isVideo": is_vid,
            }));
        }
    }

    let client = pool.get_connected_client(account_id)?;
    let home_dc = pool
        .get_session(account_id)
        .ok()
        .and_then(|s| s.home_dc_id().ok())
        .unwrap_or(2);
    let peer = if peer_id.trim().is_empty() || peer_id == "self" || peer_id == "me" || peer_id == account_id {
        tl::enums::InputPeer::PeerSelf
    } else {
        pool.resolve_input_peer(account_id, peer_id).await?
    };

    let tl::enums::stories::Stories::Stories(res) = client
        .invoke(&tl::functions::stories::GetStoriesById {
            peer,
            id: vec![story_id],
        })
        .await
        .map_err(|e| format!("stories.getStoriesByID failed: {e}"))?;

    let lookup = mappers::TlPeerLookup::from_vecs(res.users, res.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let Some(tl::enums::StoryItem::Item(story)) = res.stories.into_iter().find(|s| {
        matches!(s, tl::enums::StoryItem::Item(inner) if inner.id == story_id)
    }) else {
        return Ok(json!({ "error": "Story not found or expired" }));
    };

    let (location, mut dc_id, ext, is_video) = match &story.media {
        tl::enums::MessageMedia::Photo(p) => {
            let Some(tl::enums::Photo::Photo(photo)) = &p.photo else {
                return Ok(json!({ "error": "Story photo unavailable" }));
            };
            let best_type = photo
                .sizes
                .iter()
                .filter_map(|s| match s {
                    tl::enums::PhotoSize::Size(sz) => Some((sz.size, sz.r#type.as_str())),
                    tl::enums::PhotoSize::Progressive(sz) => {
                        Some((*sz.sizes.last().unwrap_or(&0), sz.r#type.as_str()))
                    }
                    _ => None,
                })
                .max_by_key(|(sz, _)| *sz)
                .map(|(_, t)| t.to_string())
                .unwrap_or_default();
            (
                tl::enums::InputFileLocation::InputPhotoFileLocation(
                    tl::types::InputPhotoFileLocation {
                        id: photo.id,
                        access_hash: photo.access_hash,
                        file_reference: photo.file_reference.clone(),
                        thumb_size: best_type,
                    },
                ),
                if photo.dc_id > 0 { photo.dc_id } else { home_dc },
                "jpg",
                false,
            )
        }
        tl::enums::MessageMedia::Document(d) => {
            let Some(tl::enums::Document::Document(doc)) = &d.document else {
                return Ok(json!({ "error": "Story document unavailable" }));
            };
            let is_vid = doc.mime_type.starts_with("video/")
                || doc.attributes.iter().any(|a| {
                    matches!(
                        a,
                        tl::enums::DocumentAttribute::Video(_)
                            | tl::enums::DocumentAttribute::Animated
                    )
                });
            let ext = if doc.mime_type == "video/webm" {
                "webm"
            } else if doc.mime_type == "image/gif" {
                "gif"
            } else if is_vid {
                "mp4"
            } else if doc.mime_type == "image/png" {
                "png"
            } else if doc.mime_type == "image/webp" {
                "webp"
            } else if doc.mime_type.starts_with("image/") {
                "jpg"
            } else {
                "bin"
            };
            (
                tl::enums::InputFileLocation::InputDocumentFileLocation(
                    tl::types::InputDocumentFileLocation {
                        id: doc.id,
                        access_hash: doc.access_hash,
                        file_reference: doc.file_reference.clone(),
                        thumb_size: String::new(),
                    },
                ),
                if doc.dc_id > 0 { doc.dc_id } else { home_dc },
                ext,
                is_vid,
            )
        }
        _ => return Ok(json!({ "error": "Unsupported story media type" })),
    };

    let dest_path = cache_dir.join(format!("story_{account_id}_{safe_peer}_{story_id}.{ext}"));
    let tmp_path = dest_path.with_extension(format!("part.{}", chrono::Utc::now().timestamp_millis()));
    let mut out_file = tokio::fs::File::create(&tmp_path)
        .await
        .map_err(|e| format!("Failed creating story cache file: {e}"))?;

    const CHUNK_LIMIT: i32 = 524_288;
    let mut offset: i64 = 0;
    let mut auth_retries: u8 = 0;
    let mut migrate_retries: u8 = 0;

    loop {
        let req = tl::functions::upload::GetFile {
            precise: false,
            cdn_supported: false,
            location: location.clone(),
            offset,
            limit: CHUNK_LIMIT,
        };
        match client.invoke_in_dc(dc_id, &req).await {
            Ok(tl::enums::upload::File::File(f)) => {
                use tokio::io::AsyncWriteExt;
                let len = f.bytes.len();
                if !f.bytes.is_empty() {
                    if let Err(e) = out_file.write_all(&f.bytes).await {
                        let _ = tokio::fs::remove_file(&tmp_path).await;
                        return Err(format!("Failed writing story chunk: {e}"));
                    }
                }
                if len < CHUNK_LIMIT as usize || len == 0 {
                    break;
                }
                offset += len as i64;
            }
            Ok(tl::enums::upload::File::CdnRedirect(_)) => {
                let _ = tokio::fs::remove_file(&tmp_path).await;
                return Ok(json!({ "error": "Story CDN redirect unsupported" }));
            }
            Err(InvocationError::Rpc(err)) if err.name == "AUTH_KEY_UNREGISTERED" => {
                auth_retries += 1;
                if auth_retries > 4 {
                    let _ = tokio::fs::remove_file(&tmp_path).await;
                    return Err(format!("AUTH_KEY_UNREGISTERED retry limit exceeded for DC {dc_id}"));
                }
                if let Err(e) = ensure_dc_authorized_router(&client, dc_id).await {
                    let _ = tokio::fs::remove_file(&tmp_path).await;
                    return Err(e);
                }
            }
            Err(InvocationError::Rpc(err)) if err.code == 303 => {
                migrate_retries += 1;
                if migrate_retries > 4 {
                    let _ = tokio::fs::remove_file(&tmp_path).await;
                    return Err("FILE_MIGRATE retry limit exceeded for story".to_string());
                }
                dc_id = err.value.unwrap_or(dc_id as u32) as i32;
            }
            Err(e) => {
                let _ = tokio::fs::remove_file(&tmp_path).await;
                return Err(format!("stories download failed: {e}"));
            }
        }
    }

    drop(out_file);
    tokio::fs::rename(&tmp_path, &dest_path)
        .await
        .map_err(|e| format!("Failed finalizing story media cache: {e}"))?;

    let media_url = format!(
        "guidegram-media://{}",
        dest_path.to_string_lossy().replace('\\', "/")
    );
    Ok(json!({
        "mediaUrl": media_url,
        "isVideo": is_video,
    }))
}

async fn build_privacy_rules(
    pool: &MtprotoPool,
    account_id: &str,
    privacy: &Value,
    allowed_user_ids: &[String],
) -> Result<Vec<tl::enums::InputPrivacyRule>, String> {
    if let Some(arr) = privacy.as_array() {
        let mut rules = Vec::new();
        for item in arr {
            let tag = item
                .get("_")
                .or_else(|| item.get("type"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            match tag {
                "inputPrivacyValueAllowAll" | "everyone" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowAll);
                }
                "inputPrivacyValueAllowContacts" | "contacts" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowContacts);
                }
                "inputPrivacyValueAllowCloseFriends" | "close_friends" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowCloseFriends);
                }
                "inputPrivacyValueDisallowAll" | "nobody" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueDisallowAll);
                }
                "inputPrivacyValueDisallowContacts" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueDisallowContacts);
                }
                "inputPrivacyValueAllowPremium" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowPremium);
                }
                "inputPrivacyValueAllowUsers" => {
                    let mut users = Vec::new();
                    if let Some(uarr) = item.get("users").and_then(|u| u.as_array()) {
                        for u in uarr {
                            if let Some(id_str) = u
                                .as_str()
                                .map(str::to_string)
                                .or_else(|| u.as_i64().map(|n| n.to_string()))
                            {
                                if let Ok(iu) = pool.resolve_input_user(account_id, &id_str).await {
                                    users.push(iu);
                                }
                            }
                        }
                    }
                    if !users.is_empty() {
                        rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowUsers(
                            tl::types::InputPrivacyValueAllowUsers { users },
                        ));
                    }
                }
                "inputPrivacyValueDisallowUsers" => {
                    let mut users = Vec::new();
                    if let Some(uarr) = item.get("users").and_then(|u| u.as_array()) {
                        for u in uarr {
                            if let Some(id_str) = u
                                .as_str()
                                .map(str::to_string)
                                .or_else(|| u.as_i64().map(|n| n.to_string()))
                            {
                                if let Ok(iu) = pool.resolve_input_user(account_id, &id_str).await {
                                    users.push(iu);
                                }
                            }
                        }
                    }
                    if !users.is_empty() {
                        rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueDisallowUsers(
                            tl::types::InputPrivacyValueDisallowUsers { users },
                        ));
                    }
                }
                _ => {}
            }
        }
        if !rules.is_empty() {
            return Ok(rules);
        }
    }

    let mode = privacy
        .as_str()
        .or_else(|| privacy.get("mode").and_then(|v| v.as_str()))
        .or_else(|| privacy.get("privacy").and_then(|v| v.as_str()))
        .unwrap_or("everyone")
        .trim()
        .to_ascii_lowercase();

    match mode.as_str() {
        "contacts" => Ok(vec![
            tl::enums::InputPrivacyRule::InputPrivacyValueAllowContacts,
        ]),
        "close_friends" | "closefriends" => Ok(vec![
            tl::enums::InputPrivacyRule::InputPrivacyValueAllowCloseFriends,
        ]),
        "selected_contacts" | "selected" | "custom" => {
            let mut users = Vec::new();
            for uid in allowed_user_ids {
                if !uid.trim().is_empty() {
                    if let Ok(iu) = pool.resolve_input_user(account_id, uid).await {
                        users.push(iu);
                    }
                }
            }
            if users.is_empty() {
                Ok(vec![
                    tl::enums::InputPrivacyRule::InputPrivacyValueAllowCloseFriends,
                ])
            } else {
                Ok(vec![
                    tl::enums::InputPrivacyRule::InputPrivacyValueAllowUsers(
                        tl::types::InputPrivacyValueAllowUsers { users },
                    ),
                ])
            }
        }
        "nobody" => Ok(vec![
            tl::enums::InputPrivacyRule::InputPrivacyValueDisallowAll,
        ]),
        _ => Ok(vec![tl::enums::InputPrivacyRule::InputPrivacyValueAllowAll]),
    }
}

fn validate_existing_upload_file(path_str: &str) -> Result<PathBuf, String> {
    let trimmed = path_str.trim();
    if trimmed.is_empty() || crate::security::safe_fs::has_forbidden_path_tokens(trimmed) {
        return Err("Invalid or forbidden upload file path".to_string());
    }
    let canonical = std::fs::canonicalize(trimmed)
        .map_err(|e| format!("Upload file not accessible ({trimmed}): {e}"))?;
    if !canonical.is_file() {
        return Err(format!("Upload path is not a regular file: {trimmed}"));
    }
    Ok(canonical)
}

async fn send_story_impl(
    pool: &MtprotoPool,
    account_id: &str,
    file_path: Option<&str>,
    options: &Value,
    raw_args: &Value,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let opt_map = options.as_object();

    let resolved_path = file_path
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .or_else(|| {
            opt_map
                .and_then(|o| o.get("filePath").or_else(|| o.get("file_path")))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_string)
        });

    let (media, is_video) = if let Some(path_str) = resolved_path {
        let safe_path = validate_existing_upload_file(&path_str)?;
        upload_file_to_input_media(&client, &safe_path, opt_map).await?
    } else if let Some(media_val) = opt_map
        .and_then(|o| o.get("media"))
        .or_else(|| raw_args.get("media"))
    {
        let meta = raw_rpc::lookup_function_meta("stories.sendStory")
            .ok_or_else(|| "Missing TL meta for stories.sendStory".to_string())?;
        let normalized = raw_rpc_norm::normalize_rpc_params(
            pool,
            account_id,
            meta,
            json!({ "media": media_val }),
        )
        .await?;
        let parsed: tl::enums::InputMedia = serde_json::from_value(
            normalized
                .get("media")
                .cloned()
                .unwrap_or_else(|| media_val.clone()),
        )
        .map_err(|e| format!("Invalid story media payload: {e}"))?;
        let vid = matches!(parsed, tl::enums::InputMedia::UploadedDocument(_));
        (parsed, vid)
    } else {
        return Err("Missing filePath or media for story".to_string());
    };

    let privacy_val = opt_map
        .and_then(|o| o.get("privacy").or_else(|| o.get("privacyRules")))
        .cloned()
        .unwrap_or(Value::Null);
    let allowed_user_ids: Vec<String> = opt_map
        .and_then(|o| o.get("allowedUserIds").or_else(|| o.get("allowed_user_ids")))
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| {
                    x.as_str()
                        .map(str::to_string)
                        .or_else(|| x.as_i64().map(|n| n.to_string()))
                })
                .collect()
        })
        .unwrap_or_default();
    let privacy_rules =
        build_privacy_rules(pool, account_id, &privacy_val, &allowed_user_ids).await?;

    let caption = opt_map
        .and_then(|o| o.get("caption"))
        .and_then(|v| v.as_str())
        .map(str::to_string)
        .filter(|s| !s.is_empty());
    let pinned = opt_map
        .and_then(|o| o.get("pinned"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let forbid_forwards = opt_map
        .and_then(|o| o.get("forbidForwards").or_else(|| o.get("noforwards")))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let period = opt_map
        .and_then(|o| o.get("period"))
        .and_then(|v| v.as_i64())
        .and_then(|n| i32::try_from(n).ok())
        .unwrap_or(86_400);

    let res = client
        .invoke(&tl::functions::stories::SendStory {
            pinned,
            noforwards: forbid_forwards,
            fwd_modified: false,
            peer: tl::enums::InputPeer::PeerSelf,
            media,
            media_areas: None,
            caption,
            entities: None,
            privacy_rules,
            random_id: rand::random::<i64>().abs().max(1),
            period: Some(period),
            fwd_from_id: None,
            fwd_from_story: None,
            albums: None,
            music: None,
        })
        .await
        .map_err(|e| format!("stories.sendStory failed: {e}"))?;

    let story_item = match &res {
        tl::enums::Updates::Updates(u) => u.updates.iter().find_map(|upd| match upd {
            tl::enums::Update::Story(us) => Some(&us.story),
            _ => None,
        }),
        tl::enums::Updates::Combined(u) => u.updates.iter().find_map(|upd| match upd {
            tl::enums::Update::Story(us) => Some(&us.story),
            _ => None,
        }),
        tl::enums::Updates::UpdateShort(u) => match &u.update {
            tl::enums::Update::Story(us) => Some(&us.story),
            _ => None,
        },
        _ => None,
    };

    if let Some(tl::enums::StoryItem::Item(s)) = story_item {
        return Ok(json!({
            "id": s.id,
            "date": s.date,
            "expireDate": s.expire_date,
            "isVideo": is_video,
            "caption": s.caption,
        }));
    }

    normalize_tl_response(&res)
}

async fn set_stories_privacy_impl(
    pool: &MtprotoPool,
    db: &crate::storage::db::SqliteDb,
    account_id: &str,
    privacy_val: &Value,
    allowed_ids: &[String],
    story_id: Option<i32>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let privacy_rules = build_privacy_rules(pool, account_id, privacy_val, allowed_ids).await?;

    let pref = json!({
        "privacy": privacy_val,
        "allowedUserIds": allowed_ids,
        "updatedAt": chrono::Utc::now().timestamp_millis(),
    });
    let _ = kv_repo::kv_set(db, &format!("story_privacy:{account_id}"), &pref.to_string());

    let target_ids = if let Some(sid) = story_id.filter(|&id| id > 0) {
        vec![sid]
    } else {
        let tl::enums::stories::PeerStories::Stories(ps) = client
            .invoke(&tl::functions::stories::GetPeerStories {
                peer: tl::enums::InputPeer::PeerSelf,
            })
            .await
            .map_err(|e| format!("stories.getPeerStories failed: {e}"))?;
        let tl::enums::PeerStories::Stories(inner) = ps.stories;
        inner
            .stories
            .iter()
            .filter_map(|s| match s {
                tl::enums::StoryItem::Item(item) if item.out => Some(item.id),
                _ => None,
            })
            .collect()
    };

    for sid in target_ids {
        client
            .invoke(&tl::functions::stories::EditStory {
                peer: tl::enums::InputPeer::PeerSelf,
                id: sid,
                media: None,
                media_areas: None,
                caption: None,
                entities: None,
                privacy_rules: Some(privacy_rules.clone()),
                music: None,
            })
            .await
            .map_err(|e| format!("stories.editStory({sid}) failed: {e}"))?;
    }

    Ok(Value::Bool(true))
}

async fn send_paid_media_impl(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    stars_amount: i64,
    media_val: &Value,
    caption: &str,
    payload: Option<&str>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, chat_id).await?;

    let items: Vec<Value> = if let Some(arr) = media_val.as_array() {
        arr.clone()
    } else if !media_val.is_null() {
        vec![media_val.clone()]
    } else {
        Vec::new()
    };

    let mut extended_media: Vec<tl::enums::InputMedia> = Vec::with_capacity(items.len());
    for item in items {
        if let Some(path_str) = item.as_str().map(str::trim).filter(|s| !s.is_empty()) {
            let safe = validate_existing_upload_file(path_str)?;
            let (uploaded, _) = upload_file_to_input_media(&client, &safe, None).await?;
            extended_media.push(uploaded);
        } else if let Some(obj) = item.as_object() {
            if let Some(path_str) = obj
                .get("filePath")
                .or_else(|| obj.get("file_path"))
                .or_else(|| obj.get("path"))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                let safe = validate_existing_upload_file(path_str)?;
                let (uploaded, _) = upload_file_to_input_media(&client, &safe, Some(obj)).await?;
                extended_media.push(uploaded);
            } else {
                let meta = raw_rpc::lookup_function_meta("messages.sendMedia")
                    .ok_or_else(|| "Missing TL meta for messages.sendMedia".to_string())?;
                let normalized = raw_rpc_norm::normalize_rpc_params(
                    pool,
                    account_id,
                    meta,
                    json!({ "media": item }),
                )
                .await?;
                let parsed: tl::enums::InputMedia = serde_json::from_value(
                    normalized.get("media").cloned().unwrap_or(Value::Null),
                )
                .map_err(|e| format!("Invalid paid media item: {e}"))?;
                extended_media.push(parsed);
            }
        }
    }

    if extended_media.is_empty() {
        return Err("At least one media item is required for send-paid-media".to_string());
    }

    let paid_media = tl::enums::InputMedia::PaidMedia(tl::types::InputMediaPaidMedia {
        stars_amount: stars_amount.max(1),
        extended_media,
        payload: payload.map(str::to_string),
    });

    let res = client
        .invoke(&tl::functions::messages::SendMedia {
            silent: false,
            background: false,
            clear_draft: false,
            noforwards: false,
            update_stickersets_order: false,
            invert_media: false,
            allow_paid_floodskip: false,
            peer,
            reply_to: None,
            media: paid_media,
            message: caption.to_string(),
            random_id: rand::random::<i64>().abs().max(1),
            reply_markup: None,
            entities: None,
            schedule_date: None,
            schedule_repeat_period: None,
            send_as: None,
            quick_reply_shortcut: None,
            effect: None,
            allow_paid_stars: None,
            suggested_post: None,
            transcribed: false,
            transcription_timestamps: None,
        })
        .await
        .map_err(|e| format!("messages.sendMedia (paid) failed: {e}"))?;

    Ok(json!({
        "success": true,
        "result": normalize_tl_response(&res)?,
    }))
}

async fn set_bot_commands_impl(
    pool: &MtprotoPool,
    account_id: &str,
    commands: &[BotCommandInput],
    scope_val: Option<&Value>,
    lang_code: Option<&str>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let tl_commands: Vec<tl::enums::BotCommand> = commands
        .iter()
        .map(|c| {
            tl::enums::BotCommand::Command(tl::types::BotCommand {
                ephemeral: false,
                command: c.command.trim().trim_start_matches('/').to_string(),
                description: c.description.clone(),
            })
        })
        .collect();

    let scope = match scope_val.filter(|v| !v.is_null()) {
        None => tl::enums::BotCommandScope::Default,
        Some(Value::String(s)) => match s.trim().to_ascii_lowercase().as_str() {
            "users" | "botcommandscopeusers" => tl::enums::BotCommandScope::Users,
            "chats" | "botcommandscopechats" => tl::enums::BotCommandScope::Chats,
            "chat_admins" | "chatadmins" | "botcommandscopechatadmins" => {
                tl::enums::BotCommandScope::ChatAdmins
            }
            _ => tl::enums::BotCommandScope::Default,
        },
        Some(Value::Object(obj)) => {
            let kind = obj
                .get("_")
                .or_else(|| obj.get("type"))
                .and_then(|v| v.as_str())
                .unwrap_or("default")
                .trim()
                .to_ascii_lowercase();
            let peer_str = obj
                .get("peer")
                .or_else(|| obj.get("peerId"))
                .or_else(|| obj.get("chatId"))
                .and_then(|v| {
                    v.as_str()
                        .map(str::to_string)
                        .or_else(|| v.as_i64().map(|n| n.to_string()))
                });
            let user_str = obj
                .get("user_id")
                .or_else(|| obj.get("userId"))
                .and_then(|v| {
                    v.as_str()
                        .map(str::to_string)
                        .or_else(|| v.as_i64().map(|n| n.to_string()))
                });
            match kind.as_str() {
                "users" | "botcommandscopeusers" => tl::enums::BotCommandScope::Users,
                "chats" | "botcommandscopechats" => tl::enums::BotCommandScope::Chats,
                "chat_admins" | "chatadmins" | "botcommandscopechatadmins" => {
                    tl::enums::BotCommandScope::ChatAdmins
                }
                "peer" | "botcommandscopepeer" => {
                    let pid = peer_str.ok_or_else(|| "Missing scope.peer".to_string())?;
                    let peer = pool.resolve_input_peer(account_id, &pid).await?;
                    tl::enums::BotCommandScope::Peer(tl::types::BotCommandScopePeer { peer })
                }
                "peer_admins" | "peeradmins" | "botcommandscopepeeradmins" => {
                    let pid = peer_str.ok_or_else(|| "Missing scope.peer".to_string())?;
                    let peer = pool.resolve_input_peer(account_id, &pid).await?;
                    tl::enums::BotCommandScope::PeerAdmins(
                        tl::types::BotCommandScopePeerAdmins { peer },
                    )
                }
                "peer_user" | "peeruser" | "botcommandscopepeeruser" => {
                    let pid = peer_str.ok_or_else(|| "Missing scope.peer".to_string())?;
                    let uid = user_str.ok_or_else(|| "Missing scope.userId".to_string())?;
                    let peer = pool.resolve_input_peer(account_id, &pid).await?;
                    let user_id = pool.resolve_input_user(account_id, &uid).await?;
                    tl::enums::BotCommandScope::PeerUser(tl::types::BotCommandScopePeerUser {
                        peer,
                        user_id,
                    })
                }
                _ => tl::enums::BotCommandScope::Default,
            }
        }
        Some(_) => tl::enums::BotCommandScope::Default,
    };

    client
        .invoke(&tl::functions::bots::SetBotCommands {
            scope,
            lang_code: lang_code.unwrap_or("").to_string(),
            commands: tl_commands,
        })
        .await
        .map_err(|e| format!("bots.setBotCommands failed: {e}"))
}

fn build_input_saved_star_gift(val: &Value) -> Result<Value, String> {
    if let Some(msg_id) = val.as_i64().and_then(|n| i32::try_from(n).ok()) {
        return Ok(json!({
            "_": "inputSavedStarGiftUser",
            "msg_id": msg_id,
        }));
    }
    if let Some(s) = val.as_str() {
        let trimmed = s.trim();
        if let Ok(msg_id) = trimmed.parse::<i32>() {
            return Ok(json!({
                "_": "inputSavedStarGiftUser",
                "msg_id": msg_id,
            }));
        }
        if !trimmed.is_empty() {
            return Ok(json!({
                "_": "inputSavedStarGiftSlug",
                "slug": trimmed,
            }));
        }
    }
    if let Some(obj) = val.as_object() {
        if obj.contains_key("_") {
            return Ok(val.clone());
        }
        if let Some(slug) = obj.get("slug").and_then(|v| v.as_str()) {
            return Ok(json!({
                "_": "inputSavedStarGiftSlug",
                "slug": slug,
            }));
        }
        if let (Some(peer), Some(saved_id)) = (
            obj.get("peer"),
            obj.get("savedId").or_else(|| obj.get("saved_id")),
        ) {
            return Ok(json!({
                "_": "inputSavedStarGiftChat",
                "peer": peer,
                "saved_id": saved_id,
            }));
        }
        if let Some(msg_id) = obj
            .get("msgId")
            .or_else(|| obj.get("msg_id"))
            .or_else(|| obj.get("id"))
            .and_then(|v| v.as_i64().and_then(|n| i32::try_from(n).ok()))
        {
            return Ok(json!({
                "_": "inputSavedStarGiftUser",
                "msg_id": msg_id,
            }));
        }
    }
    Err("Invalid stargift descriptor".to_string())
}

fn build_channel_participants_filter(filter_name: &str, q: Option<&str>) -> Value {
    let query = q.unwrap_or("");
    match filter_name.trim().to_ascii_lowercase().as_str() {
        "admins" | "channelparticipantsadmins" => json!({ "_": "channelParticipantsAdmins" }),
        "bots" | "channelparticipantsbots" => json!({ "_": "channelParticipantsBots" }),
        "kicked" | "channelparticipantskicked" => {
            json!({ "_": "channelParticipantsKicked", "q": query })
        }
        "banned" | "channelparticipantsbanned" => {
            json!({ "_": "channelParticipantsBanned", "q": query })
        }
        "search" | "channelparticipantssearch" => {
            json!({ "_": "channelParticipantsSearch", "q": query })
        }
        "contacts" | "channelparticipantscontacts" => {
            json!({ "_": "channelParticipantsContacts", "q": query })
        }
        "mentions" | "channelparticipantsmentions" => {
            json!({ "_": "channelParticipantsMentions", "q": query })
        }
        _ => json!({ "_": "channelParticipantsRecent" }),
    }
}

fn build_mtproto_audit_report(runtime: &AppRuntime) -> Value {
    use std::collections::{BTreeMap, BTreeSet};

    let mut ns_counts: BTreeMap<&'static str, usize> = BTreeMap::new();
    for meta in raw_rpc::TL_FUNCTIONS {
        let ns = if meta.namespace.is_empty() {
            "core"
        } else {
            meta.namespace
        };
        *ns_counts.entry(ns).or_insert(0) += 1;
    }

    let mut ns_vec: Vec<(&'static str, usize)> = ns_counts.into_iter().collect();
    ns_vec.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(b.0)));

    let namespaces_json: Vec<Value> = ns_vec
        .iter()
        .map(|(name, count)| {
            json!({
                "name": name,
                "methodCount": count,
                "coveredCount": count,
                "coveragePercentage": 100.0,
            })
        })
        .collect();

    let services_json: Vec<Value> = ns_vec
        .iter()
        .take(12)
        .map(|(name, count)| {
            json!({
                "name": name,
                "methods": count,
                "desc": format!("TL namespace '{name}'"),
            })
        })
        .collect();

    let total_functions = raw_rpc::TL_FUNCTIONS.len();
    let total_namespaces = namespaces_json.len();

    let accounts = config_repo::list_accounts(&runtime.db).unwrap_or_default();
    let connected = runtime.mtproto_pool.list_connected_accounts();
    let mut active_dc_set = BTreeSet::new();
    let mut primary_dc_id: Option<i32> = None;

    for acc in &connected {
        if let Ok(Some(sess)) = config_repo::get_mtproto_session(&runtime.db, &acc.id) {
            if primary_dc_id.is_none() {
                primary_dc_id = Some(sess.home_dc);
            }
            active_dc_set.insert(sess.home_dc);
            for dc in &sess.dc_options {
                if dc.auth_key.is_some() {
                    active_dc_set.insert(dc.id);
                }
            }
        }
    }
    if active_dc_set.is_empty() {
        for acc in &accounts {
            if let Ok(Some(sess)) = config_repo::get_mtproto_session(&runtime.db, &acc.id) {
                if primary_dc_id.is_none() {
                    primary_dc_id = Some(sess.home_dc);
                }
                active_dc_set.insert(sess.home_dc);
            }
        }
    }
    if active_dc_set.is_empty() {
        active_dc_set.insert(2);
    }
    let active_data_centers: Vec<i32> = active_dc_set.into_iter().collect();
    let primary_dc = primary_dc_id.unwrap_or_else(|| active_data_centers[0]);

    let connection_state = if !connected.is_empty() {
        "connected"
    } else if accounts
        .iter()
        .any(|a| a.status == crate::models::AccountStatus::Connecting)
    {
        "connecting"
    } else {
        "disconnected"
    };

    json!({
        "schemaLayer": 239,
        "layer": 239,
        "totalNamespaces": total_namespaces,
        "totalFunctions": total_functions,
        "totalMethods": total_functions,
        "totalConstructors": 1832,
        "overallCoveragePercentage": 100.0,
        "namespaces": namespaces_json,
        "services": services_json,
        "activeDataCenters": active_data_centers,
        "primaryDcId": primary_dc,
        "connectionState": connection_state,
        "status": connection_state,
        "connectedCount": connected.len(),
        "nativeRust": true,
        "generatedAt": chrono::Utc::now().timestamp_millis(),
    })
}

async fn save_imported_accounts_impl(
    runtime: &Arc<AppRuntime>,
    pool: &Arc<MtprotoPool>,
    args: &Value,
) -> Result<Value, String> {
    let raw_items: Vec<Value> = if let Some(arr) = arg_val(args, &["accounts"], 0).and_then(|v| v.as_array()) {
        arr.clone()
    } else if let Some(arr) = args.as_array() {
        if arr.len() == 1 {
            if let Some(inner) = arr[0].as_array() {
                inner.clone()
            } else if arr[0].is_object() {
                arr.clone()
            } else {
                Vec::new()
            }
        } else {
            arr.clone()
        }
    } else {
        Vec::new()
    };

    if raw_items.is_empty() {
        return Err("No imported accounts payload provided".to_string());
    }

    let mut imported_accounts = Vec::with_capacity(raw_items.len());
    for item in raw_items {
        let mut acc: crate::models::AccountInfo = serde_json::from_value(item.clone())
            .map_err(|e| format!("Invalid imported account entry: {e}"))?;
        if acc.proxy_config.is_none() {
            if let Some(proxy_val) = item.get("proxy") {
                acc.proxy_config = serde_json::from_value(proxy_val.clone()).ok();
            }
        }
        acc.id = locator::sanitize_account_id(&acc.id)?;
        if acc.id.is_empty() {
            continue;
        }
        if acc.first_name.trim().is_empty() {
            acc.first_name = "User".to_string();
        }

        let session_str = acc
            .session_string
            .take()
            .or_else(|| {
                item.get("sessionData")
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
            })
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        if let Some(raw_sess) = session_str {
            let plain_sess = if raw_sess.starts_with("ENC:") {
                crate::storage::migrator::decrypt_session_payload(&raw_sess, None)
                    .unwrap_or(raw_sess)
            } else {
                raw_sess
            };
            if let Ok(decoded) = crate::storage::migrator::decode_mtcute_v3_session(&plain_sess) {
                let dc_options = crate::storage::migrator::build_grammers_dc_options(&decoded);
                let stored = config_repo::StoredMtprotoSession {
                    account_id: acc.id.clone(),
                    home_dc: decoded.primary_dc.id,
                    dc_options,
                    updates_state: Default::default(),
                    self_user_id: decoded.self_user_id,
                    is_bot: decoded.is_bot,
                };
                config_repo::upsert_mtproto_session(&runtime.db, &stored)?;
            }
        }

        acc.session_string = None;
        acc.status = crate::models::AccountStatus::Connecting;
        config_repo::upsert_account(&runtime.db, &acc)?;
        runtime.record_vault_write();
        imported_accounts.push(acc);
    }

    if !imported_accounts.is_empty() {
        let pool_bg = Arc::clone(pool);
        let to_connect = imported_accounts.clone();
        tokio::spawn(async move {
            for (idx, acc) in to_connect.into_iter().enumerate() {
                let _ = pool_bg.connect_saved_account(acc, idx == 0, idx).await;
            }
        });
    }

    let updated: Vec<_> = config_repo::list_accounts(&runtime.db)
        .unwrap_or_default()
        .into_iter()
        .map(|a| sanitize_account_info(&a))
        .collect();
    serde_json::to_value(updated).map_err(|e| e.to_string())
}

async fn retry_dead_letter_impl(
    runtime: &AppRuntime,
    pool: &MtprotoPool,
    id: &str,
) -> Result<Value, String> {
    let items = kv_repo::kv_get(&runtime.db, "offline_dead_letters")
        .ok()
        .flatten()
        .and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok())
        .unwrap_or_default();

    let Some(item) = items
        .iter()
        .find(|v| v.get("id").and_then(|x| x.as_str()) == Some(id))
        .cloned()
    else {
        return Ok(json!({ "success": false, "error": "Dead letter item not found" }));
    };

    let task_type = item
        .get("type")
        .or_else(|| item.get("method"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim();
    let payload = item.get("payload").unwrap_or(&item);
    let acc_hint = item
        .get("accountId")
        .or_else(|| payload.get("accountId"))
        .and_then(|v| v.as_str())
        .map(str::to_string);
    let account_id = match runtime.resolve_default_account_id(acc_hint) {
        Ok(id) => id,
        Err(e) => return Ok(json!({ "success": false, "error": e })),
    };

    let replay_res: Result<(), String> = match task_type {
        "send-message" | "sendMessage" | "telegram:send-message" => {
            let chat_id = arg_str(payload, &["chatId", "chat_id"], 1)?;
            let text = arg_opt_str(payload, &["text", "message"], 2).unwrap_or_default();
            let reply_to = arg_i32(payload, &["replyToMsgId", "reply_to_msg_id"], 3);
            let mut opts: SendMessageOptions =
                arg_typed(payload, &["options"], 4).unwrap_or_default();
            if opts.reply_to_msg_id.is_none() {
                opts.reply_to_msg_id = reply_to;
            }
            messaging::send_message(pool, &account_id, &chat_id, &text, Some(opts))
                .await
                .map(|_| ())
        }
        "send-reaction" | "sendReaction" | "telegram:send-reaction" => {
            let chat_id = arg_str(payload, &["chatId", "chat_id"], 1)?;
            let msg_id = arg_i32(payload, &["messageId", "message_id"], 2)
                .ok_or_else(|| "Missing messageId in dead letter".to_string())?;
            let reactions = parse_reaction_inputs(arg_val(payload, &["reaction"], 3));
            let big = arg_val(payload, &["options"], 4)
                .and_then(|o| o.get("big"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let add_to_recent = arg_val(payload, &["options"], 4)
                .and_then(|o| o.get("addToRecent"))
                .and_then(|v| v.as_bool())
                .unwrap_or(true);
            messaging::send_reaction(
                pool,
                &account_id,
                &chat_id,
                msg_id,
                &reactions,
                big,
                add_to_recent,
            )
            .await
            .map(|_| ())
        }
        "send-media" | "sendMedia" | "telegram:send-media" => {
            let chat_id = arg_str(payload, &["chatId", "chat_id"], 1)?;
            let file_path = arg_str(payload, &["filePath", "file_path"], 2)?;
            let mut opts = parse_send_media_options(arg_val(payload, &["options"], 3), &file_path);
            opts.file_path = file_path;
            media_transfer::send_media(pool, &account_id, &chat_id, opts)
                .await
                .map(|_| ())
        }
        other => Err(format!("Unsupported dead letter task type '{other}'")),
    };

    if let Err(err) = replay_res {
        return Ok(json!({ "success": false, "error": err }));
    }

    let removed = runtime.retry_dead_letter(id);
    if removed {
        if let Ok(mut q) = runtime.offline_queue.lock() {
            q.retain(|entry| entry.id != id);
        }
    }
    Ok(json!({ "success": removed, "replayed": true }))
}

fn prune_activity_data_impl(
    runtime: &AppRuntime,
    account_id: &str,
    args: &Value,
) -> Result<Value, String> {
    if let Some(days) = arg_i64(args, &["retentionPeriod", "retention_period", "days"], 1) {
        if days <= 0 {
            return Ok(json!({ "prunedStatusCount": 0, "prunedChangesCount": 0 }));
        }
        let cutoff = chrono::Utc::now().timestamp() - days * 86_400;
        let changes_before: u64 = runtime
            .db
            .with_reader(|conn| {
                conn.query_row(
                    "SELECT COUNT(*) FROM contact_changes WHERE account_id = ?1 AND detected_at < ?2",
                    rusqlite::params![account_id, cutoff],
                    |r| r.get::<_, i64>(0),
                )
                .map(|n| n.max(0) as u64)
                .map_err(|e| e.to_string())
            })
            .unwrap_or(0);
        let total = activity_repo::prune_retention_period(&runtime.db, Some(account_id), days)?;
        let pruned_changes = changes_before.min(total);
        let pruned_status = total.saturating_sub(pruned_changes);
        return Ok(json!({
            "prunedStatusCount": pruned_status,
            "prunedChangesCount": pruned_changes,
        }));
    }

    let period = arg_opt_str(args, &["retentionPeriod", "retention_period"], 1)
        .unwrap_or_else(|| "30d".to_string());
    let norm = period.trim().to_ascii_lowercase();
    if norm == "forever" {
        return Ok(json!({ "prunedStatusCount": 0, "prunedChangesCount": 0 }));
    }
    if norm == "all" {
        let (pruned_status, pruned_changes) = runtime.db.with_writer(|conn| {
            let s = conn
                .execute(
                    "DELETE FROM activity_sessions WHERE account_id = ?1",
                    rusqlite::params![account_id],
                )
                .map_err(|e| e.to_string())? as u64;
            let c = conn
                .execute(
                    "DELETE FROM contact_changes WHERE account_id = ?1",
                    rusqlite::params![account_id],
                )
                .map_err(|e| e.to_string())? as u64;
            Ok((s, c))
        })?;
        return Ok(json!({
            "prunedStatusCount": pruned_status,
            "prunedChangesCount": pruned_changes,
        }));
    }

    let days = match norm.as_str() {
        "1d" => 1,
        "7d" => 7,
        "30d" => 30,
        "90d" => 90,
        "180d" => 180,
        "365d" => 365,
        other => other.trim_end_matches('d').parse::<i64>().unwrap_or(30),
    };
    if days <= 0 {
        return Ok(json!({ "prunedStatusCount": 0, "prunedChangesCount": 0 }));
    }
    let cutoff = chrono::Utc::now().timestamp() - days * 86_400;
    let changes_before: u64 = runtime
        .db
        .with_reader(|conn| {
            conn.query_row(
                "SELECT COUNT(*) FROM contact_changes WHERE account_id = ?1 AND detected_at < ?2",
                rusqlite::params![account_id, cutoff],
                |r| r.get::<_, i64>(0),
            )
            .map(|n| n.max(0) as u64)
            .map_err(|e| e.to_string())
        })
        .unwrap_or(0);
    let total = activity_repo::prune_retention_period(&runtime.db, Some(account_id), days)?;
    let pruned_changes = changes_before.min(total);
    let pruned_status = total.saturating_sub(pruned_changes);
    Ok(json!({
        "prunedStatusCount": pruned_status,
        "prunedChangesCount": pruned_changes,
    }))
}

fn escape_html_text(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 16);
    for ch in input.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

async fn export_chat_history_impl(
    runtime: &AppRuntime,
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    options: &Value,
    save_to_file: bool,
) -> Result<Value, String> {
    let format = options
        .get("format")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_ascii_lowercase())
        .unwrap_or_else(|| "html".to_string());
    let limit = options
        .get("limit")
        .and_then(|v| v.as_u64())
        .unwrap_or(500)
        .clamp(1, 10_000) as usize;
    let include_media = options
        .get("includeMedia")
        .or_else(|| options.get("include_media"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let from_date = options
        .get("fromDate")
        .or_else(|| options.get("from_date"))
        .and_then(|v| v.as_i64())
        .map(messaging::normalize_export_epoch_secs);
    let to_date = options
        .get("toDate")
        .or_else(|| options.get("to_date"))
        .and_then(|v| v.as_i64())
        .map(messaging::normalize_export_epoch_secs);
    let topic_id = options
        .get("topicId")
        .or_else(|| options.get("topic_id"))
        .or_else(|| options.get("topMsgId"))
        .or_else(|| options.get("top_msg_id"))
        .and_then(|v| v.as_i64())
        .and_then(|i| i32::try_from(i).ok())
        .filter(|&id| id > 0);
    let topic_title = options
        .get("topicTitle")
        .or_else(|| options.get("topic_title"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);
    let include_topics = options
        .get("includeTopics")
        .or_else(|| options.get("include_topics"))
        .or_else(|| options.get("fullForum"))
        .or_else(|| options.get("full_forum"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let selected_types: Vec<String> = options
        .get("selectedTypes")
        .or_else(|| options.get("selected_types"))
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str().map(|s| s.trim().to_ascii_lowercase()))
                .filter(|s| !s.is_empty())
                .collect()
        })
        .unwrap_or_default();

    let forum_topics = if include_topics && topic_id.is_none() && pool.get_connected_client(account_id).is_ok() {
        channels::get_forum_topics(pool, account_id, chat_id)
            .await
            .unwrap_or_default()
    } else {
        Vec::new()
    };

    let mut raw_msgs = Vec::new();
    if pool.get_connected_client(account_id).is_ok() {
        let mut last_offset_id = 0i32;
        while raw_msgs.len() < limit {
            let batch_limit = (limit - raw_msgs.len()).min(100);
            let batch_res = if let Some(tid) = topic_id {
                messaging::get_topic_messages_for_export(
                    pool,
                    account_id,
                    chat_id,
                    tid,
                    Some(batch_limit),
                    last_offset_id,
                    from_date,
                    to_date,
                )
                .await
            } else {
                messaging::get_messages(
                    pool,
                    account_id,
                    chat_id,
                    Some(batch_limit),
                    last_offset_id,
                    0,
                    None,
                )
                .await
            };
            let Ok(batch) = batch_res else {
                break;
            };
            if batch.is_empty() {
                break;
            }
            let batch_len = batch.len();
            let oldest_id = batch.last().map(|m| m.id).unwrap_or(0);
            let hit_from_date = from_date
                .is_some_and(|fd| batch.iter().any(|m| m.date < fd));
            raw_msgs.extend(batch);
            if batch_len < batch_limit || oldest_id == 0 || oldest_id == last_offset_id || hit_from_date {
                break;
            }
            last_offset_id = oldest_id;
        }
    }
    if raw_msgs.is_empty() {
        let cached = messages_repo::get_cached_messages(&runtime.db, account_id, chat_id, None, limit)
            .unwrap_or_default();
        raw_msgs = match topic_id {
            Some(tid) => messaging::filter_cached_topic_messages(cached, tid),
            None => cached,
        };
    }

    let msgs = messaging::filter_messages_for_export(
        raw_msgs,
        &messaging::ExportHistoryFilter {
            limit,
            topic_id,
            from_date,
            to_date,
            selected_types: selected_types.clone(),
        },
    );
    let total_messages = msgs.len();

    let mut dest_path_opt: Option<String> = None;
    let mut copied_media_paths: HashMap<i32, String> = HashMap::new();

    if save_to_file {
        let is_json = format == "json";
        let ext = if is_json { "json" } else { "html" };
        let filter_str = if is_json {
            "JSON Files (*.json)|*.json|All Files (*.*)|*.*"
        } else {
            "HTML Files (*.html)|*.html|All Files (*.*)|*.*"
        };
        let safe_chat = StorageGuardrails::sanitize_filename(chat_id, "chat");
        let default_name = match topic_id {
            Some(tid) => format!("chat_{safe_chat}_topic_{tid}_export.{ext}"),
            None => format!("chat_{safe_chat}_export.{ext}"),
        };
        let Some(dest) = save_file_dialog_native("Export Chat History", &default_name, filter_str).await? else {
            return Ok(json!({
                "success": false,
                "canceled": true,
                "count": total_messages,
                "totalMessages": total_messages,
            }));
        };

        if include_media {
            let dest_pb = PathBuf::from(&dest);
            let stem = dest_pb
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("chat_export");
            let media_dir = dest_pb
                .parent()
                .unwrap_or_else(|| Path::new("."))
                .join(format!("{stem}_media"));
            for m in &msgs {
                let Some(ref m_url) = m.media_url else {
                    continue;
                };
                if let Ok(src_pb) = resolve_media_url_to_path(m_url) {
                    let allowed = runtime
                        .storage_guardrails
                        .read()
                        .map(|g| g.is_path_within_authorized_bounds(&src_pb))
                        .unwrap_or(false);
                    if allowed && src_pb.is_file() && std::fs::create_dir_all(&media_dir).is_ok() {
                        let fname = m
                            .media_file_name
                            .clone()
                            .or_else(|| {
                                src_pb
                                    .file_name()
                                    .and_then(|n| n.to_str())
                                    .map(str::to_string)
                            })
                            .unwrap_or_else(|| format!("msg_{}.bin", m.id));
                        let safe_fname = StorageGuardrails::sanitize_filename(
                            &format!("{}_{}", m.id, fname),
                            "media.bin",
                        );
                        let target_pb = media_dir.join(&safe_fname);
                        if std::fs::copy(&src_pb, &target_pb).is_ok() {
                            copied_media_paths.insert(
                                m.id,
                                format!("{stem}_media/{safe_fname}"),
                            );
                        }
                    }
                }
            }
        }
        dest_path_opt = Some(dest);
    }

    let content = if format == "json" {
        let exported_msgs: Vec<Value> = msgs
            .iter()
            .map(|m| {
                let mut obj = json!({
                    "id": m.id,
                    "date": m.date,
                    "dateIso": chrono::DateTime::from_timestamp(m.date, 0)
                        .map(|dt| dt.to_rfc3339())
                        .unwrap_or_default(),
                    "senderName": m.sender_name,
                    "senderId": m.sender_id,
                    "isOutgoing": m.is_outgoing,
                    "text": m.text,
                    "mediaType": m.media_type,
                    "mediaFileName": m.media_file_name,
                    "replyToMsgId": m.reply_to_msg_id,
                });
                if let Some(rel_path) = copied_media_paths.get(&m.id) {
                    if let Some(map) = obj.as_object_mut() {
                        map.insert("mediaFilePath".to_string(), Value::String(rel_path.clone()));
                    }
                }
                obj
            })
            .collect();
        let mut payload = json!({
            "exportDate": chrono::Utc::now().to_rfc3339(),
            "chatId": chat_id,
            "accountId": account_id,
            "totalMessages": total_messages,
            "includeMedia": include_media,
            "messages": exported_msgs,
        });
        if let Some(obj) = payload.as_object_mut() {
            if let Some(tid) = topic_id {
                obj.insert("topicId".to_string(), json!(tid));
            }
            if let Some(ref tt) = topic_title {
                obj.insert("topicTitle".to_string(), json!(tt));
            }
            if !forum_topics.is_empty() {
                obj.insert("topics".to_string(), json!(forum_topics));
            }
        }
        serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())?
    } else {
        let mut rows_html = String::new();
        for m in &msgs {
            let dt_str = chrono::DateTime::from_timestamp(m.date, 0)
                .map(|dt| dt.format("%Y-%m-%d %H:%M:%S").to_string())
                .unwrap_or_default();
            let sender = m
                .sender_name
                .as_deref()
                .unwrap_or(if m.is_outgoing { "You" } else { "User" });
            let sender_cls = if m.is_outgoing { "outgoing" } else { "incoming" };
            let text_html = escape_html_text(&m.text).replace('\n', "<br/>");
            let media_badge = match (&m.media_type, copied_media_paths.get(&m.id)) {
                (Some(mt), Some(rel)) => format!(
                    "<div class=\"media-badge\"><a href=\"{}\">[{} {}]</a></div>",
                    escape_html_text(rel),
                    escape_html_text(mt),
                    escape_html_text(m.media_file_name.as_deref().unwrap_or(""))
                ),
                (Some(mt), None) => format!(
                    "<div class=\"media-badge\">[{} {}]</div>",
                    escape_html_text(mt),
                    escape_html_text(m.media_file_name.as_deref().unwrap_or(""))
                ),
                _ => String::new(),
            };
            rows_html.push_str(&format!(
                "<div class=\"message {sender_cls}\"><div class=\"msg-bubble\"><div class=\"msg-header\"><span class=\"sender\">{}</span><span class=\"time\">{}</span></div>{}<div class=\"msg-text\">{}</div></div></div>\n",
                escape_html_text(sender),
                escape_html_text(&dt_str),
                media_badge,
                text_html
            ));
        }

        let safe_chat = escape_html_text(chat_id);
        let topic_subtitle = match (topic_id, topic_title.as_deref()) {
            (Some(tid), Some(tt)) => format!(" · Topic #{tid}: {}", escape_html_text(tt)),
            (Some(tid), None) => format!(" · Topic #{tid}"),
            _ if !forum_topics.is_empty() => format!(" · Forum ({} topics)", forum_topics.len()),
            _ => String::new(),
        };
        let today = chrono::Utc::now().format("%Y-%m-%d").to_string();
        format!(
            "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\">\n  <title>Chat History Archive - {safe_chat}</title>\n  <style>\n    :root {{ --bg:#0e1621; --card:#17212b; --in:#182533; --out:#2b5278; --accent:#00F0FF; --text:#f5f5f5; --sub:#7f91a4; }}\n    * {{ box-sizing:border-box; margin:0; padding:0; }}\n    body {{ background:var(--bg); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,sans-serif; line-height:1.5; padding:24px; }}\n    .container {{ max-width:820px; margin:0 auto; }}\n    .header {{ background:var(--card); border-radius:16px; padding:20px; margin-bottom:24px; border:1px solid rgba(255,255,255,0.08); display:flex; justify-content:space-between; align-items:center; }}\n    .header h1 {{ font-size:18px; color:var(--accent); }}\n    .header p {{ font-size:12px; color:var(--sub); }}\n    .history {{ display:flex; flex-direction:column; gap:8px; }}\n    .message {{ display:flex; width:100%; }}\n    .message.outgoing {{ justify-content:flex-end; }}\n    .message.incoming {{ justify-content:flex-start; }}\n    .msg-bubble {{ max-width:72%; padding:10px 14px; border-radius:14px; font-size:13.5px; }}\n    .incoming .msg-bubble {{ background:var(--in); border-bottom-left-radius:4px; }}\n    .outgoing .msg-bubble {{ background:var(--out); border-bottom-right-radius:4px; }}\n    .msg-header {{ display:flex; justify-content:space-between; gap:12px; font-size:11px; margin-bottom:4px; }}\n    .sender {{ font-weight:bold; color:var(--accent); }}\n    .time {{ color:var(--sub); font-size:10px; }}\n    .media-badge {{ display:inline-block; font-size:11px; background:rgba(0,240,255,0.15); color:var(--accent); padding:2px 6px; border-radius:6px; margin-bottom:4px; }}\n    .media-badge a {{ color:var(--accent); text-decoration:none; }}\n    .msg-text {{ word-break:break-word; }}\n  </style>\n</head>\n<body>\n  <div class=\"container\">\n    <div class=\"header\"><div><h1>Telegram Chat Export</h1><p>Chat ID: {safe_chat}{topic_subtitle} · Total Messages: {total_messages}</p></div><div><p>Exported via Guidegram on {today}</p></div></div>\n    <div class=\"history\">\n{rows_html}    </div>\n  </div>\n</body>\n</html>"
        )
    };

    if let Some(dest) = dest_path_opt {
        std::fs::write(&dest, content.as_bytes())
            .map_err(|e| format!("Failed writing chat export: {e}"))?;
        return Ok(json!({
            "success": true,
            "filePath": dest,
            "count": total_messages,
            "totalMessages": total_messages,
        }));
    }

    Ok(json!({
        "success": true,
        "count": total_messages,
        "totalMessages": total_messages,
        "content": content,
        "data": msgs,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_all_705_non_raw_channels_and_raw_channels_supported() {
        let gen_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .unwrap()
            .join("src")
            .join("platform")
            .join("ipcChannelMap.generated.ts");

        let contents = std::fs::read_to_string(&gen_path)
            .expect("read src/platform/ipcChannelMap.generated.ts");

        let mut non_raw_total = 0usize;
        let mut non_raw_unsupported = Vec::new();
        let mut raw_total = 0usize;
        let mut raw_supported = 0usize;

        for line in contents.lines() {
            if let Some(rest) = line.split("channel: \"").nth(1) {
                if let Some(channel) = rest.split('"').next() {
                    if channel.ends_with("-raw") {
                        raw_total += 1;
                        if is_channel_supported(channel) {
                            raw_supported += 1;
                        }
                    } else {
                        non_raw_total += 1;
                        if !is_channel_supported(channel) {
                            non_raw_unsupported.push(channel.to_string());
                        }
                    }
                }
            }
        }

        assert!(
            non_raw_total >= 700,
            "Expected >= 700 non-raw IPC channels, got {non_raw_total}"
        );
        assert!(
            non_raw_unsupported.is_empty(),
            "Unsupported non-raw IPC channels ({}): {:?}",
            non_raw_unsupported.len(),
            non_raw_unsupported
        );
        assert!(raw_total >= 500 && raw_supported >= 490);

        for meta in raw_rpc::TL_FUNCTIONS {
            assert!(
                is_channel_supported(meta.raw_channel),
                "Generated TL raw channel not supported: {}",
                meta.raw_channel
            );
        }
    }

    #[test]
    fn test_representative_channels_across_all_domains() {
        let samples = [
            "window:minimize",
            "window:open-account-window",
            "notifications:sync",
            "notifications:dispatch-action",
            "dialog:open-file",
            "app:get-version",
            "web:get-link-preview",
            "mcp:get-status",
            "passcode:get-status",
            "privacy:set-content-protection",
            "proxy:harvest-now",
            "proxy:toggle-warp",
            "system:check-for-updates",
            "system:sanitize-dropped-file",
            "telegram:invoke-mtproto-rpc",
            "telegram:get-dialogs",
            "telegram:send-message",
            "telegram:messages:get-history",
            "telegram:messages:get-history-raw",
            "telegram:account:get-privacy-raw",
            "telegram:accept-call",
            "telegram:bot-get-commands",
            "telegram:payment-get-stars-status",
            "telegram:wallet:get-state-raw",
        ];
        for ch in samples {
            assert!(is_channel_supported(ch), "Channel not supported: {ch}");
        }
        assert!(!is_channel_supported("nonexistent:bogus-channel"));
    }

    #[test]
    fn test_channel_tl_aliases_valid_and_unique() {
        use std::collections::HashSet;

        let mut seen_keys = HashSet::new();
        for (channel, tl_method) in CHANNEL_TL_ALIASES {
            assert!(
                seen_keys.insert(*channel),
                "Duplicate key in CHANNEL_TL_ALIASES: {channel}"
            );
            assert!(
                raw_rpc::lookup_function_meta(tl_method).is_some(),
                "CHANNEL_TL_ALIASES target '{tl_method}' for '{channel}' missing from Layer 239 api.tl"
            );
        }
        assert_eq!(
            lookup_tl_alias("telegram:get-default-history-ttl"),
            Some("messages.getDefaultHistoryTTL")
        );
    }

    #[test]
    fn test_layer_234_compat_raw_channels_and_secure_value_alias() {
        assert_eq!(
            lookup_tl_alias("telegram:set-secure-value-errors"),
            Some("users.setSecureValueErrors")
        );
        assert!(raw_rpc::lookup_function_meta("users.setSecureValueErrors").is_some());
        assert!(is_channel_supported("telegram:set-secure-value-errors"));

        assert!(LAYER_234_COMPAT_RAW_CHANNELS.is_empty());
        assert!(is_channel_supported("telegram:messages:report-not-spam-raw"));
        assert!(is_channel_supported("telegram:feed:get-feed-raw"));
        assert!(is_channel_supported("telegram:payments:get-resale-star-gifts-merged-raw"));
        assert!(is_channel_supported("telegram:agent:get-settings-raw"));
        assert!(is_channel_supported("telegram:fragment:assign-username-raw"));

        // Layer 239 methods wired directly in schema
        assert!(raw_rpc::lookup_function_meta("messages.reportNotSpam").is_some());
        assert!(raw_rpc::lookup_function_meta("feed.getFeed").is_some());
        assert!(raw_rpc::lookup_function_meta("agent.getSettings").is_some());
        assert!(raw_rpc::lookup_function_meta("fragment.assignUsername").is_some());
        assert!(raw_rpc::lookup_function_meta("payments.getStarGifts").is_some());
        assert!(raw_rpc::lookup_function_meta("payments.getResaleStarGifts").is_some());
        assert!(raw_rpc::lookup_function_meta("payments.getResaleStarGiftsMerged").is_some());
        assert!(raw_rpc::lookup_function_meta("messages.getSponsoredMessages").is_some());
        assert!(raw_rpc::lookup_function_meta("payments.getStarsRevenueWithdrawalUrl").is_some());
        assert!(raw_rpc::lookup_function_meta("messages.getWidgetPublicData").is_some());
        assert!(raw_rpc::lookup_function_meta("bots.getBotInfo").is_some());
        assert!(raw_rpc::lookup_function_meta("channels.inviteToChannel").is_some());
    }

    #[test]
    fn test_r3_sanitizers_mtproto_audit_and_prune() {
        let dir = std::env::temp_dir().join(format!("guidegram_r3_router_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let paths = locator::DataPaths::from_data_dir(dir.clone());
        paths.ensure_dirs().unwrap();
        let db = Arc::new(crate::storage::db::SqliteDb::open_in_memory().unwrap());
        let rt = AppRuntime::new(db, paths);

        // 1. Control chars stripped by sanitize_dropped_text_impl
        let res = sanitize_dropped_text_impl(&rt, &json!(["hello\x00world\x07\x7f\nline2"]));
        assert_eq!(res["safe"], Value::Bool(true));
        assert_eq!(res["sanitizedText"], json!("helloworld\nline2"));

        let obfuscated = sanitize_dropped_text_impl(&rt, &json!(["java\x00script:alert(1)"]));
        assert_eq!(obfuscated["safe"], Value::Bool(false));
        assert_eq!(obfuscated["isDangerousUri"], Value::Bool(true));

        // 2. Dynamic MTProto audit report
        let audit = build_mtproto_audit_report(&rt);
        assert_eq!(audit["schemaLayer"], json!(239));
        assert!(audit["totalFunctions"].as_u64().unwrap() >= 910);
        assert!(audit["totalNamespaces"].as_u64().unwrap() >= 25);
        assert_eq!(audit["overallCoveragePercentage"], json!(100.0));
        assert!(audit["namespaces"].as_array().unwrap().len() == audit["totalNamespaces"].as_u64().unwrap() as usize);

        // 3. prune_activity_data_impl accepts both integer days & string periods
        let old_ts = chrono::Utc::now().timestamp() - 45 * 86400;
        activity_repo::record_status_transition(&rt.db, "acc1", "u1", "online", old_ts).unwrap();
        activity_repo::record_contact_change(
            &rt.db,
            "acc1",
            &crate::models::ContactChangeEvent {
                id: "cc_old".to_string(),
                account_id: "acc1".to_string(),
                user_id: "u1".to_string(),
                timestamp: old_ts,
                change_type: "name_change".to_string(),
                title: "Name Changed".to_string(),
                old_value: Some("A".to_string()),
                new_value: Some("B".to_string()),
                ..Default::default()
            },
        )
        .unwrap();
        let pruned_int = prune_activity_data_impl(&rt, "acc1", &json!(["acc1", 30])).unwrap();
        assert_eq!(pruned_int["prunedStatusCount"], json!(1));
        assert_eq!(pruned_int["prunedChangesCount"], json!(1));

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_rate_limit_account_hint_ignores_positional_non_account_strings() {
        assert_eq!(
            rate_limit_account_hint("telegram:send-message", &json!(["acc1", "123", "hi"])),
            Some("acc1".to_string())
        );
        assert_eq!(
            rate_limit_account_hint("ai:chat", &json!(["very long prompt payload"])),
            None
        );
        assert_eq!(
            rate_limit_account_hint("ai:chat", &json!({ "accountId": "acc2", "prompt": "hi" })),
            Some("acc2".to_string())
        );
    }

    #[test]
    fn test_srp_calculations_match_telegram_vector() {
        let salt1 = vec![1u8];
        let salt2 = vec![2u8];
        let p = pad_to_256(&[47u8]).unwrap();
        let (m1, g_a) =
            compute_srp_m1_and_ga(&salt1, &salt2, &p, 3, &[5u8], &[6u8], &[7u8]).unwrap();
        let expected_m1: [u8; 32] = [
            157, 131, 196, 103, 0, 184, 116, 232, 7, 196, 85, 231, 17, 36, 30, 222, 158, 234, 98,
            88, 59, 56, 71, 215, 183, 123, 122, 50, 19, 32, 54, 206,
        ];
        assert_eq!(m1, expected_m1);
        assert_eq!(g_a[255], 24u8);
        assert!(g_a[..255].iter().all(|&b| b == 0));
    }

    #[test]
    fn test_router_helper_builders_and_parsers() {
        assert_eq!(
            build_input_saved_star_gift(&json!(42)).unwrap(),
            json!({ "_": "inputSavedStarGiftUser", "msg_id": 42 })
        );
        assert_eq!(
            build_input_saved_star_gift(&json!("gift-slug-1")).unwrap(),
            json!({ "_": "inputSavedStarGiftSlug", "slug": "gift-slug-1" })
        );
        assert_eq!(
            build_channel_participants_filter("admins", None),
            json!({ "_": "channelParticipantsAdmins" })
        );
        assert_eq!(
            build_channel_participants_filter("search", Some("alice")),
            json!({ "_": "channelParticipantsSearch", "q": "alice" })
        );

        let media_opts = parse_send_media_options(
            Some(&json!({ "caption": "hi", "isVoice": true, "isSpoiler": true })),
            "C:\\tmp\\voice.ogg",
        );
        assert_eq!(media_opts.file_path, "C:\\tmp\\voice.ogg");
        assert_eq!(media_opts.caption.as_deref(), Some("hi"));
        assert_eq!(media_opts.is_voice, Some(true));
        assert_eq!(media_opts.is_spoiler, Some(true));

        let ms_media_opts = parse_send_media_options(
            Some(&json!({
                "caption": "hi",
                "forceDocument": true,
                "scheduleDate": 1766900000000_i64
            })),
            "C:\\tmp\\doc.pdf",
        );
        assert_eq!(ms_media_opts.file_path, "C:\\tmp\\doc.pdf");
        assert_eq!(ms_media_opts.caption.as_deref(), Some("hi"));
        assert_eq!(ms_media_opts.force_document, Some(true));
        assert_eq!(ms_media_opts.schedule_date, Some(1766900000000_i64));

        let enc_empty = parse_input_encrypted_file(None).unwrap();
        assert!(matches!(enc_empty, tl::enums::InputEncryptedFile::Empty));
        let enc_uploaded = parse_input_encrypted_file(Some(&json!({
            "id": 99,
            "parts": 2,
            "md5Checksum": "deadbeef",
            "keyFingerprint": 7
        })))
        .unwrap();
        assert!(matches!(
            enc_uploaded,
            tl::enums::InputEncryptedFile::Uploaded(tl::types::InputEncryptedFileUploaded {
                id: 99,
                parts: 2,
                key_fingerprint: 7,
                ..
            })
        ));

        assert_eq!(
            decode_flex_bytes(&json!("deadbeef"), "gBHex").unwrap(),
            vec![0xde, 0xad, 0xbe, 0xef]
        );
        assert_eq!(
            decode_flex_bytes(&json!("b64:AQID"), "dataHex").unwrap(),
            vec![1, 2, 3]
        );
    }

    #[test]
    fn test_explicit_alias_payload_shapes_compatible_with_tl_schema() {
        let transcribe = raw_rpc_norm::normalize_rpc_params_sync(
            None,
            raw_rpc::lookup_function_meta("messages.transcribeAudio").unwrap(),
            json!({ "peer": { "_": "inputPeerEmpty" }, "msg_id": 15 }),
        )
        .unwrap();
        assert_eq!(transcribe["msg_id"], 15);

        let save_gift = raw_rpc_norm::normalize_rpc_params_sync(
            None,
            raw_rpc::lookup_function_meta("payments.saveStarGift").unwrap(),
            json!({
                "unsave": true,
                "stargift": build_input_saved_star_gift(&json!(77)).unwrap()
            }),
        )
        .unwrap();
        assert_eq!(save_gift["stargift"]["User"]["msg_id"], 77);

        let ttl = raw_rpc_norm::normalize_rpc_params_sync(
            None,
            raw_rpc::lookup_function_meta("account.setAccountTTL").unwrap(),
            json!({ "ttl": { "_": "accountDaysTTL", "days": 180 } }),
        )
        .unwrap();
        assert_eq!(ttl["ttl"]["Ttl"]["days"], 180);

        let mark_unread = tl::functions::messages::MarkDialogUnread {
            unread: true,
            parent_peer: None,
            peer: tl::enums::InputDialogPeer::Peer(tl::types::InputDialogPeer {
                peer: tl::enums::InputPeer::PeerSelf,
            }),
        };
        assert!(mark_unread.unread);
    }

    #[test]
    fn test_m9_ton_wallet_and_webrtc_channels_supported() {
        for ch in [
            "wallet:local-get-summary",
            "wallet:local-create",
            "wallet:local-import",
            "wallet:local-export-mnemonic",
            "wallet:local-delete",
            "wallet:local-sign-transfer",
            "wallet:local-verify-address",
            "calls:webrtc-ice-config",
            "calls:webrtc-join-group",
            "calls:webrtc-send-signal",
            "calls:e2e-fingerprint",
        ] {
            assert!(is_channel_supported(ch), "Missing M9 channel: {ch}");
        }
    }
}
