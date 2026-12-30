use crate::mcp::event_bus::{
    CreateWatcherParams, EventQueryOptions, McpEventBus, McpWaiterOptions, McpWatcherAction,
    McpWatcherFilter,
};
use crate::models::{AccountInfo, AccountStatus, DialogItem, McpServerConfig, MessageItem};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{format_user_name, peer_id_from_tl_peer, TlPeerLookup};
use crate::mtproto::media_transfer::{download_media, send_media, SendMediaOptions};
use crate::mtproto::messaging::{
    create_poll, delete_messages, edit_message, forward_messages, get_messages, get_shared_media,
    mark_as_read, pin_message, search_global, search_messages, send_message, send_reaction,
    send_typing, unpin_message, CreatePollOptions, ForwardOptions, ReactionInput,
    SearchMessagesOptions, SendMessageOptions,
};
use crate::mtproto::{channels, contacts, dialogs, raw_rpc, users};
use crate::security::safe_fs::StorageGuardrails;
use crate::storage::{
    activity_repo, audit_repo, config_repo, db::SqliteDb, dialogs_repo, messages_repo, vault_repo,
    voice_repo,
};
use futures_util::future::join_all;
use grammers_tl_types as tl;
use guidegram_core::persian_search::fuzzy_token_match_impl;
use guidegram_core::schema_index::{get_mtproto_schema_count_impl, search_mtproto_schema_impl};
use serde_json::{json, Map, Value};
use std::path::{Path, PathBuf};
use std::sync::{Arc, OnceLock, RwLock};

static ACTIVE_ACCOUNT_ID: OnceLock<RwLock<Option<String>>> = OnceLock::new();

fn active_account_lock() -> &'static RwLock<Option<String>> {
    ACTIVE_ACCOUNT_ID.get_or_init(|| RwLock::new(None))
}

const BLOCKED_DESTRUCTIVE_METHODS: &[&str] = &[
    "account.deleteAccount",
    "auth.resetAuthorizations",
    "auth.logOut",
];

fn normalize_method_name(method: &str) -> String {
    method
        .trim()
        .chars()
        .filter(|&c| c != '-' && c != '_' && c != '.')
        .map(|c| c.to_ascii_lowercase())
        .collect()
}

fn is_blocked_destructive_method(method: &str) -> bool {
    let norm = normalize_method_name(method);
    let norm_raw_stripped = if let Some(rest) = norm.strip_prefix("telegram:") {
        rest.strip_suffix("raw").unwrap_or(rest).replace(':', "")
    } else {
        norm.clone()
    };
    BLOCKED_DESTRUCTIVE_METHODS.iter().any(|blocked| {
        let b_norm = normalize_method_name(blocked);
        norm == b_norm || norm_raw_stripped == b_norm
    })
}

pub fn get_all_tool_definitions() -> Vec<Value> {
    vec![
        // Account Tools (2)
        json!({
            "name": "telegram_list_accounts",
            "description": "Lists all Telegram accounts currently configured and logged into Guidegram, including their connection status, unread count, and which account is currently active.",
            "inputSchema": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }),
        json!({
            "name": "telegram_switch_active_account",
            "description": "Switches the currently active Telegram account for subsequent MCP tool operations. You can specify the accountId, phone number, or username.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "The target account ID, phone number, or @username to activate."
                    }
                },
                "required": ["accountId"]
            }
        }),
        // Messaging Tools (10)
        json!({
            "name": "telegram_get_dialogs",
            "description": "Retrieves the list of dialogs/chats for the active or specified Telegram account. Supports filtering by unread messages, chat type (users, groups, channels), or keyword search.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID. If omitted, uses the currently active account."
                    },
                    "allAccounts": {
                        "type": "boolean",
                        "description": "If true (and accountId is omitted), fetches and merges dialogs across all connected user accounts sorted by latest activity."
                    },
                    "limit": {
                        "type": "number",
                        "description": "Maximum number of chats to return (default: 30, max: 100)."
                    },
                    "filter": {
                        "type": "string",
                        "enum": ["all", "unread", "users", "groups", "channels"],
                        "description": "Filter chats: \"unread\" for chats with unread messages, \"users\" for direct chats with customers, \"groups\" for group chats, \"channels\" for broadcasts."
                    },
                    "search": {
                        "type": "string",
                        "description": "Optional search keyword to match against chat titles or usernames."
                    }
                },
                "required": []
            }
        }),
        json!({
            "name": "telegram_get_chat_history",
            "description": "Fetches recent messages from a specific Telegram chat, including customer text, timestamps, sender details, and attached media metadata.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID. If omitted, uses active account."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "The Telegram chat/user/channel ID (e.g. \"12345678\" or \"-1001234567890\")."
                    },
                    "limit": {
                        "type": "number",
                        "description": "Number of recent messages to fetch (default: 20, max: 100)."
                    },
                    "offsetId": {
                        "type": "number",
                        "description": "Optional message ID to paginate from."
                    }
                },
                "required": ["chatId"]
            }
        }),
        json!({
            "name": "telegram_send_typing",
            "description": "Displays a \"typing...\" or other action status in the specified chat before sending a reply, providing a natural customer experience.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "The target chat/user ID."
                    },
                    "status": {
                        "type": "string",
                        "enum": ["typing", "upload_photo", "record_video", "upload_video", "record_audio", "upload_audio", "upload_document", "choose_sticker", "cancel"],
                        "description": "The action status to send (default: \"typing\")."
                    }
                },
                "required": ["chatId"]
            }
        }),
        json!({
            "name": "telegram_send_message",
            "description": "Sends a text message or customer reply to a Telegram chat, user, or channel. Supports Markdown formatting and replying to a specific message ID.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID. If omitted, uses active account."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "Target chat ID or user ID to send the message to."
                    },
                    "text": {
                        "type": "string",
                        "description": "The text message content. Markdown syntax (bold, italic, links, code blocks) is supported."
                    },
                    "replyToMsgId": {
                        "type": "number",
                        "description": "Optional message ID to reply to directly."
                    }
                },
                "required": ["chatId", "text"]
            }
        }),
        json!({
            "name": "telegram_mark_as_read",
            "description": "Marks incoming messages in a chat as read up to a specified message ID (or all unread messages).",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "Target chat ID."
                    },
                    "maxId": {
                        "type": "number",
                        "description": "Optional maximum message ID to mark as read. If omitted, marks the entire chat as read."
                    }
                },
                "required": ["chatId"]
            }
        }),
        json!({
            "name": "telegram_send_media",
            "description": "Sends a photo, video, document, voice message, or audio file from local disk to a Telegram chat with optional caption.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "Target chat or channel ID."
                    },
                    "filePath": {
                        "type": "string",
                        "description": "Absolute local file path to the media file to upload."
                    },
                    "mediaType": {
                        "type": "string",
                        "enum": ["photo", "video", "document", "audio", "voice"],
                        "description": "Optional media type override."
                    },
                    "caption": {
                        "type": "string",
                        "description": "Optional text caption for the media."
                    },
                    "silent": {
                        "type": "boolean",
                        "description": "Send silently without sound."
                    },
                    "replyToMsgId": {
                        "type": "number",
                        "description": "Optional message ID to reply to."
                    }
                },
                "required": ["chatId", "filePath"]
            }
        }),
        json!({
            "name": "telegram_forward_messages",
            "description": "Forwards one or more messages from one chat to another, with option to hide author (dropAuthor).",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "fromChatId": {
                        "type": "string",
                        "description": "Source chat ID where messages currently reside."
                    },
                    "toChatId": {
                        "type": "string",
                        "description": "Destination chat ID to forward messages to."
                    },
                    "messageIds": {
                        "type": "array",
                        "items": { "type": "number" },
                        "description": "List of message IDs to forward."
                    },
                    "dropAuthor": {
                        "type": "boolean",
                        "description": "If true, forwards without the \"Forwarded from\" header."
                    },
                    "silent": {
                        "type": "boolean",
                        "description": "Send silently without notification sound."
                    }
                },
                "required": ["fromChatId", "toChatId", "messageIds"]
            }
        }),
        json!({
            "name": "telegram_send_reaction",
            "description": "Sends an emoji or custom emoji reaction to a specific message in a chat or channel.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "Target chat ID."
                    },
                    "messageId": {
                        "type": "number",
                        "description": "Target message ID to react to."
                    },
                    "reaction": {
                        "type": "string",
                        "description": "Emoji reaction (e.g. \"👍\", \"❤️\", \"🔥\") or custom emoji ID."
                    },
                    "big": {
                        "type": "boolean",
                        "description": "Send with large animated reaction effect."
                    }
                },
                "required": ["chatId", "messageId", "reaction"]
            }
        }),
        json!({
            "name": "telegram_manage_message",
            "description": "Performs administrative message actions: edit text, pin message, unpin message, or delete message.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "Target chat ID."
                    },
                    "messageId": {
                        "type": "number",
                        "description": "Target message ID."
                    },
                    "action": {
                        "type": "string",
                        "enum": ["edit", "pin", "unpin", "delete"],
                        "description": "Action to perform on the message."
                    },
                    "text": {
                        "type": "string",
                        "description": "New text for the message (required when action is \"edit\")."
                    },
                    "notify": {
                        "type": "boolean",
                        "description": "Notify chat members (for \"pin\" action, default true)."
                    },
                    "bothSides": {
                        "type": "boolean",
                        "description": "Pin or delete for both sides in private chats (default true)."
                    }
                },
                "required": ["chatId", "messageId", "action"]
            }
        }),
        json!({
            "name": "telegram_create_poll",
            "description": "Creates a poll or educational quiz in a Telegram group or channel.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "Target chat or channel ID."
                    },
                    "question": {
                        "type": "string",
                        "description": "Poll question text."
                    },
                    "options": {
                        "type": "array",
                        "items": { "type": "string" },
                        "description": "List of answer options (minimum 2 options)."
                    },
                    "isQuiz": {
                        "type": "boolean",
                        "description": "True if this is a quiz with a correct answer."
                    },
                    "correctOptionId": {
                        "type": "number",
                        "description": "Zero-based index of the correct option for quiz mode."
                    },
                    "multipleChoice": {
                        "type": "boolean",
                        "description": "Allow multiple answer options (regular polls only)."
                    },
                    "isAnonymous": {
                        "type": "boolean",
                        "description": "Whether votes are anonymous (default true)."
                    }
                },
                "required": ["chatId", "question", "options"]
            }
        }),
        // File & Peer Tools (3)
        json!({
            "name": "telegram_resolve_peer",
            "description": "Resolves a Telegram username (e.g. \"@durov\" or \"channel_username\"), invite link, or numeric ID into a full peer object with chat ID, type (channel/group/user), and title.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID. If omitted, uses active account."
                    },
                    "target": {
                        "type": "string",
                        "description": "The username (e.g. \"@channelname\" or \"channelname\") or numeric peer ID to resolve."
                    }
                },
                "required": ["target"]
            }
        }),
        json!({
            "name": "telegram_list_channel_media",
            "description": "Lists shared documents and media files in a Telegram channel, group, or chat with filtering by media type, file extension (e.g. pdf, zip, mp4), and file size.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "Target channel or group chat ID (use telegram_resolve_peer if you only have a @username)."
                    },
                    "filterType": {
                        "type": "string",
                        "enum": ["document", "photo", "video", "audio", "voice", "round_video", "all"],
                        "description": "Filter category: \"document\" (PDFs, ZIPs, files), \"video\", \"photo\", \"audio\", or \"all\"."
                    },
                    "limit": {
                        "type": "number",
                        "description": "Maximum items to retrieve (default: 30, max: 100)."
                    },
                    "offsetId": {
                        "type": "number",
                        "description": "Message ID to paginate from."
                    },
                    "extensionFilter": {
                        "type": "array",
                        "items": { "type": "string" },
                        "description": "Optional list of file extensions to filter by, e.g. [\"pdf\", \"zip\", \"mp4\"]."
                    },
                    "minSizeBytes": {
                        "type": "number",
                        "description": "Optional minimum file size in bytes."
                    },
                    "maxSizeBytes": {
                        "type": "number",
                        "description": "Optional maximum file size in bytes."
                    }
                },
                "required": ["chatId"]
            }
        }),
        json!({
            "name": "telegram_download_file",
            "description": "Downloads a file or media from a specific message using Guidegram's high-speed parallel turbo engine and saves it to a designated local folder.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "The chat/channel ID where the file message is located."
                    },
                    "messageId": {
                        "type": "number",
                        "description": "The ID of the message containing the file or media."
                    },
                    "targetDirectory": {
                        "type": "string",
                        "description": "Optional absolute destination directory path (e.g. \"D:/Downloads/MyChannel\"). If omitted, uses Guidegram default downloads path."
                    },
                    "targetFileName": {
                        "type": "string",
                        "description": "Optional custom file name for the downloaded file. Defaults to original file name."
                    }
                },
                "required": ["chatId", "messageId"]
            }
        }),
        // Search Tools (3)
        json!({
            "name": "telegram_search_messages",
            "description": "Searches Telegram messages globally or within a specific chat with Persian text normalization, date boundaries, and media filter.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID. If omitted, uses active account."
                    },
                    "allAccounts": {
                        "type": "boolean",
                        "description": "If true (and accountId is omitted), searches across all connected user accounts in parallel."
                    },
                    "query": {
                        "type": "string",
                        "description": "The search query or keyword (e.g. \"کشیک نمازی\", \"صورتحساب\")."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "Optional chat ID to narrow search scope within a specific chat."
                    },
                    "filterType": {
                        "type": "string",
                        "enum": ["all", "media", "files", "links", "audio", "voice", "pinned"],
                        "description": "Optional filter for message content type."
                    },
                    "minDate": {
                        "type": "number",
                        "description": "Optional minimum Unix timestamp."
                    },
                    "maxDate": {
                        "type": "number",
                        "description": "Optional maximum Unix timestamp."
                    },
                    "limit": {
                        "type": "number",
                        "description": "Maximum number of messages to return (default: 30, max: 100)."
                    },
                    "offsetId": {
                        "type": "number",
                        "description": "Optional message ID offset for pagination."
                    }
                },
                "required": ["query"]
            }
        }),
        json!({
            "name": "telegram_search_contacts",
            "description": "Searches contacts in the address book with Persian normalization, fuzzy token matching, and fallback to Telegram directory search.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "query": {
                        "type": "string",
                        "description": "Contact name, phone number, or username to search for (e.g. \"خانم دکتر کریمی\", \"+98912...\")."
                    },
                    "limit": {
                        "type": "number",
                        "description": "Maximum number of contacts to return (default: 30, max: 100)."
                    }
                },
                "required": ["query"]
            }
        }),
        json!({
            "name": "telegram_search_dialogs",
            "description": "Searches chats and dialogs by title or username with Persian normalization, fuzzy token matching, and category filters.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "allAccounts": {
                        "type": "boolean",
                        "description": "If true (and accountId is omitted), searches dialogs across all connected user accounts in parallel."
                    },
                    "query": {
                        "type": "string",
                        "description": "Chat title or username search query."
                    },
                    "filter": {
                        "type": "string",
                        "enum": ["all", "unread", "users", "groups", "channels"],
                        "description": "Filter chats by type."
                    },
                    "limit": {
                        "type": "number",
                        "description": "Maximum chats to return (default: 30, max: 100)."
                    }
                },
                "required": ["query"]
            }
        }),
        // Channel Tools (1)
        json!({
            "name": "telegram_manage_channel",
            "description": "Manages channel and supergroup administration: inspect boost status & levels, apply Premium boosts, fetch participants, read admin event logs, or create invite links.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID."
                    },
                    "channelId": {
                        "type": "string",
                        "description": "Target channel or supergroup ID (e.g. \"-1001234567890\")."
                    },
                    "action": {
                        "type": "string",
                        "enum": ["get_boosts", "apply_boost", "get_participants", "get_admin_log", "create_invite_link"],
                        "description": "Action to perform on the channel."
                    },
                    "slots": {
                        "type": "array",
                        "items": { "type": "number" },
                        "description": "Optional slot indices to use when applying boosts."
                    },
                    "filter": {
                        "type": "string",
                        "enum": ["recent", "admins", "kicked", "banned", "bots", "contacts"],
                        "description": "Participant filter type (for \"get_participants\" action)."
                    },
                    "query": {
                        "type": "string",
                        "description": "Search keyword for admin logs or participants."
                    },
                    "limit": {
                        "type": "number",
                        "description": "Maximum items to retrieve (default: 50)."
                    },
                    "offset": {
                        "type": "number",
                        "description": "Pagination offset."
                    }
                },
                "required": ["channelId", "action"]
            }
        }),
        // Universal Dynamic MTProto Tools (2)
        json!({
            "name": "telegram_discover_methods",
            "description": "Searches the full MTProto Layer 229+ schema (859+ native RPC methods) by keyword, method name, or category (e.g. \"boost\", \"story\", \"reaction\", \"forum\", \"payment\"). Returns descriptions and expected parameters.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search keyword (e.g. \"boost\", \"poll\", \"story\", \"channel\", \"user\", \"stars\")."
                    },
                    "category": {
                        "type": "string",
                        "description": "Optional MTProto category filter (e.g. \"messages\", \"channels\", \"premium\", \"contacts\", \"stories\")."
                    },
                    "limit": {
                        "type": "number",
                        "description": "Maximum number of methods to return (default: 20, max: 100)."
                    }
                },
                "required": ["query"]
            }
        }),
        json!({
            "name": "telegram_invoke_raw_method",
            "description": "Directly executes any native Telegram MTProto RPC method on the wire. Automatically coerces peer IDs to InputPeer/InputChannel, handles 64-bit Longs/BigInts, protects against destructive operations, and serializes all results safely.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional Telegram account ID. If omitted, uses active account."
                    },
                    "method": {
                        "type": "string",
                        "description": "The exact MTProto method name (e.g. \"premium.getBoostsStatus\", \"messages.getHistory\", \"channels.getChannels\")."
                    },
                    "params": {
                        "type": "object",
                        "description": "Parameters to pass to the MTProto RPC method. Peer references (e.g. peer: \"@durov\" or peer: \"-100...\") are automatically coerced."
                    }
                },
                "required": ["method"]
            }
        }),
        // Event & Watcher Dual-Engine Tools (6)
        json!({
            "name": "telegram_get_recent_events",
            "description": "Instantly returns recent live Telegram events (new messages, reactions, edits) from the in-memory ring buffer without blocking. Useful for checking which account received a recent notification.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "accountId": {
                        "type": "string",
                        "description": "Optional account ID, phone, or username. If omitted, returns events across ALL connected accounts."
                    },
                    "chatId": {
                        "type": "string",
                        "description": "Optional chat ID to filter events."
                    },
                    "eventTypes": {
                        "type": "array",
                        "items": {
                            "type": "string",
                            "enum": ["new_message", "typing", "message_edited", "reaction", "message_deleted", "read", "read_history", "user_status", "all"]
                        },
                        "description": "Event types to return. Defaults to [\"new_message\"]."
                    },
                    "query": {
                        "type": "string",
                        "description": "Optional keyword to filter event message text or sender name (case-insensitive)."
                    },
                    "sinceEventId": {
                        "type": "number",
                        "description": "Optional event ID to only return events after this ID."
                    },
                    "limit": {
                        "type": "number",
                        "description": "Maximum number of recent events to return (default: 30, max: 200)."
                    }
                },
                "required": []
            }
        }),
        json!({
            "name": "telegram_wait_for_events",
            "description": "Waits for real-time live events (new messages, user typing, reactions) on a chat or account. Supports burst message debouncing (aggregating quick consecutive messages) and continuous typing simulation to keep the counterpart informed.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "chatId": {
                        "type": "string",
                        "description": "Target chat ID or username (e.g. \"123456789\" or \"-100...\"). Strongly recommended for 1:1 interactive dialogs."
                    },
                    "accountId": {
                        "type": "string",
                        "description": "Optional account ID, phone, or username. Defaults to active account."
                    },
                    "eventTypes": {
                        "type": "array",
                        "items": {
                            "type": "string",
                            "enum": ["new_message", "typing", "reaction", "all"]
                        },
                        "description": "Types of events to listen for. Defaults to [\"new_message\"]."
                    },
                    "timeoutSeconds": {
                        "type": "number",
                        "description": "Maximum seconds to wait before returning. Default 30, max 120."
                    },
                    "indicateTyping": {
                        "type": "boolean",
                        "description": "If true, automatically sends typing status to the chat periodically while waiting."
                    },
                    "sinceEventId": {
                        "type": "number",
                        "description": "Optional event ID to return unread events that arrived after this ID from the ring buffer without waiting."
                    },
                    "debounceBurstMs": {
                        "type": "number",
                        "description": "Optional merge window in ms for consecutive messages (e.g. 2500ms). Defaults to 2500ms."
                    }
                },
                "required": []
            }
        }),
        json!({
            "name": "telegram_create_watcher",
            "description": "Creates an asynchronous background watcher that captures matching messages/events into a dedicated ring buffer or automatically downloads media over a specified duration.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "name": {
                        "type": "string",
                        "description": "Descriptive name for the watcher (e.g., \"PDF Invoices Watcher\", \"Support Alerts\")."
                    },
                    "durationSeconds": {
                        "type": "number",
                        "description": "Duration in seconds for the watcher to remain active (e.g. 1800 for 30 min, max 7200). Default is 1800."
                    },
                    "filter": {
                        "type": "object",
                        "description": "Criteria to filter incoming Telegram events.",
                        "properties": {
                            "chatIds": {
                                "type": "array",
                                "items": { "type": "string" },
                                "description": "List of chat IDs to monitor."
                            },
                            "accountIds": {
                                "type": "array",
                                "items": { "type": "string" },
                                "description": "Optional list of account IDs to monitor."
                            },
                            "eventTypes": {
                                "type": "array",
                                "items": { "type": "string" },
                                "description": "Optional list of event types to capture."
                            },
                            "keywords": {
                                "type": "array",
                                "items": { "type": "string" },
                                "description": "Keywords to match in message text (case-insensitive)."
                            },
                            "regex": {
                                "type": "string",
                                "description": "Regular expression pattern to test against message text or caption."
                            },
                            "mediaTypes": {
                                "type": "array",
                                "items": { "type": "string" },
                                "description": "Media types to match: 'photo', 'video', 'document', 'audio', 'voice', 'sticker'."
                            },
                            "extensions": {
                                "type": "array",
                                "items": { "type": "string" },
                                "description": "File extensions to match (e.g. ['pdf', 'zip', 'docx'])."
                            }
                        }
                    },
                    "action": {
                        "type": "string",
                        "enum": ["buffer", "auto_download"],
                        "description": "Action to perform on matching events: 'buffer' stores events in feed, 'auto_download' additionally downloads attached files."
                    },
                    "downloadDir": {
                        "type": "string",
                        "description": "Optional directory to save downloaded media when action is \"auto_download\"."
                    }
                },
                "required": ["name"]
            }
        }),
        json!({
            "name": "telegram_get_watcher_feed",
            "description": "Retrieves captured events and downloaded files from an active or recent background watcher.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "watcherId": {
                        "type": "string",
                        "description": "The unique ID of the watcher returned by telegram_create_watcher."
                    },
                    "sinceCursor": {
                        "type": "number",
                        "description": "Optional cursor position to only retrieve items captured after this cursor."
                    },
                    "clearAfterRead": {
                        "type": "boolean",
                        "description": "If true, clears the returned items from the watcher buffer after reading."
                    }
                },
                "required": ["watcherId"]
            }
        }),
        json!({
            "name": "telegram_list_watchers",
            "description": "Lists all active and recent background event watchers with operational telemetry.",
            "inputSchema": {
                "type": "object",
                "properties": {},
                "required": []
            }
        }),
        json!({
            "name": "telegram_delete_watcher",
            "description": "Stops and removes an active or expired background event watcher.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "watcherId": {
                        "type": "string",
                        "description": "The unique ID of the watcher to delete."
                    }
                },
                "required": ["watcherId"]
            }
        }),
    ]
}

pub async fn dispatch_tool_call(
    pool: &Arc<MtprotoPool>,
    db: &Arc<SqliteDb>,
    event_bus: &Arc<McpEventBus>,
    config: &McpServerConfig,
    name: &str,
    args: Value,
) -> Result<Value, String> {
    match name {
        // Account Tools
        "telegram_list_accounts" => list_accounts_handler(pool, db),
        "telegram_switch_active_account" => switch_active_account_handler(pool, db, &args),

        // Messaging Tools
        "telegram_get_dialogs" => get_dialogs_handler(pool, db, &args).await,
        "telegram_get_chat_history" => get_chat_history_handler(pool, db, &args).await,
        "telegram_send_typing" => send_typing_handler(pool, db, &args).await,
        "telegram_send_message" => send_message_handler(pool, db, config, &args).await,
        "telegram_mark_as_read" => mark_as_read_handler(pool, db, &args).await,
        "telegram_send_media" => send_media_handler(pool, db, config, &args).await,
        "telegram_forward_messages" => forward_messages_handler(pool, db, config, &args).await,
        "telegram_send_reaction" => send_reaction_handler(pool, db, &args).await,
        "telegram_manage_message" => manage_message_handler(pool, db, config, &args).await,
        "telegram_create_poll" => create_poll_handler(pool, db, config, &args).await,

        // File & Peer Tools
        "telegram_resolve_peer" => resolve_peer_handler(pool, db, &args).await,
        "telegram_list_channel_media" => list_channel_media_handler(pool, db, &args).await,
        "telegram_download_file" => {
            download_file_impl(pool, db, config.default_download_dir.as_deref(), &args).await
        }

        // Search Tools
        "telegram_search_messages" => search_messages_handler(pool, db, &args).await,
        "telegram_search_contacts" => search_contacts_handler(pool, db, &args).await,
        "telegram_search_dialogs" => search_dialogs_handler(pool, db, &args).await,

        // Channel Tools
        "telegram_manage_channel" => manage_channel_handler(pool, db, &args).await,

        // Universal RPC Tools
        "telegram_discover_methods" => discover_methods_handler(&args),
        "telegram_invoke_raw_method" => invoke_raw_method_handler(pool, db, &args).await,

        // Event & Watcher Tools
        "telegram_get_recent_events" => get_recent_events_handler(pool, db, event_bus, &args),
        "telegram_wait_for_events" => wait_for_events_handler(pool, db, event_bus, &args).await,
        "telegram_create_watcher" => create_watcher_handler(event_bus, &args),
        "telegram_get_watcher_feed" => get_watcher_feed_handler(event_bus, &args),
        "telegram_list_watchers" => list_watchers_handler(event_bus),
        "telegram_delete_watcher" => delete_watcher_handler(event_bus, &args),

        other => Err(format!("Unrecognized MCP tool: {other}")),
    }
}

pub fn load_accounts(pool: &MtprotoPool, db: &SqliteDb) -> Vec<AccountInfo> {
    let mut accounts = config_repo::get_config(db)
        .map(|c| c.accounts)
        .unwrap_or_default();
    if accounts.is_empty() {
        accounts = config_repo::list_accounts(db).unwrap_or_default();
    }
    let live = pool.list_connected_accounts();
    for live_acc in live {
        if let Some(existing) = accounts.iter_mut().find(|a| a.id == live_acc.id) {
            *existing = live_acc;
        } else {
            accounts.push(live_acc);
        }
    }
    accounts
}

pub fn get_active_account_id(pool: &MtprotoPool, db: &SqliteDb) -> Option<String> {
    let accounts = load_accounts(pool, db);
    if accounts.is_empty() {
        return None;
    }

    if let Ok(guard) = active_account_lock().read() {
        if let Some(ref cur) = *guard {
            if accounts.iter().any(|a| a.id == *cur) {
                return Some(cur.clone());
            }
        }
    }

    let picked = accounts
        .iter()
        .find(|a| a.status == AccountStatus::Connected)
        .unwrap_or(&accounts[0])
        .id
        .clone();

    if let Ok(mut guard) = active_account_lock().write() {
        *guard = Some(picked.clone());
    }
    Some(picked)
}

pub fn resolve_account_id(
    pool: &MtprotoPool,
    db: &SqliteDb,
    account_id_or_identifier: Option<&str>,
) -> Result<String, String> {
    let accounts = load_accounts(pool, db);
    if accounts.is_empty() {
        return Err(
            "No Telegram accounts configured or logged in. Please connect an account first in Guidegram."
                .to_string(),
        );
    }

    if let Some(raw_ident) = account_id_or_identifier {
        let raw = raw_ident.trim();
        if !raw.is_empty() {
            let clean_username = raw.trim_start_matches('@').to_lowercase();
            let raw_no_plus = raw.trim_start_matches('+');

            if let Some(matched) = accounts.iter().find(|a| {
                a.id == raw
                    || a.phone == raw
                    || (!raw_no_plus.is_empty() && a.phone.trim_start_matches('+') == raw_no_plus)
                    || a.username
                        .as_deref()
                        .is_some_and(|u| u.to_lowercase() == clean_username)
            }) {
                return Ok(matched.id.clone());
            }

            let lower = raw.to_lowercase();
            let name_matches: Vec<&AccountInfo> = accounts
                .iter()
                .filter(|a| {
                    let full = format!(
                        "{} {}",
                        a.first_name,
                        a.last_name.as_deref().unwrap_or("")
                    )
                    .trim()
                    .to_lowercase();
                    full == lower || a.first_name.to_lowercase() == lower
                })
                .collect();
            if name_matches.len() == 1 {
                return Ok(name_matches[0].id.clone());
            }

            let available: Vec<String> = accounts
                .iter()
                .map(|a| {
                    let name = if a.first_name.is_empty() {
                        "User"
                    } else {
                        &a.first_name
                    };
                    format!("{name} (ID: {}, Phone: {})", a.id, a.phone)
                })
                .collect();
            return Err(format!(
                "Account not found for identifier '{raw}'. Available accounts: {}",
                available.join("; ")
            ));
        }
    }

    get_active_account_id(pool, db)
        .ok_or_else(|| "No active or connected Telegram account available.".to_string())
}

fn check_chat_whitelist(chat_id: &str, config: &McpServerConfig) -> Result<(), String> {
    if let Some(ref allowed_list) = config.allowed_chat_ids {
        if !allowed_list.is_empty() {
            let raw_id = chat_id.trim();
            let raw_stripped = raw_id.strip_prefix("-100").unwrap_or(raw_id);
            let is_allowed = allowed_list.iter().any(|allowed| {
                let trimmed = allowed.trim();
                let allowed_stripped = trimmed.strip_prefix("-100").unwrap_or(trimmed);
                trimmed == raw_id || allowed_stripped == raw_stripped
            });
            if !is_allowed {
                return Err(format!(
                    "Chat ID '{raw_id}' is not in the allowed MCP whitelist. Configured allowed chats: {}",
                    allowed_list.join(", ")
                ));
            }
        }
    }
    Ok(())
}

fn format_telegram_error(err: &str) -> String {
    if let Some(pos) = err.find("FLOOD_WAIT_") {
        let digits: String = err[pos + 11..]
            .chars()
            .take_while(|c| c.is_ascii_digit())
            .collect();
        let secs = if digits.is_empty() { "several" } else { &digits };
        return format!(
            "Telegram rate limit hit: FLOOD_WAIT_{secs}. Telegram requires waiting {secs} seconds before repeating this action."
        );
    }
    if err.contains("PEER_ID_INVALID") || err.contains("CHANNEL_INVALID") {
        return format!(
            "Telegram error: Invalid chat or peer ID ({err}). Make sure the bot or user has interacted with or joined this chat."
        );
    }
    if err.contains("USER_BANNED_IN_CHANNEL") || err.contains("CHAT_WRITE_FORBIDDEN") {
        return format!(
            "Telegram permission error: Sending messages is forbidden or restricted in this chat ({err})."
        );
    }
    err.to_string()
}

fn arg_str(args: &Value, key: &str) -> Option<String> {
    args.get(key).and_then(|v| match v {
        Value::String(s) => Some(s.clone()),
        Value::Number(n) => Some(n.to_string()),
        _ => None,
    })
}

fn arg_i64(args: &Value, key: &str) -> Option<i64> {
    args.get(key).and_then(|v| match v {
        Value::Number(n) => n.as_i64(),
        Value::String(s) => s.trim().parse::<i64>().ok(),
        _ => None,
    })
}

fn arg_u64(args: &Value, key: &str) -> Option<u64> {
    args.get(key).and_then(|v| match v {
        Value::Number(n) => n.as_u64(),
        Value::String(s) => s.trim().parse::<u64>().ok(),
        _ => None,
    })
}

fn arg_bool(args: &Value, key: &str) -> Option<bool> {
    args.get(key).and_then(|v| v.as_bool())
}

fn compute_account_unread_stats(db: &SqliteDb, acc: &AccountInfo) -> (i32, usize) {
    let mut cached_unread_total = 0i32;
    let mut unread_chats_count = 0usize;
    if let Ok(cached) = dialogs_repo::get_cached_dialogs(db, &acc.id, None) {
        for d in cached {
            if d.unread_count > 0 {
                unread_chats_count += 1;
                if !d.is_muted.unwrap_or(false) {
                    cached_unread_total = cached_unread_total.saturating_add(d.unread_count);
                }
            }
        }
    }
    let unread_total = if acc.unread_total > 0 {
        acc.unread_total
    } else {
        cached_unread_total
    };
    (unread_total, unread_chats_count)
}

fn map_account_summary(acc: &AccountInfo, unread_total: i32, unread_chats_count: Option<usize>, is_active: bool) -> Value {
    let mut map = Map::new();
    map.insert("id".to_string(), json!(acc.id));
    map.insert("phone".to_string(), json!(acc.phone));
    map.insert("firstName".to_string(), json!(acc.first_name));
    if let Some(ref ln) = acc.last_name {
        map.insert("lastName".to_string(), json!(ln));
    }
    if let Some(ref un) = acc.username {
        map.insert("username".to_string(), json!(un));
    }
    map.insert("status".to_string(), json!(acc.status));
    map.insert("unreadTotal".to_string(), json!(unread_total));
    if let Some(ucc) = unread_chats_count {
        map.insert("unreadChatsCount".to_string(), json!(ucc));
    }
    if let Some(p) = acc.is_premium {
        map.insert("isPremium".to_string(), json!(p));
    }
    if let Some(b) = acc.is_bot {
        map.insert("isBot".to_string(), json!(b));
    }
    map.insert("isActive".to_string(), json!(is_active));
    Value::Object(map)
}

fn list_accounts_handler(pool: &MtprotoPool, db: &SqliteDb) -> Result<Value, String> {
    let accounts = load_accounts(pool, db);
    let active_id = get_active_account_id(pool, db);

    let mapped: Vec<Value> = accounts
        .iter()
        .map(|acc| {
            let (unread_total, unread_chats_count) = compute_account_unread_stats(db, acc);
            let is_active = active_id.as_deref() == Some(acc.id.as_str());
            map_account_summary(acc, unread_total, Some(unread_chats_count), is_active)
        })
        .collect();

    Ok(json!({
        "accounts": mapped,
        "activeAccountId": active_id,
    }))
}

fn switch_active_account_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let current = active_account_lock()
        .read()
        .ok()
        .and_then(|g| g.clone())
        .unwrap_or_default();

    let Some(raw_id) = arg_str(args, "accountId") else {
        return Ok(json!({
            "success": false,
            "activeAccountId": current,
            "error": "accountId argument is required.",
        }));
    };

    let raw_trimmed = raw_id.trim();
    if raw_trimmed.is_empty() {
        return Ok(json!({
            "success": false,
            "activeAccountId": current,
            "error": "accountId argument is required.",
        }));
    }

    let accounts = load_accounts(pool, db);
    let clean_username = raw_trimmed.trim_start_matches('@').to_lowercase();
    let raw_no_plus = raw_trimmed.trim_start_matches('+');

    let target = accounts.iter().find(|a| {
        a.id == raw_trimmed
            || a.phone == raw_trimmed
            || (!raw_no_plus.is_empty() && a.phone.trim_start_matches('+') == raw_no_plus)
            || a.username
                .as_deref()
                .is_some_and(|u| u.to_lowercase() == clean_username)
    });

    let Some(target_acc) = target else {
        let available: Vec<String> = accounts
            .iter()
            .map(|a| {
                let name = if a.first_name.is_empty() {
                    "User"
                } else {
                    &a.first_name
                };
                format!("{name} (ID: {}, Phone: {})", a.id, a.phone)
            })
            .collect();
        return Ok(json!({
            "success": false,
            "activeAccountId": current,
            "error": format!(
                "Account not found with identifier '{raw_trimmed}'. Available accounts: {}",
                available.join(", ")
            ),
        }));
    };

    if let Ok(mut guard) = active_account_lock().write() {
        *guard = Some(target_acc.id.clone());
    }

    Ok(json!({
        "success": true,
        "activeAccountId": target_acc.id,
        "account": map_account_summary(target_acc, target_acc.unread_total, None, true),
    }))
}

fn target_accounts_for_fanout(
    pool: &MtprotoPool,
    db: &SqliteDb,
    account_id: Option<&str>,
    all_accounts: bool,
) -> Result<Vec<String>, String> {
    if all_accounts && account_id.is_none_or(|s| s.trim().is_empty()) {
        let mut ids: Vec<String> = load_accounts(pool, db)
            .into_iter()
            .filter(|a| a.status == AccountStatus::Connected && !a.is_bot.unwrap_or(false))
            .map(|a| a.id)
            .collect();
        if ids.is_empty() {
            ids.push(resolve_account_id(pool, db, None)?);
        }
        return Ok(ids);
    }
    Ok(vec![resolve_account_id(pool, db, account_id)?])
}

fn map_dialog_summary(acc_id: &str, d: &DialogItem) -> Value {
    json!({
        "accountId": acc_id,
        "chatId": d.id,
        "title": if d.title.is_empty() { "Unknown Chat" } else { &d.title },
        "unreadCount": d.unread_count,
        "isUser": d.is_user,
        "isGroup": d.is_group,
        "isChannel": d.is_channel,
        "isBot": d.is_bot,
        "isMuted": d.is_muted.unwrap_or(false),
        "lastMessageText": d.last_message_text.as_deref().unwrap_or(""),
        "lastMessageDate": d.last_message_date,
        "lastMessageId": d.last_message_id,
        "lastMessageIsOutgoing": d.last_message_is_outgoing,
        "username": d.username,
    })
}

async fn get_dialogs_handler(
    pool: &Arc<MtprotoPool>,
    db: &Arc<SqliteDb>,
    args: &Value,
) -> Result<Value, String> {
    let limit = arg_u64(args, "limit").unwrap_or(30).clamp(1, 100) as usize;
    let filter = arg_str(args, "filter").unwrap_or_else(|| "all".to_string());
    let search = arg_str(args, "search")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let all_accounts = arg_bool(args, "allAccounts").unwrap_or(false);
    let account_id_arg = arg_str(args, "accountId");

    let has_filter_or_search = filter != "all" || search.is_some();
    let fetch_limit = if has_filter_or_search {
        (limit * 4).max(150)
    } else {
        (limit * 2).max(40)
    };

    let target_ids = target_accounts_for_fanout(
        pool,
        db,
        account_id_arg.as_deref(),
        all_accounts,
    )?;

    let futs = target_ids.iter().map(|acc_id| {
        let pool = Arc::clone(pool);
        let db = Arc::clone(db);
        let acc_id = acc_id.clone();
        async move {
            let mut list = match dialogs::get_dialogs(&pool, &acc_id, Some(fetch_limit), 0, 0, None).await {
                Ok(v) if !v.is_empty() => v,
                _ => dialogs_repo::get_cached_dialogs(&db, &acc_id, Some(fetch_limit)).unwrap_or_default(),
            };
            if list.is_empty() {
                list = dialogs_repo::get_cached_dialogs(&db, &acc_id, Some(fetch_limit)).unwrap_or_default();
            }
            (acc_id, list)
        }
    });

    let results = join_all(futs).await;
    let mut collected: Vec<(i64, Value)> = Vec::new();

    for (acc_id, list) in results {
        for d in list {
            let pass_filter = match filter.as_str() {
                "unread" => d.unread_count > 0,
                "users" => d.is_user,
                "groups" => d.is_group,
                "channels" => d.is_channel,
                _ => true,
            };
            if !pass_filter {
                continue;
            }
            if let Some(ref q) = search {
                let ql = q.to_lowercase();
                let title_hit = d.title.to_lowercase().contains(&ql);
                let user_hit = d
                    .username
                    .as_deref()
                    .is_some_and(|u| u.to_lowercase().contains(&ql));
                let id_hit = d.id.contains(&ql);
                if !title_hit && !user_hit && !id_hit {
                    continue;
                }
            }
            let sort_ts = d.last_message_date.unwrap_or(0);
            collected.push((sort_ts, map_dialog_summary(&acc_id, &d)));
        }
    }

    collected.sort_by(|a, b| b.0.cmp(&a.0));
    let sliced: Vec<Value> = collected.into_iter().take(limit).map(|(_, v)| v).collect();

    Ok(json!({
        "dialogs": sliced,
        "totalCount": sliced.len(),
        "accountId": if all_accounts && account_id_arg.is_none() { "all".to_string() } else { target_ids[0].clone() },
    }))
}

fn map_message_summary(m: &MessageItem, chat_id: &str, account_id: Option<&str>) -> Value {
    let mut map = Map::new();
    if let Some(acc) = account_id {
        map.insert("accountId".to_string(), json!(acc));
    }
    map.insert("id".to_string(), json!(m.id));
    map.insert("chatId".to_string(), json!(chat_id));
    if let Some(ref sid) = m.sender_id {
        map.insert("senderId".to_string(), json!(sid));
    }
    let sender_name = if let Some(ref sn) = m.sender_name {
        Some(sn.clone())
    } else if m.is_outgoing {
        Some("You".to_string())
    } else {
        None
    };
    if let Some(sn) = sender_name {
        map.insert("senderName".to_string(), json!(sn));
    }
    map.insert("text".to_string(), json!(m.text));
    map.insert("date".to_string(), json!(m.date));
    map.insert("isOutgoing".to_string(), json!(m.is_outgoing));
    if let Some(ref mt) = m.media_type {
        map.insert("mediaType".to_string(), json!(mt));
    }
    if let Some(ref mf) = m.media_file_name {
        map.insert("mediaFileName".to_string(), json!(mf));
    }
    if let Some(ms) = m.media_file_size {
        map.insert("mediaFileSize".to_string(), json!(ms));
    }
    if let Some(rid) = m.reply_to_msg_id {
        map.insert("replyToMsgId".to_string(), json!(rid));
    }
    Value::Object(map)
}

async fn get_chat_history_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    let limit = arg_u64(args, "limit").unwrap_or(20).clamp(1, 100) as usize;
    let offset_id = arg_i64(args, "offsetId").unwrap_or(0) as i32;

    let raw_messages = get_messages(pool, &acc_id, &chat_id, Some(limit), offset_id, 0, None)
        .await
        .map_err(|e| format!("Failed to get chat history for {chat_id}: {}", format_telegram_error(&e)))?;

    let summaries: Vec<Value> = raw_messages
        .iter()
        .map(|m| map_message_summary(m, &chat_id, None))
        .collect();

    Ok(json!({
        "messages": summaries,
        "chatId": chat_id,
        "accountId": acc_id,
    }))
}

async fn send_typing_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    let status = arg_str(args, "status").unwrap_or_else(|| "typing".to_string());

    let ok = send_typing(pool, &acc_id, &chat_id, &status).await.unwrap_or(false);
    Ok(json!({
        "success": ok,
        "chatId": chat_id,
        "status": status,
    }))
}

async fn send_message_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    config: &McpServerConfig,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    let text = arg_str(args, "text").unwrap_or_default();
    if text.trim().is_empty() {
        return Err("Message text cannot be empty.".to_string());
    }

    check_chat_whitelist(&chat_id, config)?;

    let reply_to_msg_id = arg_i64(args, "replyToMsgId").map(|v| v as i32);
    let opts = SendMessageOptions {
        reply_to_msg_id,
        ..Default::default()
    };

    match send_message(pool, &acc_id, &chat_id, &text, Some(opts)).await {
        Ok(item) => Ok(json!({
            "success": true,
            "messageId": item.id,
            "chatId": chat_id,
            "date": item.date,
            "text": text,
        })),
        Err(e) => Ok(json!({
            "success": false,
            "chatId": chat_id,
            "text": text,
            "error": format_telegram_error(&e),
        })),
    }
}

async fn mark_as_read_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    let max_id = arg_i64(args, "maxId").map(|v| v as i32);

    let success = mark_as_read(pool, &acc_id, &chat_id, max_id, None).await.is_ok();
    Ok(json!({
        "success": success,
        "chatId": chat_id,
        "maxId": max_id,
    }))
}

async fn send_media_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    config: &McpServerConfig,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    check_chat_whitelist(&chat_id, config)?;

    let file_path = arg_str(args, "filePath")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "filePath argument is required to send media.".to_string())?;

    let opts = SendMediaOptions {
        file_path: file_path.clone(),
        media_type: arg_str(args, "mediaType"),
        caption: arg_str(args, "caption"),
        reply_to_msg_id: arg_i64(args, "replyToMsgId").map(|v| v as i32),
        silent: arg_bool(args, "silent"),
        ..Default::default()
    };

    match send_media(pool, &acc_id, &chat_id, opts).await {
        Ok(item) => Ok(json!({
            "success": true,
            "messageId": item.id,
            "chatId": chat_id,
            "filePath": file_path,
        })),
        Err(e) => Ok(json!({
            "success": false,
            "chatId": chat_id,
            "filePath": file_path,
            "error": format_telegram_error(&e),
        })),
    }
}

async fn forward_messages_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    config: &McpServerConfig,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let from_chat_id = arg_str(args, "fromChatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "fromChatId is required.".to_string())?;
    let to_chat_id = arg_str(args, "toChatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "toChatId is required.".to_string())?;

    check_chat_whitelist(&to_chat_id, config)?;

    let message_ids: Vec<i32> = args
        .get("messageIds")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_i64().and_then(|n| i32::try_from(n).ok()))
                .collect()
        })
        .unwrap_or_default();

    if message_ids.is_empty() {
        return Err("messageIds array cannot be empty.".to_string());
    }

    let opts = ForwardOptions {
        silent: arg_bool(args, "silent"),
        without_quote: arg_bool(args, "dropAuthor"),
        ..Default::default()
    };

    match forward_messages(
        pool,
        &acc_id,
        &from_chat_id,
        std::slice::from_ref(&to_chat_id),
        &message_ids,
        Some(opts),
    )
    .await
    {
        Ok(_) => Ok(json!({
            "success": true,
            "fromChatId": from_chat_id,
            "toChatId": to_chat_id,
            "count": message_ids.len(),
        })),
        Err(e) => Ok(json!({
            "success": false,
            "fromChatId": from_chat_id,
            "toChatId": to_chat_id,
            "count": 0,
            "error": format_telegram_error(&e),
        })),
    }
}

async fn send_reaction_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    let message_id = arg_i64(args, "messageId")
        .and_then(|v| i32::try_from(v).ok())
        .ok_or_else(|| "messageId is required.".to_string())?;
    let reaction = arg_str(args, "reaction")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Reaction emoji or custom emoji ID cannot be empty.".to_string())?;
    let big = arg_bool(args, "big").unwrap_or(false);

    let input = if reaction.parse::<i64>().is_ok() {
        ReactionInput {
            emoji: None,
            custom_emoji_id: Some(reaction.clone()),
        }
    } else {
        ReactionInput {
            emoji: Some(reaction.clone()),
            custom_emoji_id: None,
        }
    };

    match send_reaction(pool, &acc_id, &chat_id, message_id, &[input], big, true).await {
        Ok(ok) => Ok(json!({
            "success": ok,
            "chatId": chat_id,
            "messageId": message_id,
            "reaction": reaction,
        })),
        Err(e) => Ok(json!({
            "success": false,
            "chatId": chat_id,
            "messageId": message_id,
            "reaction": reaction,
            "error": format_telegram_error(&e),
        })),
    }
}

async fn manage_message_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    config: &McpServerConfig,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    let message_id = arg_i64(args, "messageId")
        .and_then(|v| i32::try_from(v).ok())
        .ok_or_else(|| "messageId is required.".to_string())?;
    let action = arg_str(args, "action")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "action is required.".to_string())?;

    check_chat_whitelist(&chat_id, config)?;

    let res = match action.as_str() {
        "edit" => {
            let text = arg_str(args, "text")
                .filter(|s| !s.trim().is_empty())
                .ok_or_else(|| "text is required for edit action.".to_string())?;
            edit_message(pool, &acc_id, &chat_id, message_id, &text, None)
                .await
                .map(|_| ())
        }
        "pin" => {
            let notify = arg_bool(args, "notify").unwrap_or(true);
            let both_sides = arg_bool(args, "bothSides").unwrap_or(false);
            pin_message(pool, &acc_id, &chat_id, message_id, notify, both_sides)
                .await
                .map(|_| ())
        }
        "unpin" => unpin_message(pool, &acc_id, &chat_id, message_id)
            .await
            .map(|_| ()),
        "delete" => {
            let both_sides = arg_bool(args, "bothSides").unwrap_or(true);
            delete_messages(pool, &acc_id, &chat_id, &[message_id], both_sides)
                .await
                .map(|_| ())
        }
        other => {
            return Err(format!(
                "Unsupported action '{other}'. Must be 'edit', 'pin', 'unpin', or 'delete'."
            ))
        }
    };

    match res {
        Ok(()) => Ok(json!({
            "success": true,
            "chatId": chat_id,
            "messageId": message_id,
            "action": action,
        })),
        Err(e) => Ok(json!({
            "success": false,
            "chatId": chat_id,
            "messageId": message_id,
            "action": action,
            "error": format_telegram_error(&e),
        })),
    }
}

async fn create_poll_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    config: &McpServerConfig,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    check_chat_whitelist(&chat_id, config)?;

    let question = arg_str(args, "question")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "question cannot be empty.".to_string())?;

    let options: Vec<String> = args
        .get("options")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str().map(|s| s.trim().to_string()))
                .filter(|s| !s.is_empty())
                .collect()
        })
        .unwrap_or_default();

    if options.len() < 2 {
        return Err("A poll requires at least 2 options.".to_string());
    }

    let opts = CreatePollOptions {
        multiple_choice: Some(arg_bool(args, "multipleChoice").unwrap_or(false)),
        quiz: Some(arg_bool(args, "isQuiz").unwrap_or(false)),
        correct_option_index: arg_i64(args, "correctOptionId").map(|v| v as i32),
        solution: None,
        anonymous: Some(arg_bool(args, "isAnonymous").unwrap_or(true)),
    };

    match create_poll(pool, &acc_id, &chat_id, &question, &options, Some(opts)).await {
        Ok(ok) => Ok(json!({
            "success": ok,
            "chatId": chat_id,
            "question": question,
        })),
        Err(e) => Ok(json!({
            "success": false,
            "chatId": chat_id,
            "question": question,
            "error": format_telegram_error(&e),
        })),
    }
}

async fn resolve_peer_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let raw_target = arg_str(args, "target")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "target is required for resolving peer.".to_string())?;

    // Stage 1: 'me' / 'self'
    if raw_target.eq_ignore_ascii_case("me") || raw_target.eq_ignore_ascii_case("self") {
        let accounts = load_accounts(pool, db);
        let acc = accounts.iter().find(|a| a.id == acc_id);
        let title = acc
            .map(|a| {
                format!("{} {}", a.first_name, a.last_name.as_deref().unwrap_or(""))
                    .trim()
                    .to_string()
            })
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "Me".to_string());
        return Ok(json!({
            "peer": {
                "id": acc_id,
                "title": title,
                "type": "user",
                "username": acc.and_then(|a| a.username.clone()),
            },
            "accountId": acc_id,
        }));
    }

    // Stage 2: Username / t.me link
    let is_numeric = raw_target.parse::<i64>().is_ok();
    if !is_numeric && (raw_target.starts_with('@') || raw_target.contains("t.me/") || raw_target.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')) {
        if let Ok(dlg) = users::resolve_username(pool, &acc_id, &raw_target, None).await {
            let ptype = if dlg.is_channel {
                "channel"
            } else if dlg.is_group {
                "group"
            } else if dlg.is_user {
                "user"
            } else {
                "unknown"
            };
            return Ok(json!({
                "peer": {
                    "id": dlg.id,
                    "title": dlg.title,
                    "type": ptype,
                    "username": dlg.username,
                    "accessHash": dlg.access_hash,
                },
                "accountId": acc_id,
            }));
        }
    }

    // Stage 3: Direct peer details via numeric ID or resolved peer
    if is_numeric {
        if let Ok(details) = users::get_chat_details(pool, &acc_id, &raw_target).await {
            let ptype = if details.is_channel {
                "channel"
            } else if details.is_group {
                "group"
            } else if details.is_user {
                "user"
            } else {
                "unknown"
            };
            return Ok(json!({
                "peer": {
                    "id": details.id,
                    "title": details.title,
                    "type": ptype,
                    "username": details.username,
                    "membersCount": details.members_count,
                    "about": details.about,
                },
                "accountId": acc_id,
            }));
        }
    }

    // Stage 4: Phone number resolution
    let clean_phone: String = raw_target
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '-')
        .collect();
    let phone_digits = clean_phone.trim_start_matches('+');
    if (8..=16).contains(&phone_digits.len()) && phone_digits.chars().all(|c| c.is_ascii_digit()) {
        if let Ok(client) = pool.get_connected_client(&acc_id) {
            if let Ok(tl::enums::contacts::ResolvedPeer::Peer(rp)) = client
                .invoke(&tl::functions::contacts::ResolvePhone {
                    phone: clean_phone.clone(),
                })
                .await
            {
                let lookup = TlPeerLookup::from_vecs(rp.users.clone(), rp.chats.clone());
                pool.cache_tl_peers(&acc_id, &lookup).await;
                let pid = peer_id_from_tl_peer(&rp.peer);
                if let tl::enums::Peer::User(u) = rp.peer {
                    if let Some(usr) = lookup.users.get(&u.user_id) {
                        return Ok(json!({
                            "peer": {
                                "id": pid,
                                "title": format_user_name(usr),
                                "type": "user",
                                "username": usr.username,
                                "accessHash": usr.access_hash.map(|h| h.to_string()),
                            },
                            "accountId": acc_id,
                        }));
                    }
                }
            }
        }
    }

    // Stage 5: Persian & fuzzy matching across cached dialogs and contacts
    let cached_dialogs = dialogs_repo::get_cached_dialogs(db, &acc_id, Some(500)).unwrap_or_default();
    let mut best_dialog: Option<(DialogItem, f64)> = None;
    for d in cached_dialogs {
        let (_, score) = fuzzy_token_match_impl(&raw_target, &d.title);
        if best_dialog.as_ref().is_none_or(|(_, s)| score > *s) {
            best_dialog = Some((d, score));
        }
    }

    let contact_list = match contacts::get_contacts(pool, &acc_id).await {
        Ok(c) => c,
        Err(_) => dialogs_repo::get_cached_contacts(db, &acc_id).unwrap_or_default(),
    };
    let mut best_contact: Option<(crate::models::ContactItem, f64)> = None;
    for c in contact_list {
        let full = format!("{} {}", c.first_name, c.last_name.as_deref().unwrap_or(""))
            .trim()
            .to_string();
        let (_, score) = fuzzy_token_match_impl(&raw_target, &full);
        if best_contact.as_ref().is_none_or(|(_, s)| score > *s) {
            best_contact = Some((c, score));
        }
    }

    let d_score = best_dialog.as_ref().map(|(_, s)| *s).unwrap_or(0.0);
    let c_score = best_contact.as_ref().map(|(_, s)| *s).unwrap_or(0.0);

    if d_score >= 0.55 && d_score >= c_score {
        if let Some((d, _)) = best_dialog {
            let ptype = if d.is_channel {
                "channel"
            } else if d.is_group {
                "group"
            } else if d.is_user {
                "user"
            } else {
                "unknown"
            };
            return Ok(json!({
                "peer": {
                    "id": d.id,
                    "title": d.title,
                    "type": ptype,
                    "username": d.username,
                    "accessHash": d.access_hash,
                },
                "accountId": acc_id,
            }));
        }
    }

    if c_score >= 0.55 {
        if let Some((c, _)) = best_contact {
            let full = format!("{} {}", c.first_name, c.last_name.as_deref().unwrap_or(""))
                .trim()
                .to_string();
            return Ok(json!({
                "peer": {
                    "id": c.id,
                    "title": if full.is_empty() { raw_target } else { full },
                    "type": "user",
                    "username": c.username,
                },
                "accountId": acc_id,
            }));
        }
    }

    Err(format!(
        "Failed to resolve peer '{raw_target}'. No matching user, username, phone, contact, or chat dialog found."
    ))
}

async fn list_channel_media_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    let limit = arg_u64(args, "limit").unwrap_or(30).clamp(1, 100) as usize;
    let offset_id = arg_i64(args, "offsetId").unwrap_or(0) as i32;

    let raw_filter = arg_str(args, "filterType")
        .unwrap_or_default()
        .to_lowercase();
    let req_filter = match raw_filter.as_str() {
        "photo" | "video" | "media" => "media",
        "audio" => "audio",
        "voice" | "round_video" => "voice",
        _ => "files",
    };

    let res = get_shared_media(pool, &acc_id, &chat_id, req_filter, offset_id, limit)
        .await
        .map_err(|e| format!("Failed to list shared media for chat {chat_id}: {e}"))?;

    let cached_senders: std::collections::HashMap<i32, String> =
        messages_repo::get_cached_messages(db, &acc_id, &chat_id, None, 250)
            .unwrap_or_default()
            .into_iter()
            .filter_map(|msg| msg.sender_name.filter(|s| !s.trim().is_empty()).map(|s| (msg.id, s)))
            .collect();
    let cached_contacts = dialogs_repo::get_cached_contacts(db, &acc_id).unwrap_or_default();

    let ext_filters: Vec<String> = args
        .get("extensionFilter")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str())
                .map(|s| {
                    let lc = s.trim().to_lowercase();
                    if lc.starts_with('.') {
                        lc
                    } else {
                        format!(".{lc}")
                    }
                })
                .collect()
        })
        .unwrap_or_default();

    let min_bytes = arg_u64(args, "minSizeBytes");
    let max_bytes = arg_u64(args, "maxSizeBytes");

    let items: Vec<Value> = res
        .items
        .into_iter()
        .filter(|item| {
            if !ext_filters.is_empty() {
                let Some(ref fname) = item.file_name else {
                    return false;
                };
                let ext = Path::new(fname)
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|e| format!(".{}", e.to_lowercase()))
                    .unwrap_or_default();
                if !ext_filters.contains(&ext) {
                    return false;
                }
            }
            if let Some(min_b) = min_bytes {
                if item.file_size.unwrap_or(0) < min_b {
                    return false;
                }
            }
            if let Some(max_b) = max_bytes {
                if item.file_size.unwrap_or(0) > max_b {
                    return false;
                }
            }
            true
        })
        .map(|m| {
            let sender_name = cached_senders
                .get(&m.id)
                .cloned()
                .or_else(|| resolve_sender_name_from_raw(pool, &cached_contacts, &acc_id, &chat_id, m.id))
                .or_else(|| m.performer.clone().filter(|s| !s.trim().is_empty()));
            let mut obj = json!({
                "messageId": m.id,
                "mediaType": m.item_type,
                "mediaFileName": m.file_name,
                "mediaFileSize": m.file_size,
                "date": m.date,
                "caption": m.caption,
            });
            if let Some(sn) = sender_name {
                if let Some(map) = obj.as_object_mut() {
                    map.insert("senderName".to_string(), Value::String(sn));
                }
            }
            obj
        })
        .collect();

    Ok(json!({
        "items": items,
        "totalCount": if res.total_count > 0 { res.total_count } else { items.len() as i32 },
        "nextOffsetId": res.next_offset_id,
        "hasMore": res.has_more,
    }))
}

pub(crate) async fn download_file_impl(
    pool: &MtprotoPool,
    db: &SqliteDb,
    default_download_dir: Option<&str>,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "chatId is required.".to_string())?;
    let message_id = arg_i64(args, "messageId")
        .and_then(|v| i32::try_from(v).ok())
        .ok_or_else(|| "messageId is required.".to_string())?;
    let target_file_name = arg_str(args, "targetFileName")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let res = download_file_inner(
        pool,
        &acc_id,
        &chat_id,
        message_id,
        arg_str(args, "targetDirectory").as_deref(),
        default_download_dir,
        target_file_name.as_deref(),
    )
    .await;

    match res {
        Ok((dest_path, file_size, final_name)) => Ok(json!({
            "success": true,
            "messageId": message_id,
            "chatId": chat_id,
            "filePath": dest_path.to_string_lossy().to_string(),
            "fileSize": file_size,
            "fileName": final_name,
        })),
        Err(e) => Ok(json!({
            "success": false,
            "messageId": message_id,
            "chatId": chat_id,
            "filePath": "",
            "fileSize": 0,
            "fileName": target_file_name.unwrap_or_default(),
            "error": e,
        })),
    }
}

async fn download_file_inner(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    target_directory: Option<&str>,
    default_download_dir: Option<&str>,
    target_file_name: Option<&str>,
) -> Result<(PathBuf, u64, String), String> {
    let dest_dir = target_directory
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| default_download_dir.map(str::trim).filter(|s| !s.is_empty()))
        .map(PathBuf::from)
        .unwrap_or_else(|| pool.paths.downloads_dir.clone());

    tokio::fs::create_dir_all(&dest_dir)
        .await
        .map_err(|e| format!("Failed to create destination dir {}: {e}", dest_dir.display()))?;

    let media_url = download_media(pool, account_id, chat_id, message_id, false)
        .await?
        .ok_or_else(|| {
            format!("Failed to download media for message {message_id}. Message may not contain media or permission is denied.")
        })?;

    let source_path = resolve_cached_media_path(pool, account_id, chat_id, message_id, &media_url)
        .ok_or_else(|| format!("Cached media file not found on disk after download. Result: {media_url}"))?;

    let raw_file_name = target_file_name
        .map(str::to_string)
        .or_else(|| extract_original_doc_filename(pool, account_id, chat_id, message_id))
        .or_else(|| {
            source_path
                .file_name()
                .and_then(|n| n.to_str())
                .map(str::to_string)
        })
        .unwrap_or_else(|| format!("file_{message_id}.bin"));

    let safe_name = StorageGuardrails::sanitize_filename(&raw_file_name, "file.bin");
    let destination_path = StorageGuardrails::resolve_safe_path(&dest_dir, &safe_name)?;

    tokio::fs::copy(&source_path, &destination_path)
        .await
        .map_err(|e| format!("Failed copying downloaded file to {}: {e}", destination_path.display()))?;

    let file_size = tokio::fs::metadata(&destination_path)
        .await
        .map(|m| m.len())
        .unwrap_or(0);

    Ok((destination_path, file_size, safe_name))
}

fn resolve_sender_name_from_raw(
    pool: &MtprotoPool,
    cached_contacts: &[crate::models::ContactItem],
    account_id: &str,
    chat_id: &str,
    msg_id: i32,
) -> Option<String> {
    let raw = pool.get_cached_raw_message(account_id, chat_id, msg_id)?;
    let from_id = match raw {
        tl::enums::Message::Message(m) => m.from_id.map(|p| peer_id_from_tl_peer(&p)),
        tl::enums::Message::Service(s) => s.from_id.map(|p| peer_id_from_tl_peer(&p)),
        tl::enums::Message::Empty(_) => None,
    }?;
    if let Some(c) = cached_contacts.iter().find(|c| c.id == from_id) {
        let name = format!("{} {}", c.first_name, c.last_name.as_deref().unwrap_or(""))
            .trim()
            .to_string();
        if !name.is_empty() {
            return Some(name);
        }
        if let Some(ref un) = c.username {
            return Some(format!("@{un}"));
        }
    }
    if from_id == account_id {
        if let Some(acc) = pool.get_account_info(account_id) {
            let name = format!("{} {}", acc.first_name, acc.last_name.as_deref().unwrap_or(""))
                .trim()
                .to_string();
            if !name.is_empty() {
                return Some(name);
            }
        }
    }
    None
}

fn resolve_cached_media_path(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    media_url: &str,
) -> Option<PathBuf> {
    if media_url.starts_with("guidegram-media://")
        || media_url.starts_with("http://guidegram-media.localhost")
        || media_url.starts_with("https://guidegram-media.localhost")
    {
        if let Ok(p) = crate::media::protocol::resolve_media_url_to_path(media_url) {
            if p.is_file() && std::fs::metadata(&p).is_ok_and(|m| m.len() > 0) {
                return Some(p);
            }
        }
    }

    let cache_key = format!("{account_id}_{chat_id}_{message_id}");
    let exts = [".mp4", ".jpg", ".png", ".webp", ".ogg", ".pdf", ".zip", ".bin", ""];
    for ext in exts {
        for prefix in [format!("media_{cache_key}{ext}"), format!("{cache_key}{ext}")] {
            let p = pool.paths.media_cache_dir.join(prefix);
            if p.is_file() && std::fs::metadata(&p).is_ok_and(|m| m.len() > 0) {
                return Some(p);
            }
        }
    }
    None
}

fn extract_original_doc_filename(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
) -> Option<String> {
    let raw = pool.get_cached_raw_message(account_id, chat_id, message_id)?;
    let tl::enums::Message::Message(m) = raw else {
        return None;
    };
    let Some(tl::enums::MessageMedia::Document(doc_media)) = m.media else {
        return None;
    };
    let Some(tl::enums::Document::Document(doc)) = doc_media.document else {
        return None;
    };
    for attr in doc.attributes {
        if let tl::enums::DocumentAttribute::Filename(f) = attr {
            if !f.file_name.trim().is_empty() {
                return Some(f.file_name);
            }
        }
    }
    None
}

async fn search_messages_handler(
    pool: &Arc<MtprotoPool>,
    db: &Arc<SqliteDb>,
    args: &Value,
) -> Result<Value, String> {
    let query = arg_str(args, "query")
        .map(|s| s.trim().to_string())
        .unwrap_or_default();
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    if query.is_empty() && chat_id.is_none() {
        return Err("Search query is required for global message search.".to_string());
    }

    let limit = arg_u64(args, "limit").unwrap_or(30).clamp(1, 100) as usize;
    let filter_type = arg_str(args, "filterType");
    let min_date = arg_i64(args, "minDate").unwrap_or(0) as i32;
    let max_date = arg_i64(args, "maxDate").unwrap_or(0) as i32;
    let offset_id = arg_i64(args, "offsetId").map(|v| v as i32);
    let all_accounts = arg_bool(args, "allAccounts").unwrap_or(false);
    let account_id_arg = arg_str(args, "accountId");

    let target_ids = target_accounts_for_fanout(
        pool,
        db,
        account_id_arg.as_deref(),
        all_accounts,
    )?;

    let single_target = target_ids.len() == 1;
    let futs = target_ids.iter().map(|acc_id| {
        let pool = Arc::clone(pool);
        let acc_id = acc_id.clone();
        let query = query.clone();
        let chat_id = chat_id.clone();
        let filter_type = filter_type.clone();
        async move {
            let items = if let Some(ref cid) = chat_id {
                search_messages(
                    &pool,
                    &acc_id,
                    cid,
                    &query,
                    Some(SearchMessagesOptions {
                        filter_type,
                        limit: Some(limit),
                        offset_id,
                        min_date: Some(min_date),
                        max_date: Some(max_date),
                        ..Default::default()
                    }),
                )
                .await?
            } else {
                search_global(
                    &pool,
                    &acc_id,
                    &query,
                    filter_type.as_deref(),
                    Some(limit),
                    min_date,
                    max_date,
                    None,
                )
                .await?
            };
            Ok::<(String, Vec<MessageItem>), String>((acc_id, items))
        }
    });

    let settled = join_all(futs).await;
    let mut items: Vec<MessageItem> = Vec::new();
    let mut single_target_err: Option<String> = None;
    for res in settled {
        match res {
            Ok((_acc_id, list)) => items.extend(list),
            Err(e) if single_target => {
                single_target_err = Some(format!("Message search failed: {e}"));
            }
            Err(_) => {}
        }
    }

    if !query.is_empty() {
        items.sort_by(|a, b| {
            let (_, score_a) = fuzzy_token_match_impl(&query, &a.text);
            let (_, score_b) = fuzzy_token_match_impl(&query, &b.text);
            if (score_b - score_a).abs() > 0.15 {
                score_b
                    .partial_cmp(&score_a)
                    .unwrap_or(std::cmp::Ordering::Equal)
            } else {
                b.date.cmp(&a.date)
            }
        });
    } else {
        items.sort_by(|a, b| b.date.cmp(&a.date));
    }

    let total_count = items.len();
    let mut summaries: Vec<Value> = items
        .into_iter()
        .take(limit)
        .map(|m| {
            let cid = m.chat_id.clone();
            let aid = m.account_id.clone();
            map_message_summary(&m, &cid, Some(&aid))
        })
        .collect();

    // L1: Merge local SQLite FTS5 voice transcript hits (TinyASR / Telegram transcripts)
    let mut voice_hits_payload: Vec<Value> = Vec::new();
    let include_voice = !query.is_empty()
        && matches!(
            filter_type.as_deref(),
            None | Some("all") | Some("voice") | Some("audio")
        );
    if include_voice {
        for acc_id in &target_ids {
            if let Ok(hits) = voice_repo::search_voice_transcripts_fts(
                db,
                Some(acc_id),
                chat_id.as_deref(),
                &query,
                limit,
            ) {
                for h in hits {
                    voice_hits_payload.push(json!({
                        "accountId": h.account_id,
                        "chatId": h.chat_id,
                        "messageId": h.msg_id,
                        "lang": h.lang,
                        "text": h.text,
                        "snippet": h.snippet,
                        "engine": h.engine,
                        "updatedAt": h.updated_at,
                        "rank": h.rank,
                    }));

                    let already_present = summaries.iter().any(|s| {
                        s.get("accountId").and_then(|v| v.as_str()) == Some(h.account_id.as_str())
                            && s.get("chatId").and_then(|v| v.as_str()) == Some(h.chat_id.as_str())
                            && s.get("id").and_then(|v| v.as_i64()) == Some(i64::from(h.msg_id))
                    });
                    if !already_present && summaries.len() < limit {
                        summaries.push(json!({
                            "id": h.msg_id,
                            "chatId": h.chat_id,
                            "accountId": h.account_id,
                            "text": h.text,
                            "date": h.updated_at / 1000,
                            "mediaType": "voice",
                            "isVoice": true,
                            "transcription": h.snippet,
                            "matchedTranscript": true,
                            "transcriptEngine": h.engine,
                        }));
                    }
                }
            }
        }
    }

    if let Some(err) = single_target_err {
        if voice_hits_payload.is_empty() {
            return Err(err);
        }
    }

    Ok(json!({
        "messages": summaries,
        "voiceTranscriptHits": voice_hits_payload,
        "totalCount": total_count.max(summaries.len()),
        "accountId": if all_accounts && account_id_arg.is_none() { "all".to_string() } else { target_ids[0].clone() },
        "query": query,
    }))
}

async fn search_contacts_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let query = arg_str(args, "query")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Contact search query cannot be empty.".to_string())?;
    let limit = arg_u64(args, "limit").unwrap_or(30).clamp(1, 100) as usize;

    let saved = contacts::get_contacts(pool, &acc_id).await.map_err(|e| {
        format!("Contact search failed: {e}")
    })?;

    let q_clean_user = query.to_lowercase().trim_start_matches('@').to_string();
    let q_digits: String = query.chars().filter(|c| c.is_ascii_digit()).collect();

    let mut matches: Vec<(f64, Value)> = Vec::new();
    for c in saved {
        let full_name = format!(
            "{} {}",
            c.first_name,
            c.last_name.as_deref().unwrap_or("")
        )
        .trim()
        .to_string();
        let (name_matched, name_score) = fuzzy_token_match_impl(&query, &full_name);
        let user_matched = c
            .username
            .as_deref()
            .is_some_and(|u| !q_clean_user.is_empty() && u.to_lowercase().contains(&q_clean_user));
        let phone_matched = c
            .phone
            .as_deref()
            .is_some_and(|p| !q_digits.is_empty() && p.contains(&q_digits));

        if name_matched || user_matched || phone_matched {
            matches.push((
                name_score,
                json!({
                    "userId": c.id,
                    "firstName": c.first_name,
                    "lastName": c.last_name,
                    "username": c.username,
                    "phone": c.phone,
                    "matchScore": name_score,
                }),
            ));
        }
    }

    if matches.is_empty() && query.chars().count() >= 3 {
        if let Ok(remote) = contacts::search_contacts(pool, &acc_id, &query, Some(limit as i32)).await {
            for d in remote {
                if d.is_user {
                    matches.push((
                        0.8,
                        json!({
                            "userId": d.id,
                            "firstName": d.title,
                            "username": d.username,
                            "matchScore": 0.8,
                        }),
                    ));
                }
            }
        }
    }

    matches.sort_by(|a, b| {
        b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal)
    });

    let total_count = matches.len();
    let sliced: Vec<Value> = matches.into_iter().take(limit).map(|(_, v)| v).collect();

    Ok(json!({
        "contacts": sliced,
        "totalCount": total_count,
        "accountId": acc_id,
        "query": query,
    }))
}

async fn search_dialogs_handler(
    pool: &Arc<MtprotoPool>,
    db: &Arc<SqliteDb>,
    args: &Value,
) -> Result<Value, String> {
    let query = arg_str(args, "query")
        .map(|s| s.trim().to_string())
        .unwrap_or_default();
    let limit = arg_u64(args, "limit").unwrap_or(30).clamp(1, 100) as usize;
    let filter = arg_str(args, "filter").unwrap_or_else(|| "all".to_string());
    let all_accounts = arg_bool(args, "allAccounts").unwrap_or(false);
    let account_id_arg = arg_str(args, "accountId");

    let target_ids = target_accounts_for_fanout(
        pool,
        db,
        account_id_arg.as_deref(),
        all_accounts,
    )?;

    let futs = target_ids.iter().map(|acc_id| {
        let pool = Arc::clone(pool);
        let db = Arc::clone(db);
        let acc_id = acc_id.clone();
        async move {
            let mut list = match dialogs::get_dialogs(&pool, &acc_id, Some(350), 0, 0, None).await {
                Ok(v) if !v.is_empty() => v,
                _ => dialogs_repo::get_cached_dialogs(&db, &acc_id, Some(350)).unwrap_or_default(),
            };
            if list.is_empty() {
                list = dialogs_repo::get_cached_dialogs(&db, &acc_id, Some(350)).unwrap_or_default();
            }
            (acc_id, list)
        }
    });

    let results = join_all(futs).await;
    let q_clean_user = query.to_lowercase().trim_start_matches('@').to_string();

    let mut scored: Vec<(f64, i64, Value)> = Vec::new();
    for (acc_id, list) in results {
        for d in list {
            let pass_filter = match filter.as_str() {
                "unread" => d.unread_count > 0,
                "users" => d.is_user,
                "groups" => d.is_group,
                "channels" => d.is_channel,
                _ => true,
            };
            if !pass_filter {
                continue;
            }

            if query.is_empty() {
                scored.push((
                    1.0,
                    d.last_message_date.unwrap_or(0),
                    map_dialog_summary(&acc_id, &d),
                ));
                continue;
            }

            let (title_ok, title_score) = fuzzy_token_match_impl(&query, &d.title);
            let user_ok = d
                .username
                .as_deref()
                .is_some_and(|u| !q_clean_user.is_empty() && u.to_lowercase().contains(&q_clean_user));
            let (msg_ok, msg_score) = fuzzy_token_match_impl(
                &query,
                d.last_message_text.as_deref().unwrap_or(""),
            );

            if title_ok || user_ok || msg_ok {
                let best = title_score
                    .max(if user_ok { 0.9 } else { 0.0 })
                    .max(msg_score * 0.7);
                scored.push((
                    best,
                    d.last_message_date.unwrap_or(0),
                    map_dialog_summary(&acc_id, &d),
                ));
            }
        }
    }

    scored.sort_by(|a, b| {
        if (b.0 - a.0).abs() > 0.15 {
            b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal)
        } else {
            b.1.cmp(&a.1)
        }
    });

    let sliced: Vec<Value> = scored.into_iter().take(limit).map(|(_, _, v)| v).collect();

    Ok(json!({
        "dialogs": sliced,
        "totalCount": sliced.len(),
        "accountId": if all_accounts && account_id_arg.is_none() { "all".to_string() } else { target_ids[0].clone() },
        "query": query,
    }))
}

async fn manage_channel_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let channel_id = arg_str(args, "channelId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "channelId is required for channel management.".to_string())?;
    let action = arg_str(args, "action")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "action is required for channel management.".to_string())?;

    let outcome: Result<Value, String> = match action.as_str() {
        "get_boosts" => channels::get_channel_boosts(pool, &acc_id, &channel_id)
            .await
            .map(|opt| match opt {
                Some(b) => serde_json::to_value(b).unwrap_or_else(|_| json!({})),
                None => json!({ "level": 0, "boosts": 0, "currentLevelBoosts": 0 }),
            }),
        "apply_boost" => {
            let slots: Option<Vec<i32>> = args.get("slots").and_then(|v| v.as_array()).map(|arr| {
                arr.iter()
                    .filter_map(|x| x.as_i64().and_then(|n| i32::try_from(n).ok()))
                    .collect()
            });
            channels::apply_boost(pool, &acc_id, &channel_id, slots).await
        }
        "get_participants" => {
            let limit = arg_i64(args, "limit").unwrap_or(50).clamp(1, 100) as i32;
            let offset = arg_i64(args, "offset").unwrap_or(0).max(0) as i32;
            let filter = arg_str(args, "filter");
            let query = arg_str(args, "query");
            channels::get_chat_participants(
                pool,
                &acc_id,
                &channel_id,
                filter.as_deref(),
                query.as_deref(),
                offset,
                limit,
            )
            .await
        }
        "get_admin_log" => {
            let limit = arg_i64(args, "limit").unwrap_or(30).clamp(1, 100) as i32;
            let query = arg_str(args, "query");
            channels::get_admin_log(pool, &acc_id, &channel_id, query.as_deref(), Some(limit), None)
                .await
                .map(|r| serde_json::to_value(r).unwrap_or_else(|_| json!({ "events": [], "hasMore": false })))
        }
        "create_invite_link" => {
            channels::export_invite_link(pool, &acc_id, &channel_id, None, None, None, false)
                .await
                .map(|val| {
                    let link = val.get("link").cloned().unwrap_or(Value::Null);
                    json!({ "inviteLink": link })
                })
        }
        other => {
            return Err(format!(
                "Unsupported channel action '{other}'. Must be 'get_boosts', 'apply_boost', 'get_participants', 'get_admin_log', or 'create_invite_link'."
            ))
        }
    };

    match outcome {
        Ok(result) => Ok(json!({
            "success": true,
            "channelId": channel_id,
            "action": action,
            "result": result,
        })),
        Err(e) => Ok(json!({
            "success": false,
            "channelId": channel_id,
            "action": action,
            "error": e,
        })),
    }
}

fn discover_methods_handler(args: &Value) -> Result<Value, String> {
    let query = arg_str(args, "query")
        .unwrap_or_default()
        .trim()
        .to_lowercase();
    let category = arg_str(args, "category")
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());
    let limit = arg_u64(args, "limit").unwrap_or(20).clamp(1, 100) as u32;

    let methods_json = search_mtproto_schema_impl(&query, category.as_deref(), Some(limit))?;
    let methods: Vec<Value> = serde_json::from_str(&methods_json)
        .map_err(|e| format!("Failed parsing schema search results: {e}"))?;
    let total_found = if query.is_empty() && category.is_none() {
        let count = get_mtproto_schema_count_impl()? as usize;
        methods.len().max(count)
    } else {
        methods.len()
    };

    Ok(json!({
        "methods": methods,
        "totalFound": total_found,
        "query": query,
    }))
}

const MAX_INLINE_BUFFER_BYTES: usize = 1024 * 1024;

fn offload_large_buffers(value: &mut Value, media_dir: &Path) -> usize {
    match value {
        Value::Array(arr) => {
            if arr.len() > MAX_INLINE_BUFFER_BYTES
                && arr.iter().all(|v| v.as_u64().is_some_and(|n| n <= 255))
            {
                let bytes: Vec<u8> = arr
                    .iter()
                    .filter_map(|v| v.as_u64().and_then(|n| u8::try_from(n).ok()))
                    .collect();
                if std::fs::create_dir_all(media_dir).is_ok() {
                    let fname = format!(
                        "raw_{}_{}.bin",
                        chrono::Utc::now().timestamp_millis(),
                        rand::random::<u32>()
                    );
                    let fpath = media_dir.join(fname);
                    if std::fs::write(&fpath, &bytes).is_ok() {
                        *value = json!({
                            "__offloaded": true,
                            "path": fpath.to_string_lossy(),
                            "bytes": bytes.len(),
                        });
                        return 1;
                    }
                }
                return 0;
            }
            let mut offloaded = 0usize;
            for item in arr.iter_mut() {
                offloaded += offload_large_buffers(item, media_dir);
            }
            offloaded
        }
        Value::String(s) => {
            if s.len() > MAX_INLINE_BUFFER_BYTES {
                if std::fs::create_dir_all(media_dir).is_ok() {
                    let fname = format!(
                        "raw_{}_{}.txt",
                        chrono::Utc::now().timestamp_millis(),
                        rand::random::<u32>()
                    );
                    let fpath = media_dir.join(fname);
                    let byte_len = s.len();
                    if std::fs::write(&fpath, s.as_bytes()).is_ok() {
                        *value = json!({
                            "__offloaded": true,
                            "path": fpath.to_string_lossy(),
                            "bytes": byte_len,
                        });
                        return 1;
                    }
                }
            }
            0
        }
        Value::Object(map) => {
            let mut offloaded = 0usize;
            for (_, v) in map.iter_mut() {
                offloaded += offload_large_buffers(v, media_dir);
            }
            offloaded
        }
        _ => 0,
    }
}

async fn invoke_raw_method_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    args: &Value,
) -> Result<Value, String> {
    let acc_id = resolve_account_id(pool, db, arg_str(args, "accountId").as_deref())?;
    let method = arg_str(args, "method")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "MTProto method name is required.".to_string())?;

    if is_blocked_destructive_method(&method) {
        return Err(format!(
            "Destructive MTProto method '{method}' is blocked by the Guidegram MCP safety guardrails to protect your Telegram account from accidental deletion or session reset."
        ));
    }

    let params = args.get("params").cloned().unwrap_or_else(|| json!({}));

    match raw_rpc::invoke_mtproto_rpc(pool, &acc_id, &method, params).await {
        Ok(mut result) => {
            let mcp_media_dir = pool.paths.data_dir.join("mcp_media");
            let _ = offload_large_buffers(&mut result, &mcp_media_dir);
            Ok(json!({
                "success": true,
                "method": method,
                "accountId": acc_id,
                "result": result,
            }))
        }
        Err(e) => Ok(json!({
            "success": false,
            "method": method,
            "accountId": acc_id,
            "error": e,
        })),
    }
}

fn get_recent_events_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    event_bus: &McpEventBus,
    args: &Value,
) -> Result<Value, String> {
    let resolved_acc = match arg_str(args, "accountId") {
        Some(ref s) if !s.trim().is_empty() => Some(resolve_account_id(pool, db, Some(s))?),
        _ => None,
    };

    let limit = arg_u64(args, "limit").unwrap_or(30).clamp(1, 200) as usize;
    let types: Vec<String> = args
        .get("eventTypes")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str().map(str::to_string))
                .collect::<Vec<_>>()
        })
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| vec!["new_message".to_string()]);

    let query = arg_str(args, "query")
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());

    let since_event_id = arg_u64(args, "sinceEventId");
    let chat_id = arg_str(args, "chatId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let mut events = event_bus.get_recent_events(&EventQueryOptions {
        since_event_id,
        chat_id,
        account_id: resolved_acc.clone(),
        types: Some(types),
        limit: Some(if query.is_some() { 500 } else { limit }),
    });

    if let Some(ref q) = query {
        events.retain(|e| {
            let text = e
                .message
                .as_ref()
                .and_then(|m| m.get("text"))
                .and_then(|v| v.as_str())
                .or(e.merged_text.as_deref())
                .unwrap_or("")
                .to_lowercase();
            let sender = e
                .message
                .as_ref()
                .and_then(|m| m.get("senderName"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_lowercase();
            text.contains(q) || sender.contains(q)
        });
        if events.len() > limit {
            let start = events.len() - limit;
            events = events.split_off(start);
        }
    }

    events.reverse();
    let latest_event_id = events
        .first()
        .map(|e| e.id)
        .or(since_event_id)
        .unwrap_or(0);

    Ok(json!({
        "events": events,
        "totalCount": events.len(),
        "latestEventId": latest_event_id,
        "accountId": resolved_acc.unwrap_or_else(|| "all".to_string()),
    }))
}

async fn wait_for_events_handler(
    pool: &MtprotoPool,
    db: &SqliteDb,
    event_bus: &Arc<McpEventBus>,
    args: &Value,
) -> Result<Value, String> {
    let resolved_acc = match arg_str(args, "accountId") {
        Some(ref s) if !s.trim().is_empty() => Some(resolve_account_id(pool, db, Some(s))?),
        _ => None,
    };

    let event_types: Vec<String> = args
        .get("eventTypes")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|x| x.as_str().map(str::to_string))
                .collect::<Vec<_>>()
        })
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| vec!["new_message".to_string()]);

    let opts = McpWaiterOptions {
        chat_id: arg_str(args, "chatId")
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty()),
        account_id: resolved_acc,
        event_types,
        timeout_seconds: arg_u64(args, "timeoutSeconds").unwrap_or(30),
        indicate_typing: arg_bool(args, "indicateTyping").unwrap_or(false),
        since_event_id: arg_u64(args, "sinceEventId"),
        debounce_burst_ms: arg_u64(args, "debounceBurstMs").unwrap_or(2500),
    };

    let result = event_bus.wait_for_events(opts).await;
    serde_json::to_value(result).map_err(|e| format!("Failed serializing wait result: {e}"))
}

fn create_watcher_handler(event_bus: &McpEventBus, args: &Value) -> Result<Value, String> {
    let name = arg_str(args, "name")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Parameter 'name' is required for creating a watcher.".to_string())?;

    let filter: Option<McpWatcherFilter> = args
        .get("filter")
        .cloned()
        .filter(|v| !v.is_null())
        .map(serde_json::from_value)
        .transpose()
        .map_err(|e| format!("Invalid watcher filter: {e}"))?;

    let action = match arg_str(args, "action").as_deref() {
        Some("auto_download") => McpWatcherAction::AutoDownload,
        _ => McpWatcherAction::Buffer,
    };

    let summary = event_bus.create_watcher(CreateWatcherParams {
        name,
        duration_seconds: arg_u64(args, "durationSeconds"),
        filter,
        action,
        download_dir: arg_str(args, "downloadDir")
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty()),
    });

    serde_json::to_value(summary).map_err(|e| format!("Failed serializing watcher summary: {e}"))
}

fn get_watcher_feed_handler(event_bus: &McpEventBus, args: &Value) -> Result<Value, String> {
    let watcher_id = arg_str(args, "watcherId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Parameter 'watcherId' is required.".to_string())?;

    let since_cursor = arg_u64(args, "sinceCursor");
    let clear_after_read = arg_bool(args, "clearAfterRead").unwrap_or(false);

    let feed = event_bus.get_watcher_feed(&watcher_id, since_cursor, clear_after_read)?;
    serde_json::to_value(feed).map_err(|e| format!("Failed serializing watcher feed: {e}"))
}

fn list_watchers_handler(event_bus: &McpEventBus) -> Result<Value, String> {
    let watchers = event_bus.list_watchers();
    let active_count = watchers
        .iter()
        .filter(|w| w.status == crate::mcp::event_bus::McpWatcherStatus::Active)
        .count();
    Ok(json!({
        "watchers": watchers,
        "totalCount": watchers.len(),
        "activeCount": active_count,
    }))
}

fn delete_watcher_handler(event_bus: &McpEventBus, args: &Value) -> Result<Value, String> {
    let watcher_id = arg_str(args, "watcherId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Parameter 'watcherId' is required.".to_string())?;

    let success = event_bus.delete_watcher(&watcher_id);
    Ok(json!({
        "success": success,
        "watcherId": watcher_id,
        "message": if success {
            "Watcher removed successfully"
        } else {
            "Watcher not found or already deleted"
        },
    }))
}

pub fn get_byok_agent_bridge_summary(
    pool: &MtprotoPool,
    db: &SqliteDb,
    mcp_status: Value,
) -> Result<Value, String> {
    let keys = vault_repo::list_byok_keys(db, None)?;
    let accounts = load_accounts(pool, db);
    let connected_count = accounts
        .iter()
        .filter(|a| a.status == AccountStatus::Connected)
        .count();
    let active_account_id = get_active_account_id(pool, db);

    let providers: Vec<String> = keys
        .iter()
        .map(|k| k.provider.clone())
        .collect::<std::collections::BTreeSet<_>>()
        .into_iter()
        .collect();

    Ok(json!({
        "mcp": mcp_status,
        "byokKeysCount": keys.len(),
        "byokProviders": providers,
        "byokKeys": keys,
        "accountsCount": accounts.len(),
        "connectedAccountsCount": connected_count,
        "activeAccountId": active_account_id,
        "availableWorkflows": [
            {
                "id": "unified_inbox_triage",
                "title": "Unified Inbox Triage",
                "description": "Aggregates unread conversations across connected accounts for BYOK + MCP prioritization"
            },
            {
                "id": "contact_changes_summary",
                "title": "Contact Changes Digest",
                "description": "Summarizes recent profile, username, and bio changes captured locally"
            },
            {
                "id": "anti_delete_audit",
                "title": "Anti-Delete Vault Audit",
                "description": "Inspects locally preserved deleted and edited messages across tracked chats"
            }
        ]
    }))
}

pub async fn execute_byok_agent_workflow(
    pool: &Arc<MtprotoPool>,
    db: &Arc<SqliteDb>,
    workflow: &str,
    account_id: Option<&str>,
    limit: usize,
) -> Result<Value, String> {
    let clean_wf = workflow.trim().to_ascii_lowercase();
    let lim = limit.clamp(1, 50);
    let keys = vault_repo::list_byok_keys(db, None)?;
    let accounts = load_accounts(pool, db);

    let target_ids: Vec<String> = match account_id.map(str::trim).filter(|s| !s.is_empty()) {
        Some(raw) => vec![resolve_account_id(pool, db, Some(raw))?],
        None => {
            let ids: Vec<String> = accounts
                .iter()
                .filter(|a| !a.is_bot.unwrap_or(false))
                .map(|a| a.id.clone())
                .collect();
            if ids.is_empty() {
                accounts.iter().map(|a| a.id.clone()).collect()
            } else {
                ids
            }
        }
    };

    let active_byok = keys.first().cloned();

    match clean_wf.as_str() {
        "unified_inbox_triage" => {
            let mut items: Vec<(i64, Value)> = Vec::new();
            for acc_id in &target_ids {
                let cached = dialogs_repo::get_cached_dialogs(db, acc_id, Some(lim * 2))
                    .unwrap_or_default();
                for d in cached {
                    if d.unread_count <= 0 {
                        continue;
                    }
                    let ts = d.last_message_date.unwrap_or(0);
                    items.push((
                        ts,
                        json!({
                            "accountId": acc_id,
                            "chatId": d.id,
                            "title": if d.title.is_empty() { "Unknown Chat" } else { &d.title },
                            "unreadCount": d.unread_count,
                            "isMuted": d.is_muted.unwrap_or(false),
                            "lastMessageText": d.last_message_text.as_deref().unwrap_or(""),
                            "lastMessageDate": ts,
                        }),
                    ));
                }
            }
            items.sort_by(|a, b| b.0.cmp(&a.0));
            let rows: Vec<Value> = items.into_iter().take(lim).map(|(_, v)| v).collect();
            Ok(json!({
                "workflow": "unified_inbox_triage",
                "accountScope": target_ids,
                "activeByok": active_byok,
                "totalMatched": rows.len(),
                "items": rows,
            }))
        }
        "contact_changes_summary" => {
            let mut items: Vec<(i64, Value)> = Vec::new();
            for acc_id in &target_ids {
                let changes = activity_repo::get_contact_changes(db, acc_id, None, None, lim)
                    .unwrap_or_default();
                for c in changes {
                    items.push((
                        c.timestamp,
                        json!({
                            "accountId": acc_id,
                            "id": c.id,
                            "userId": c.user_id,
                            "changeType": c.change_type,
                            "title": c.title,
                            "oldValue": c.old_value,
                            "newValue": c.new_value,
                            "timestamp": c.timestamp,
                        }),
                    ));
                }
            }
            items.sort_by(|a, b| b.0.cmp(&a.0));
            let rows: Vec<Value> = items.into_iter().take(lim).map(|(_, v)| v).collect();
            Ok(json!({
                "workflow": "contact_changes_summary",
                "accountScope": target_ids,
                "activeByok": active_byok,
                "totalMatched": rows.len(),
                "items": rows,
            }))
        }
        "anti_delete_audit" => {
            let mut items: Vec<Value> = Vec::new();
            for acc_id in &target_ids {
                if let Ok(summary) = audit_repo::get_shield_vault_summary(db, acc_id) {
                    items.push(json!({
                        "accountId": acc_id,
                        "totalDeleted": summary.total_deleted_count,
                        "totalEdited": summary.total_edited_count,
                        "estimatedDiskBytes": summary.estimated_disk_bytes,
                        "chats": summary.chats,
                    }));
                }
            }
            Ok(json!({
                "workflow": "anti_delete_audit",
                "accountScope": target_ids,
                "activeByok": active_byok,
                "totalMatched": items.len(),
                "items": items,
            }))
        }
        other => Err(format!(
            "Unsupported BYOK MCP workflow '{other}'. Expected unified_inbox_triage, contact_changes_summary, or anti_delete_audit."
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::net::proxy::ProxyManager;
    use crate::net::warp::WarpManager;
    use crate::security::ipc_guard::IpcSecurityFilter;
    use crate::storage::activity_repo::ClockExclusionTracker;
    use crate::storage::locator::DataPaths;
    use std::collections::HashSet;

    fn make_test_ctx() -> (Arc<MtprotoPool>, Arc<SqliteDb>, Arc<McpEventBus>) {
        use std::sync::atomic::{AtomicU64, Ordering};
        static TEST_SEQ: AtomicU64 = AtomicU64::new(1);
        let seq = TEST_SEQ.fetch_add(1, Ordering::Relaxed);
        let db = Arc::new(SqliteDb::open_in_memory().unwrap());
        config_repo::upsert_account(
            &db,
            &AccountInfo {
                id: "1001".to_string(),
                phone: "+989120000001".to_string(),
                first_name: "Alice".to_string(),
                username: Some("alice_dev".to_string()),
                status: AccountStatus::Connected,
                ..Default::default()
            },
        )
        .unwrap();
        let paths = DataPaths::from_data_dir(std::env::temp_dir().join(format!(
            "guidegram_mcp_tools_test_{}_{}",
            std::process::id(),
            seq
        )));
        let pool = MtprotoPool::new(
            Arc::clone(&db),
            paths,
            Arc::new(ProxyManager::new()),
            Arc::new(WarpManager::new()),
            Arc::new(IpcSecurityFilter::new()),
            Arc::new(ClockExclusionTracker::new()),
        );
        let event_bus = McpEventBus::new();
        (pool, db, event_bus)
    }

    #[test]
    fn test_all_27_tool_definitions_present_and_unique() {
        let defs = get_all_tool_definitions();
        assert_eq!(defs.len(), 27, "Expected exactly 27 MCP tool definitions");
        let mut names = HashSet::new();
        for def in &defs {
            let name = def["name"].as_str().expect("tool name");
            assert!(names.insert(name.to_string()), "Duplicate tool: {name}");
            assert!(def["description"].as_str().is_some_and(|s| !s.is_empty()));
            assert_eq!(def["inputSchema"]["type"], json!("object"));
        }
        assert!(names.contains("telegram_list_accounts"));
        assert!(names.contains("telegram_discover_methods"));
        assert!(names.contains("telegram_invoke_raw_method"));
        assert!(names.contains("telegram_delete_watcher"));
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_allowed_chat_ids_guard_and_destructive_blocklist() {
        let (pool, db, bus) = make_test_ctx();
        let cfg = McpServerConfig {
            allowed_chat_ids: Some(vec!["-100777".to_string()]),
            ..Default::default()
        };

        let blocked_send = dispatch_tool_call(
            &pool,
            &db,
            &bus,
            &cfg,
            "telegram_send_message",
            json!({ "chatId": "99999", "text": "hello" }),
        )
        .await;
        assert!(blocked_send.is_err());
        assert!(blocked_send.unwrap_err().contains("not in the allowed MCP whitelist"));

        let blocked_rpc = dispatch_tool_call(
            &pool,
            &db,
            &bus,
            &cfg,
            "telegram_invoke_raw_method",
            json!({ "method": "account.deleteAccount", "params": {} }),
        )
        .await;
        assert!(blocked_rpc.is_err());
        assert!(blocked_rpc.unwrap_err().contains("safety guardrails"));

        for bypass_attempt in [
            "account.deleteaccount",
            "auth.logout",
            "AUTH.RESET_AUTHORIZATIONS",
            "auth_log_out",
            "telegram:account:delete-account-raw",
            "telegram:auth:log-out-raw",
        ] {
            let res = dispatch_tool_call(
                &pool,
                &db,
                &bus,
                &cfg,
                "telegram_invoke_raw_method",
                json!({ "method": bypass_attempt, "params": {} }),
            )
            .await;
            assert!(
                res.is_err(),
                "Expected normalized blocklist to reject '{bypass_attempt}'"
            );
            assert!(res.unwrap_err().contains("safety guardrails"));
        }

        let discovered = dispatch_tool_call(
            &pool,
            &db,
            &bus,
            &cfg,
            "telegram_discover_methods",
            json!({ "query": "messages.getHistory", "limit": 5 }),
        )
        .await
        .unwrap();
        assert!(discovered["totalFound"].as_u64().unwrap_or(0) >= 1);

        let listed = dispatch_tool_call(
            &pool,
            &db,
            &bus,
            &cfg,
            "telegram_list_accounts",
            json!({}),
        )
        .await
        .unwrap();
        assert_eq!(listed["activeAccountId"], json!("1001"));
    }

    #[test]
    fn test_resolve_cached_media_path_and_offload_large_buffers() {
        let (pool, _, _) = make_test_ctx();
        let _ = std::fs::remove_dir_all(&pool.paths.data_dir);
        pool.paths.ensure_dirs().unwrap();

        let media_file = pool.paths.media_cache_dir.join("voice clip+1.ogg");
        std::fs::write(&media_file, b"OggS-audio-payload").unwrap();

        let encoded_path = media_file
            .to_string_lossy()
            .replace('\\', "/")
            .replace(' ', "%20")
            .replace(':', "%3A");
        let url_local = format!("guidegram-media://local/{encoded_path}");
        let url_localhost = format!("http://guidegram-media.localhost/local/{encoded_path}");

        assert_eq!(
            resolve_cached_media_path(&pool, "1001", "2002", 42, &url_local).as_deref(),
            Some(media_file.as_path())
        );
        assert_eq!(
            resolve_cached_media_path(&pool, "1001", "2002", 42, &url_localhost).as_deref(),
            Some(media_file.as_path())
        );

        let big_bytes: Vec<Value> = vec![Value::Number(65.into()); MAX_INLINE_BUFFER_BYTES + 128];
        let big_string = "Z".repeat(MAX_INLINE_BUFFER_BYTES + 64);
        let mut payload = json!({
            "smallText": "keep-me",
            "smallBytes": [1, 2, 3],
            "nested": {
                "blob": big_bytes,
                "hugeStr": big_string,
            }
        });

        let mcp_media_dir = pool.paths.data_dir.join("mcp_media");
        let offloaded_count = offload_large_buffers(&mut payload, &mcp_media_dir);
        assert_eq!(offloaded_count, 2);
        assert_eq!(payload["smallText"], json!("keep-me"));
        assert_eq!(payload["smallBytes"], json!([1, 2, 3]));

        let blob_meta = &payload["nested"]["blob"];
        assert_eq!(blob_meta["__offloaded"], json!(true));
        assert_eq!(blob_meta["bytes"], json!(MAX_INLINE_BUFFER_BYTES + 128));
        let blob_path = PathBuf::from(blob_meta["path"].as_str().unwrap());
        assert!(blob_path.starts_with(&mcp_media_dir));
        assert_eq!(std::fs::read(&blob_path).unwrap().len(), MAX_INLINE_BUFFER_BYTES + 128);

        let str_meta = &payload["nested"]["hugeStr"];
        assert_eq!(str_meta["__offloaded"], json!(true));
        assert_eq!(str_meta["bytes"], json!(MAX_INLINE_BUFFER_BYTES + 64));
        let str_path = PathBuf::from(str_meta["path"].as_str().unwrap());
        assert!(str_path.starts_with(&mcp_media_dir));
        assert_eq!(std::fs::read(&str_path).unwrap().len(), MAX_INLINE_BUFFER_BYTES + 64);

        let _ = std::fs::remove_dir_all(&pool.paths.data_dir);
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_l2_byok_mcp_bridge_and_workflows_mask_secrets() {
        let (pool, db, _) = make_test_ctx();
        let saved = vault_repo::save_byok_key(
            &db,
            vault_repo::SaveByokKeyInput {
                id: Some("k_l2_test".to_string()),
                provider: "openai".to_string(),
                label: Some("Primary OpenAI".to_string()),
                api_key: "sk-proj-secret-l2-bridge-8899".to_string(),
                model_default: Some("gpt-4o".to_string()),
            },
        )
        .unwrap();
        assert_eq!(saved.key_hint, "sk-...****8899");

        let bridge = get_byok_agent_bridge_summary(
            &pool,
            &db,
            json!({ "isRunning": true, "port": 39527, "enabled": true, "activeToolsCount": 27 }),
        )
        .unwrap();
        assert_eq!(bridge["byokKeysCount"], json!(1));
        assert_eq!(bridge["byokProviders"], json!(["openai"]));
        let bridge_json = serde_json::to_string(&bridge).unwrap();
        assert!(!bridge_json.contains("secret-l2-bridge"));

        let triage = execute_byok_agent_workflow(&pool, &db, "unified_inbox_triage", Some("1001"), 10)
            .await
            .unwrap();
        assert_eq!(triage["workflow"], json!("unified_inbox_triage"));
        assert!(!serde_json::to_string(&triage)
            .unwrap()
            .contains("secret-l2-bridge"));

        let changes = execute_byok_agent_workflow(&pool, &db, "contact_changes_summary", Some("1001"), 10)
            .await
            .unwrap();
        assert_eq!(changes["workflow"], json!("contact_changes_summary"));

        let audit = execute_byok_agent_workflow(&pool, &db, "anti_delete_audit", Some("1001"), 10)
            .await
            .unwrap();
        assert_eq!(audit["workflow"], json!("anti_delete_audit"));
        let _ = std::fs::remove_dir_all(&pool.paths.data_dir);
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_mcp_search_messages_merges_fts5_voice_transcripts() {
        let (pool, db, bus) = make_test_ctx();
        let cfg = McpServerConfig::default();

        voice_repo::upsert_voice_transcript(
            &db,
            "1001",
            "555000",
            99,
            Some("fa"),
            "گزارش فوری اورژانس بیمارستان نمازی آماده است",
            "tinyasr",
        )
        .unwrap();

        let res = dispatch_tool_call(
            &pool,
            &db,
            &bus,
            &cfg,
            "telegram_search_messages",
            json!({
                "accountId": "1001",
                "query": "اورژانس نمازی",
                "filterType": "voice",
                "limit": 10
            }),
        )
        .await
        .expect("telegram_search_messages should return local FTS5 voice hits offline");

        let hits = res["voiceTranscriptHits"].as_array().unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0]["messageId"], json!(99));
        let msgs = res["messages"].as_array().unwrap();
        assert_eq!(msgs.len(), 1);
        assert_eq!(msgs[0]["matchedTranscript"], json!(true));
        let _ = std::fs::remove_dir_all(&pool.paths.data_dir);
    }
}
