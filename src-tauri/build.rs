fn main() {
    println!(
        "cargo:rustc-env=ENGINE_TARGET={}",
        std::env::var("TARGET").unwrap()
    );
    tauri_build::build()
}
