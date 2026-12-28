// The app is the website's pages in a window. The plugins give the pages in src/device.ts what a browser would:
// opening links, saving files, copying, sharing and downloading videos.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_sharekit::init())
        .plugin(tauri_plugin_upload::init())
        .run(tauri::generate_context!())
        .expect("the app could not start");
}
