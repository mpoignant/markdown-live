mod bookmarks;

use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, Submenu, SubmenuBuilder};
use tauri::{Emitter, Wry};
use tauri::Manager;
// `RunEvent::Opened` is only used by the macOS file-association handler below.
#[cfg(target_os = "macos")]
use tauri::RunEvent;
use std::sync::Mutex;

struct OpenFilePath(Mutex<Option<String>>);

#[tauri::command]
fn get_open_file_path(state: tauri::State<OpenFilePath>) -> Option<String> {
    state.0.lock().unwrap().take()
}

/// The "Open Recent" submenu, kept so the frontend can refill it.
struct RecentMenu(Submenu<Wry>);

/// Replaces the entries of the "Open Recent" submenu. Entry `i` gets the id
/// `recent:i`, which the frontend maps back to its list of recent files.
fn fill_recent_menu(app: &tauri::AppHandle, menu: &Submenu<Wry>, labels: &[String]) -> tauri::Result<()> {
    for item in menu.items()? {
        menu.remove(&item)?;
    }

    if labels.is_empty() {
        menu.append(&MenuItemBuilder::with_id("recent-empty", "No Recent Files").enabled(false).build(app)?)?;
        return Ok(());
    }

    for (i, label) in labels.iter().enumerate() {
        menu.append(&MenuItemBuilder::with_id(format!("recent:{i}"), label).build(app)?)?;
    }
    menu.append(&PredefinedMenuItem::separator(app)?)?;
    menu.append(&MenuItemBuilder::with_id("recent-clear", "Clear Menu").build(app)?)?;
    Ok(())
}

#[tauri::command]
fn set_recent_files(
    app: tauri::AppHandle,
    menu: tauri::State<RecentMenu>,
    labels: Vec<String>,
) -> Result<(), String> {
    fill_recent_menu(&app, &menu.0, &labels).map_err(|e| e.to_string())
}

#[tauri::command]
fn read_file_content(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| format!("Failed to read {}: {}", path, e))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut initial_file: Option<String> = None;

    let args: Vec<String> = std::env::args().collect();
    if args.len() > 1 {
        let file_path = &args[1];
        if file_path.ends_with(".md")
            || file_path.ends_with(".markdown")
            || file_path.ends_with(".txt")
        {
            initial_file = Some(file_path.clone());
        }
    }

    let app = tauri::Builder::default()
        .manage(OpenFilePath(Mutex::new(initial_file)))
        .manage(bookmarks::AccessedUrls::default())
        .invoke_handler(tauri::generate_handler![
            get_open_file_path,
            read_file_content,
            set_recent_files,
            bookmarks::bookmark_create,
            bookmarks::bookmark_resolve
        ])
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let recent_menu = SubmenuBuilder::with_id(app, "recent", "Open Recent").build()?;
            fill_recent_menu(app.handle(), &recent_menu, &[])?;
            app.manage(RecentMenu(recent_menu.clone()));

            let file_menu = SubmenuBuilder::new(app, "File")
                .text("new", "New")
                .text("open", "Open…")
                .item(&recent_menu)
                .separator()
                .text("save", "Save")
                .text("save-as", "Save As…")
                .separator()
                // Custom items instead of the predefined close_window()/quit():
                // those act natively (`performClose:` / `terminate:`) and skip
                // the frontend's unsaved-changes prompt.
                .item(&MenuItemBuilder::with_id("close-tab", "Close Tab").accelerator("CmdOrCtrl+W").build(app)?)
                .build()?;

            let edit_menu = SubmenuBuilder::new(app, "Edit")
                .undo()
                .redo()
                .separator()
                .cut()
                .copy()
                .paste()
                .select_all()
                .build()?;

            let format_menu = SubmenuBuilder::new(app, "Format")
                .item(&MenuItemBuilder::with_id("heading-1", "Heading 1").accelerator("CmdOrCtrl+1").build(app)?)
                .item(&MenuItemBuilder::with_id("heading-2", "Heading 2").accelerator("CmdOrCtrl+2").build(app)?)
                .item(&MenuItemBuilder::with_id("heading-3", "Heading 3").accelerator("CmdOrCtrl+3").build(app)?)
                .item(&MenuItemBuilder::with_id("heading-4", "Heading 4").accelerator("CmdOrCtrl+4").build(app)?)
                .item(&MenuItemBuilder::with_id("heading-5", "Heading 5").accelerator("CmdOrCtrl+5").build(app)?)
                .item(&MenuItemBuilder::with_id("heading-6", "Heading 6").accelerator("CmdOrCtrl+6").build(app)?)
                .separator()
                .item(&MenuItemBuilder::with_id("bold", "Bold").accelerator("CmdOrCtrl+B").build(app)?)
                .item(&MenuItemBuilder::with_id("italic", "Italic").accelerator("CmdOrCtrl+I").build(app)?)
                .item(&MenuItemBuilder::with_id("strikethrough", "Strikethrough").accelerator("CmdOrCtrl+Shift+X").build(app)?)
                .item(&MenuItemBuilder::with_id("code", "Code").accelerator("CmdOrCtrl+E").build(app)?)
                .separator()
                .item(&MenuItemBuilder::with_id("link", "Link").accelerator("CmdOrCtrl+K").build(app)?)
                .item(&MenuItemBuilder::with_id("image", "Image").accelerator("CmdOrCtrl+Shift+K").build(app)?)
                .separator()
                .item(&MenuItemBuilder::with_id("blockquote", "Blockquote").accelerator("CmdOrCtrl+Shift+.").build(app)?)
                .item(&MenuItemBuilder::with_id("ordered-list", "Ordered List").accelerator("CmdOrCtrl+Shift+7").build(app)?)
                .item(&MenuItemBuilder::with_id("list", "Bullet List").accelerator("CmdOrCtrl+Shift+8").build(app)?)
                .item(&MenuItemBuilder::with_id("task-list", "Task List").accelerator("CmdOrCtrl+Shift+9").build(app)?)
                .build()?;

            let app_menu = SubmenuBuilder::new(app, "Markdown Live")
                .item(&MenuItemBuilder::with_id("about", "About Markdown Live").build(app)?)
                .separator()
                .item(&MenuItemBuilder::with_id("settings", "Settings…").accelerator("CmdOrCtrl+,").build(app)?)
                .separator()
                .services()
                .separator()
                .hide()
                .hide_others()
                .show_all()
                .separator()
                .item(&MenuItemBuilder::with_id("quit", "Quit Markdown Live").accelerator("CmdOrCtrl+Q").build(app)?)
                .build()?;

            let menu = MenuBuilder::new(app)
                .item(&app_menu)
                .item(&file_menu)
                .item(&edit_menu)
                .item(&format_menu)
                .build()?;

            app.set_menu(menu)?;

            app.on_menu_event(move |app_handle, event| {
                let id = event.id().0.as_str();
                match id {
                    "about" | "settings"
                    | "new" | "open" | "save" | "save-as"
                    | "close-tab" | "quit"
                    | "bold" | "italic" | "strikethrough" | "code"
                    | "link" | "image" | "blockquote"
                    | "ordered-list" | "list" | "task-list"
                    | "heading-1" | "heading-2" | "heading-3"
                    | "heading-4" | "heading-5" | "heading-6"
                    | "recent-clear" => {
                        let _ = app_handle.emit("menu-event", id);
                    }
                    _ if id.starts_with("recent:") => {
                        let _ = app_handle.emit("menu-event", id);
                    }
                    _ => {}
                }
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(move |_app_handle, _event| {
        // `RunEvent::Opened` (file opened via OS file associations, e.g. double-click)
        // only exists on macOS. On Windows/Linux the initial file is handled via argv
        // in the `run()` prologue above, so this block is macOS-only.
        #[cfg(target_os = "macos")]
        {
            if let RunEvent::Opened { urls } = &_event {
                for url in urls {
                    let file_path = if url.scheme() == "file" {
                        url.to_file_path().ok().map(|p| p.to_string_lossy().to_string())
                    } else {
                        Some(url.to_string())
                    };

                    if let Some(fp) = file_path {
                        if fp.ends_with(".md") || fp.ends_with(".markdown") || fp.ends_with(".txt") {
                            let state = _app_handle.state::<OpenFilePath>();
                            *state.0.lock().unwrap() = Some(fp.clone());
                            let _ = _app_handle.emit("open-file", &fp);
                        }
                    }
                }
            }
        }
    });
}
