//! Rust conformance harness. Loads conformance/fixtures/*.json and runs each case through the
//! zero-i18n runtime, asserting output == expected. Builds and runs standalone today; the real
//! runtime call is marked TODO(wire-runtime).
//!
//!   cargo run                 # pending cases reported, exit 0 (scaffold mode)
//!   STRICT=1 cargo run        # pending cases fail (use once zero-i18n is wired)

use std::{env, fs, path::PathBuf, process::ExitCode};

use serde::Deserialize;

#[derive(Deserialize)]
struct Fixture {
    cases: Vec<Case>,
}

#[derive(Deserialize)]
struct Case {
    name: String,
    expected: String,
    // The remaining fields (locale, app, catalogs, call) are consumed by the runtime once wired;
    // serde ignores unknown fields by default, so they need no mirror here yet.
}

#[allow(dead_code)] // Pass/Fail are constructed once run_case is wired to the real runtime.
enum Outcome {
    Pass,
    Fail(String),
    Pending,
}

fn run_case(_c: &Case) -> Outcome {
    // TODO(wire-runtime): build a zero_i18n catalog set from the case's `catalogs`, call
    // t / tc / tn per `call`, and compare with `expected`. Until then every case is Pending.
    Outcome::Pending
}

fn fixtures_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("fixtures")
}

fn main() -> ExitCode {
    let strict = env::var("STRICT").as_deref() == Ok("1");
    let (mut pass, mut fail, mut pending) = (0u32, 0u32, 0u32);
    let mut failures: Vec<String> = Vec::new();

    let dir = fixtures_dir();
    let entries = match fs::read_dir(&dir) {
        Ok(e) => e,
        Err(e) => {
            eprintln!("error: cannot read {}: {e}", dir.display());
            return ExitCode::FAILURE;
        }
    };

    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) != Some("json") {
            continue;
        }
        let text = match fs::read_to_string(&path) {
            Ok(t) => t,
            Err(e) => {
                failures.push(format!("{}: {e}", path.display()));
                fail += 1;
                continue;
            }
        };
        let fixture: Fixture = match serde_json::from_str(&text) {
            Ok(f) => f,
            Err(e) => {
                failures.push(format!("{}: invalid JSON: {e}", path.display()));
                fail += 1;
                continue;
            }
        };
        for case in &fixture.cases {
            match run_case(case) {
                Outcome::Pass => pass += 1,
                Outcome::Pending => pending += 1,
                Outcome::Fail(got) => {
                    fail += 1;
                    failures.push(format!("{}: got {got:?}, want {:?}", case.name, case.expected));
                }
            }
        }
    }

    println!("rust conformance: {pass} passed, {fail} failed, {pending} pending (runtime not wired)");
    for f in &failures {
        eprintln!("  ✗ {f}");
    }

    if fail > 0 {
        return ExitCode::FAILURE;
    }
    if pending > 0 && strict {
        eprintln!("pending cases are failures under STRICT=1");
        return ExitCode::FAILURE;
    }
    ExitCode::SUCCESS
}
