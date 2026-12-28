use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::VecDeque;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "kebab-case")]
pub enum NotificationPrivacyMode {
    #[default]
    Full,
    HideText,
    HideAll,
}

impl NotificationPrivacyMode {
    pub fn from_str_lossy(s: &str) -> Self {
        match s.trim().to_ascii_lowercase().as_str() {
            "hide-text" | "hidetext" => Self::HideText,
            "hide-all" | "hideall" => Self::HideAll,
            _ => Self::Full,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct NotificationItem {
    pub id: String,
    pub account_id: String,
    pub chat_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message_id: Option<i32>,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subtitle: Option<String>,
    pub body: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    pub timestamp: i64,
    #[serde(flatten)]
    pub extra: std::collections::HashMap<String, Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationSyncPayload {
    pub notifications: Vec<NotificationItem>,
    pub position: String,
    pub privacy_mode: NotificationPrivacyMode,
    pub quick_reply_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationDispatchAction {
    pub action: String,
    pub payload: Value,
    pub enqueued_at: i64,
}

#[derive(Default)]
pub struct NotificationHub {
    active_items: Vec<NotificationItem>,
    position: String,
    privacy_mode: NotificationPrivacyMode,
    quick_reply_enabled: bool,
    dispatch_queue: VecDeque<NotificationDispatchAction>,
}

impl NotificationHub {
    pub fn new() -> Self {
        Self {
            active_items: Vec::new(),
            position: "bottom-right".to_string(),
            privacy_mode: NotificationPrivacyMode::Full,
            quick_reply_enabled: true,
            dispatch_queue: VecDeque::new(),
        }
    }

    pub fn sync(
        &mut self,
        notifications: Vec<NotificationItem>,
        position: Option<String>,
        privacy_mode: Option<String>,
        quick_reply_enabled: Option<bool>,
    ) -> NotificationSyncPayload {
        if let Some(pos) = position.filter(|p| !p.trim().is_empty()) {
            self.position = pos;
        } else if self.position.is_empty() {
            self.position = "bottom-right".to_string();
        }
        if let Some(pm) = privacy_mode {
            self.privacy_mode = NotificationPrivacyMode::from_str_lossy(&pm);
        }
        if let Some(qr) = quick_reply_enabled {
            self.quick_reply_enabled = qr;
        }
        self.active_items = notifications;
        self.render_payload()
    }

    pub fn render_payload(&self) -> NotificationSyncPayload {
        let masked: Vec<NotificationItem> = self
            .active_items
            .iter()
            .map(|item| mask_notification_item(item, &self.privacy_mode))
            .collect();

        NotificationSyncPayload {
            notifications: masked,
            position: if self.position.is_empty() {
                "bottom-right".to_string()
            } else {
                self.position.clone()
            },
            privacy_mode: self.privacy_mode.clone(),
            quick_reply_enabled: self.quick_reply_enabled,
        }
    }

    pub fn active_count(&self) -> usize {
        self.active_items.len()
    }

    pub fn dismiss(&mut self, notification_id: &str) -> bool {
        let before = self.active_items.len();
        self.active_items.retain(|n| n.id != notification_id);
        self.active_items.len() != before
    }

    pub fn enqueue_action(&mut self, action: &str, payload: Value) {
        if self.dispatch_queue.len() >= 256 {
            self.dispatch_queue.pop_front();
        }
        self.dispatch_queue.push_back(NotificationDispatchAction {
            action: action.to_string(),
            payload,
            enqueued_at: chrono::Utc::now().timestamp_millis(),
        });
    }

    pub fn drain_actions(&mut self) -> Vec<NotificationDispatchAction> {
        self.dispatch_queue.drain(..).collect()
    }
}

pub fn mask_notification_item(
    item: &NotificationItem,
    mode: &NotificationPrivacyMode,
) -> NotificationItem {
    let mut out = item.clone();
    match mode {
        NotificationPrivacyMode::Full => {}
        NotificationPrivacyMode::HideText => {
            out.body = "New message".to_string();
        }
        NotificationPrivacyMode::HideAll => {
            out.title = "Guidegram".to_string();
            out.subtitle = None;
            out.body = "New message".to_string();
            out.avatar_url = None;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_notification_hub_privacy_masking_and_queue() {
        let mut hub = NotificationHub::new();
        let item = NotificationItem {
            id: "n1".to_string(),
            account_id: "1".to_string(),
            chat_id: "2".to_string(),
            message_id: Some(42),
            title: "Alice".to_string(),
            subtitle: Some("Group".to_string()),
            body: "Secret OTP 9912".to_string(),
            avatar_url: Some("guidegram-media://local/avatar.jpg".to_string()),
            timestamp: 1000,
            extra: Default::default(),
        };

        let p_hide_text = hub.sync(
            vec![item.clone()],
            Some("top-right".to_string()),
            Some("hide-text".to_string()),
            Some(true),
        );
        assert_eq!(p_hide_text.notifications[0].title, "Alice");
        assert_eq!(p_hide_text.notifications[0].body, "New message");

        let p_hide_all = hub.sync(
            vec![item],
            None,
            Some("hide-all".to_string()),
            Some(false),
        );
        assert_eq!(p_hide_all.notifications[0].title, "Guidegram");
        assert_eq!(p_hide_all.notifications[0].body, "New message");
        assert!(p_hide_all.notifications[0].avatar_url.is_none());

        hub.enqueue_action("reply", serde_json::json!({ "chatId": "2", "text": "ok" }));
        assert_eq!(hub.drain_actions().len(), 1);
        assert!(hub.dismiss("n1"));
        assert_eq!(hub.active_count(), 0);
    }
}
