use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use tauri::WebviewWindow;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProtectionStatus {
    pub is_protected: bool,
    pub active_reasons: Vec<String>,
    pub platform_supported: bool,
}

#[derive(Debug, Default)]
pub struct PrivacyProtectionGuard {
    active_reasons: HashSet<String>,
}

impl PrivacyProtectionGuard {
    pub fn new() -> Self {
        Self {
            active_reasons: HashSet::new(),
        }
    }

    pub fn set_protection(
        &mut self,
        reason: &str,
        enable: bool,
        window: Option<&WebviewWindow>,
    ) -> Result<bool, String> {
        let clean = reason.trim();
        if clean.is_empty() {
            return Ok(false);
        }
        if enable {
            self.active_reasons.insert(clean.to_string());
        } else {
            self.active_reasons.remove(clean);
        }

        let should_protect = !self.active_reasons.is_empty();
        if let Some(win) = window {
            set_content_protection(win, should_protect)?;
        }
        Ok(should_protect)
    }

    pub fn clear_temporary_reasons(&mut self, window: Option<&WebviewWindow>) -> Result<bool, String> {
        let keep_user_pref = self.active_reasons.contains("user_preference");
        self.active_reasons.clear();
        if keep_user_pref {
            self.active_reasons.insert("user_preference".to_string());
        }
        let should_protect = !self.active_reasons.is_empty();
        if let Some(win) = window {
            set_content_protection(win, should_protect)?;
        }
        Ok(should_protect)
    }

    pub fn is_protected(&self) -> bool {
        !self.active_reasons.is_empty()
    }

    pub fn get_status(&self) -> ProtectionStatus {
        let mut reasons: Vec<String> = self.active_reasons.iter().cloned().collect();
        reasons.sort();
        ProtectionStatus {
            is_protected: self.is_protected(),
            active_reasons: reasons,
            platform_supported: cfg!(any(target_os = "windows", target_os = "macos")),
        }
    }
}

pub fn set_content_protection(window: &WebviewWindow, enable: bool) -> Result<bool, String> {
    window
        .set_content_protected(enable)
        .map_err(|e| format!("WebviewWindow::set_content_protected failed: {e}"))?;

    #[cfg(target_os = "windows")]
    {
        use windows_sys::Win32::Foundation::HWND;
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
        };

        let hwnd = window
            .hwnd()
            .map_err(|e| format!("Failed retrieving HWND: {e}"))?;
        let affinity = if enable {
            WDA_EXCLUDEFROMCAPTURE
        } else {
            WDA_NONE
        };
        let ok = unsafe { SetWindowDisplayAffinity(hwnd.0 as HWND, affinity) };
        if ok == 0 {
            return Err("SetWindowDisplayAffinity failed".to_string());
        }
    }

    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_privacy_guard_reason_tracking() {
        let mut guard = PrivacyProtectionGuard::new();
        assert!(!guard.is_protected());

        assert!(guard.set_protection("secret_chat", true, None).unwrap());
        assert!(guard.set_protection("user_preference", true, None).unwrap());
        assert!(guard.is_protected());

        assert!(guard.set_protection("secret_chat", false, None).unwrap());
        assert!(guard.is_protected());

        assert!(guard.clear_temporary_reasons(None).unwrap());
        assert_eq!(guard.get_status().active_reasons, vec!["user_preference".to_string()]);

        assert!(!guard.set_protection("user_preference", false, None).unwrap());
        assert!(!guard.is_protected());
    }
}
