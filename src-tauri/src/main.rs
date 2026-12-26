#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
    io::{BufRead, BufReader, Write},
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
    sync::Mutex,
};
use tauri::Manager;
use tauri_plugin_clipboard_manager::ClipboardExt;

struct Engine {
    child: Child,
    input: Option<ChildStdin>,
    output: BufReader<ChildStdout>,
}
impl Engine {
    fn start() -> Result<Self, String> {
        let dir = std::env::current_exe()
            .map_err(|_| "Cannot locate application")?
            .parent()
            .ok_or("Invalid app path")?
            .to_owned();
        let name = if cfg!(windows) {
            "firwho-engine.exe"
        } else {
            "firwho-engine"
        };
        let packaged = dir.join(name);
        let path = if cfg!(debug_assertions) {
            std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("binaries")
                .join(format!(
                    "firwho-engine-{}{}",
                    env!("ENGINE_TARGET"),
                    if cfg!(windows) { ".exe" } else { "" }
                ))
        } else {
            packaged
        };
        let mut command = Command::new(path);
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000);
        }
        let mut child = command.spawn().map_err(|_| "Cannot start UI Labs engine")?;
        let input = child.stdin.take();
        let output = BufReader::new(child.stdout.take().ok_or("Engine output unavailable")?);
        Ok(Self {
            child,
            input,
            output,
        })
    }
    fn call(&mut self, method: &str, args: serde_json::Value) -> Result<serde_json::Value, String> {
        let allowed = [
            "DiscordProfile",
            "RefreshDiscordProfile",
            "BeginDiscordLogin",
            "LogoutDiscord",
            "CheckEntitlement",
            "CreatorMemberships",
            "RedeemAccessCode",
            "AuthorizeV1Download",
            "InstallV1Package",
            "PackageCatalog",
            "InstallerState",
            "InstallPackage",
            "CancelPackageInstall",
            "SetPackageGameFolder",
            "CopyPackageAura",
            "ReadPreferences",
            "WritePreferences",
        ];
        if !allowed.contains(&method) || !args.is_array() {
            return Err("Unknown desktop command".into());
        }
        let values = args.as_array().ok_or("Invalid arguments")?;
        let valid = match method {
            "CreatorMemberships" => values.len() == 1 && values[0].is_boolean(),
            "RedeemAccessCode" => {
                values.len() == 1 && values[0].as_str().is_some_and(|s| s.len() == 13)
            }
            "AuthorizeV1Download" | "InstallV1Package" => {
                let install = method == "InstallV1Package";
                values.len() == (if install { 4 } else { 3 })
                    && values
                        .iter()
                        .all(|v| v.as_str().is_some_and(|s| s.len() <= 128))
                    && matches!(values[2].as_str(), Some("stable" | "beta"))
                    && (!install
                        || (!values[1].as_str().unwrap_or_default().is_empty()
                            && !values[3].as_str().unwrap_or_default().is_empty()))
            }
            _ => true,
        };
        if !valid {
            return Err("Invalid desktop arguments".into());
        }
        let line = serde_json::to_vec(&serde_json::json!({"method":method,"args":args}))
            .map_err(|_| "Invalid request")?;
        if line.len() > 32768 {
            return Err("Request too large".into());
        }
        let input = self.input.as_mut().ok_or("Engine closed")?;
        input
            .write_all(&line)
            .and_then(|_| input.write_all(b"\n"))
            .and_then(|_| input.flush())
            .map_err(|_| "Engine connection closed")?;
        let mut reply = String::new();
        if self
            .output
            .read_line(&mut reply)
            .map_err(|_| "Cannot read engine response")?
            == 0
        {
            return Err("Engine stopped".into());
        }
        if reply.len() > 8 * 1024 * 1024 {
            return Err("Engine response too large".into());
        }
        let data: serde_json::Value =
            serde_json::from_str(&reply).map_err(|_| "Invalid engine response")?;
        if let Some(error) = data.get("error").and_then(|v| v.as_str()) {
            return Err(error.to_owned());
        }
        Ok(data["result"].clone())
    }
}
impl Drop for Engine {
    fn drop(&mut self) {
        self.input.take();
        let _ = self.child.wait();
    }
}
struct EngineState(Mutex<Option<Engine>>);

#[tauri::command]
async fn engine_call(
    app: tauri::AppHandle,
    method: String,
    args: serde_json::Value,
) -> Result<serde_json::Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<EngineState>();
        let mut guard = state.0.lock().map_err(|_| "Engine unavailable")?;
        let value = guard
            .as_mut()
            .ok_or("Engine unavailable")?
            .call(&method, args)?;
        if method == "CopyPackageAura" {
            app.clipboard()
                .write_text(value.as_str().ok_or("Invalid aura")?)
                .map_err(|_| "Clipboard unavailable")?;
            return Ok(serde_json::Value::Null);
        }
        Ok(value)
    })
    .await
    .map_err(|_| "Desktop operation failed")?
}

fn main() {
    let app = tauri::Builder::default()
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::SIZE
                        | tauri_plugin_window_state::StateFlags::POSITION
                        | tauri_plugin_window_state::StateFlags::MAXIMIZED,
                )
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app| {
            let engine = Engine::start().map_err(std::io::Error::other)?;
            app.manage(EngineState(Mutex::new(Some(engine))));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![engine_call])
        .build(tauri::generate_context!())
        .expect("Unable to start UI Labs");
    app.run(|app, event| {
        if let tauri::RunEvent::Exit = event {
            if let Ok(mut guard) = app.state::<EngineState>().0.lock() {
                guard.take();
            }
        }
    });
}
