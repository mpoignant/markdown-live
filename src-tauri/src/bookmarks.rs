//! Security-scoped bookmarks.
//!
//! Under the macOS App Sandbox, access to a file or folder picked by the user
//! lasts until the app quits. To reopen it on the next launch (recent files,
//! tab restore, folders granted for images) the app stores a security-scoped
//! bookmark and resolves it at startup, which hands the access back.
//!
//! Bookmarks travel to the frontend as base64 strings. On other platforms there
//! is no sandbox: the frontend keeps plain paths and never calls these commands.

use serde::Serialize;

#[derive(Serialize)]
pub struct ResolvedBookmark {
    /// Current location of the item (it may have moved since the bookmark was made).
    pub path: String,
    /// A fresh bookmark, present when the stored one was stale and should be replaced.
    pub bookmark: Option<String>,
}

#[cfg(target_os = "macos")]
mod imp {
    use super::ResolvedBookmark;
    use base64::{engine::general_purpose::STANDARD, Engine};
    use objc2::rc::Retained;
    use objc2::runtime::Bool;
    use objc2_foundation::{
        NSData, NSError, NSString, NSURLBookmarkCreationOptions, NSURLBookmarkResolutionOptions,
        NSURL,
    };
    use std::collections::HashMap;
    use std::sync::Mutex;

    /// URLs whose security scope is currently open. Access stays valid for the
    /// life of the process; the URLs are kept so each scope is opened once and
    /// balanced if it is resolved again.
    #[derive(Default)]
    pub struct AccessedUrls(Mutex<HashMap<String, SendUrl>>);

    struct SendUrl(Retained<NSURL>);
    // NSURL is immutable, and the scope calls are thread-safe.
    unsafe impl Send for SendUrl {}

    fn describe(e: &NSError) -> String {
        e.localizedDescription().to_string()
    }

    fn make_bookmark(url: &NSURL) -> Result<String, String> {
        let data = url
            .bookmarkDataWithOptions_includingResourceValuesForKeys_relativeToURL_error(
                NSURLBookmarkCreationOptions::WithSecurityScope,
                None,
                None,
            )
            .map_err(|e| describe(&e))?;
        Ok(STANDARD.encode(data.to_vec()))
    }

    pub fn create(path: &str) -> Result<String, String> {
        let url = NSURL::fileURLWithPath(&NSString::from_str(path));
        make_bookmark(&url)
    }

    pub fn resolve(bookmark: &str, accessed: &AccessedUrls) -> Result<ResolvedBookmark, String> {
        let bytes = STANDARD.decode(bookmark).map_err(|e| e.to_string())?;
        let data = NSData::with_bytes(&bytes);

        let mut stale = Bool::NO;
        let url = unsafe {
            NSURL::URLByResolvingBookmarkData_options_relativeToURL_bookmarkDataIsStale_error(
                &data,
                NSURLBookmarkResolutionOptions::WithSecurityScope,
                None,
                &mut stale,
            )
        }
        .map_err(|e| describe(&e))?;

        let path = url
            .path()
            .ok_or_else(|| "bookmark does not point to a file".to_string())?
            .to_string();

        // Keep the new scope open for the rest of the session. If this item was
        // already resolved, release the previous scope so the count stays at one.
        unsafe { url.startAccessingSecurityScopedResource() };
        let previous = accessed
            .0
            .lock()
            .unwrap()
            .insert(path.clone(), SendUrl(url.clone()));
        if let Some(previous) = previous {
            unsafe { previous.0.stopAccessingSecurityScopedResource() };
        }

        // A stale bookmark still resolved: renew it while access is open.
        let bookmark = if stale.as_bool() { make_bookmark(&url).ok() } else { None };
        Ok(ResolvedBookmark { path, bookmark })
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn create_then_resolve_round_trips() {
            let dir = std::env::temp_dir().join(format!("ml-bookmark-{}", std::process::id()));
            std::fs::create_dir_all(&dir).unwrap();
            let file = dir.join("note.md");
            std::fs::write(&file, "# hi").unwrap();
            let expected = std::fs::canonicalize(&file).unwrap();

            let bookmark = create(file.to_str().unwrap()).expect("create");
            let accessed = AccessedUrls::default();
            let resolved = resolve(&bookmark, &accessed).expect("resolve");
            assert_eq!(std::fs::canonicalize(&resolved.path).unwrap(), expected);
            assert!(resolved.bookmark.is_none());

            // Resolving twice must not panic or leak a second scope.
            resolve(&bookmark, &accessed).expect("resolve again");
            assert_eq!(accessed.0.lock().unwrap().len(), 1);

            assert!(resolve("not base64!", &accessed).is_err());
            std::fs::remove_dir_all(&dir).ok();
        }

        #[test]
        fn create_fails_for_missing_path() {
            assert!(create("/nonexistent/definitely/missing.md").is_err());
        }
    }
}

#[cfg(not(target_os = "macos"))]
mod imp {
    use super::ResolvedBookmark;

    #[derive(Default)]
    pub struct AccessedUrls;

    pub fn create(_path: &str) -> Result<String, String> {
        Err("security-scoped bookmarks are only available on macOS".into())
    }

    pub fn resolve(_bookmark: &str, _accessed: &AccessedUrls) -> Result<ResolvedBookmark, String> {
        Err("security-scoped bookmarks are only available on macOS".into())
    }
}

pub use imp::AccessedUrls;

#[tauri::command]
pub fn bookmark_create(path: String) -> Result<String, String> {
    imp::create(&path)
}

#[tauri::command]
pub fn bookmark_resolve(
    bookmark: String,
    accessed: tauri::State<AccessedUrls>,
) -> Result<ResolvedBookmark, String> {
    imp::resolve(&bookmark, &accessed)
}
