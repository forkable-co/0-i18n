//! Rust conformance harness. Loads conformance/fixtures/*.json and runs each case through the
//! zero-i18n runtime (pinned in Cargo.toml / runtime-revs.env), asserting output == expected.
//!
//!   cargo run                 # mismatches fail
//!   STRICT=1 cargo run        # additionally fail if any case could not run (CI uses this)

use std::{collections::BTreeMap, env, fs, path::PathBuf, process::ExitCode};

use serde::Deserialize;
use serde_json::Value;
use zero_i18n::I18n;

#[derive(Deserialize)]
struct Fixture {
    cases: Vec<Case>,
}

#[derive(Deserialize)]
struct Case {
    name: String,
    locale: String,
    app: String,
    catalogs: BTreeMap<String, Vec<Vec<String>>>,
    call: Call,
    expected: String,
}

#[derive(Deserialize)]
struct Call {
    #[serde(rename = "fn")]
    func: String,
    context: Option<String>,
    source: String,
    count: Option<i64>,
    args: Option<BTreeMap<String, Value>>,
}

enum Outcome {
    Pass,
    Fail(String),
}

fn value_to_string(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        other => other.to_string(),
    }
}

/// Build the embedded `(locale, common_tsv, app_tsv)` set from a case's inline catalogs.
fn embedded(case: &Case) -> Vec<(String, String, String)> {
    let mut by_locale: BTreeMap<String, (String, String)> = BTreeMap::new();
    for (key, rows) in &case.catalogs {
        let Some((locale, name)) = key.split_once('/') else {
            continue;
        };
        let tsv = rows
            .iter()
            .map(|r| r.join("\t"))
            .collect::<Vec<_>>()
            .join("\n");
        let entry = by_locale.entry(locale.to_string()).or_default();
        if name == "common" {
            entry.0 = tsv;
        } else if name == case.app {
            entry.1 = tsv;
        }
    }
    by_locale
        .into_iter()
        .map(|(loc, (common, app))| (loc, common, app))
        .collect()
}

fn run_case(case: &Case) -> Outcome {
    let owned = embedded(case);
    let refs: Vec<(&str, &str, &str)> = owned
        .iter()
        .map(|(l, c, a)| (l.as_str(), c.as_str(), a.as_str()))
        .collect();
    let i18n = I18n::new(&refs, &case.locale);

    let args_owned: Vec<(String, String)> = case
        .call
        .args
        .as_ref()
        .map(|m| m.iter().map(|(k, v)| (k.clone(), value_to_string(v))).collect())
        .unwrap_or_default();

    let call = &case.call;
    let got = match call.func.as_str() {
        "tn" => {
            let extra: Vec<(&str, &str)> = args_owned
                .iter()
                .filter(|(k, _)| k != "n")
                .map(|(k, v)| (k.as_str(), v.as_str()))
                .collect();
            i18n.tn_args(&call.source, call.count.unwrap_or(0), &extra)
        }
        f => {
            let args: Vec<(&str, &str)> =
                args_owned.iter().map(|(k, v)| (k.as_str(), v.as_str())).collect();
            match (f, call.context.as_deref()) {
                ("tc", ctx) => i18n.tc(ctx.unwrap_or(""), &call.source, &args),
                ("t", Some(ctx)) => i18n.tc(ctx, &call.source, &args),
                ("t", None) => i18n.tf(&call.source, &args),
                (other, _) => return Outcome::Fail(format!("unknown call fn '{other}'")),
            }
        }
    };

    if got == case.expected {
        Outcome::Pass
    } else {
        Outcome::Fail(format!("got {got:?}, want {:?}", case.expected))
    }
}

fn fixtures_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..").join("fixtures")
}

fn main() -> ExitCode {
    let _strict = env::var("STRICT").as_deref() == Ok("1"); // no "pending" state once wired
    let (mut pass, mut fail) = (0u32, 0u32);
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
                Outcome::Fail(why) => {
                    fail += 1;
                    failures.push(format!("{}: {why}", case.name));
                }
            }
        }
    }

    println!("rust conformance: {pass} passed, {fail} failed");
    for f in &failures {
        eprintln!("  ✗ {f}");
    }
    if fail > 0 {
        ExitCode::FAILURE
    } else {
        ExitCode::SUCCESS
    }
}
