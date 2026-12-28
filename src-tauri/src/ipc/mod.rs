pub mod args;
pub mod router;
pub mod window;

pub use router::{dispatch_ipc, is_channel_supported};
pub use window::{handle_close_requested, handle_window_menu_event};
