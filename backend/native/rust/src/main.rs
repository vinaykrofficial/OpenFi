//! OpenFi Native Rust Collector Core (zero external dependencies, pure std).
//! Implements the exact OpenWrt rpcd `unifi-lookout` protocol (`list` & `call <method>`)
//! for JIDU 6101 / 6J01 / 6J11 (MediaTek mt76 & Qualcomm ath11k) and generic OpenWrt targets.

use std::env;
use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};

const RUNTIME_DIR: &str = "/tmp/unifi-lookout";

fn now_ts() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn read_str(path: &str) -> String {
    fs::read_to_string(path)
        .map(|s| s.trim().to_string())
        .unwrap_or_default()
}

fn json_esc(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            _ => out.push(c),
        }
    }
    out
}

fn detect_platform() -> (String, String, String, String) {
    let model = {
        let dt = read_str("/proc/device-tree/model");
        if !dt.is_empty() {
            dt.trim_matches('\0').to_string()
        } else {
            "OpenWrt Router".to_string()
        }
    };
    let lower = model.to_lowercase();
    let family = if lower.contains("6101") {
        "JIDU-6101"
    } else if lower.contains("6j01") {
        "JIDU-6J01"
    } else if lower.contains("6j11") {
        "JIDU-6J11"
    } else {
        "generic"
    }
    .to_string();

    let mut chipset = "unknown";
    let mut driver = "unknown";
    if let Ok(entries) = fs::read_dir("/sys/module") {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name == "ath11k" || name == "ath11k_pci" {
                chipset = "qualcomm";
                driver = "ath11k";
                break;
            }
            if name == "mt76" || name == "mt7915e" || name == "mt7986" {
                chipset = "mediatek";
                driver = "mt76";
            }
        }
    }

    (family, chipset.to_string(), driver.to_string(), model)
}

fn read_mem() -> (u64, u64, u64) {
    let raw = read_str("/proc/meminfo");
    let mut total_kb: u64 = 1;
    let mut avail_kb: u64 = 0;
    for line in raw.lines() {
        if let Some(rest) = line.strip_prefix("MemTotal:") {
            total_kb = rest.split_whitespace().next().and_then(|v| v.parse().ok()).unwrap_or(1);
        } else if let Some(rest) = line.strip_prefix("MemAvailable:") {
            avail_kb = rest.split_whitespace().next().and_then(|v| v.parse().ok()).unwrap_or(0);
        }
    }
    if avail_kb == 0 {
        avail_kb = total_kb;
    }
    let used_kb = total_kb.saturating_sub(avail_kb);
    let pct = (used_kb * 100) / total_kb.max(1);
    (used_kb / 1024, avail_kb / 1024, pct)
}

fn read_swap() -> (u64, u64, bool) {
    let raw = read_str("/proc/meminfo");
    let mut total_kb: u64 = 0;
    let mut free_kb: u64 = 0;
    for line in raw.lines() {
        if let Some(rest) = line.strip_prefix("SwapTotal:") {
            total_kb = rest.split_whitespace().next().and_then(|v| v.parse().ok()).unwrap_or(0);
        } else if let Some(rest) = line.strip_prefix("SwapFree:") {
            free_kb = rest.split_whitespace().next().and_then(|v| v.parse().ok()).unwrap_or(0);
        }
    }
    let used_kb = total_kb.saturating_sub(free_kb);
    (used_kb / 1024, total_kb / 1024, total_kb > 0)
}

fn read_temp_c() -> u64 {
    for p in &[
        "/sys/class/thermal/thermal_zone0/temp",
        "/sys/class/hwmon/hwmon0/temp1_input",
    ] {
        if let Ok(v) = read_str(p).parse::<u64>() {
            return if v > 1000 { v / 1000 } else { v };
        }
    }
    0
}

fn read_uptime_sec() -> u64 {
    read_str("/proc/uptime")
        .split_whitespace()
        .next()
        .and_then(|v| v.parse::<f64>().ok())
        .map(|f| f as u64)
        .unwrap_or(0)
}

fn read_load_avg() -> (f64, f64, f64) {
    let raw = read_str("/proc/loadavg");
    let mut it = raw.split_whitespace();
    let l1 = it.next().and_then(|v| v.parse().ok()).unwrap_or(0.0);
    let l5 = it.next().and_then(|v| v.parse().ok()).unwrap_or(0.0);
    let l15 = it.next().and_then(|v| v.parse().ok()).unwrap_or(0.0);
    (l1, l5, l15)
}

fn read_conntrack() -> (u64, u64) {
    let used = read_str("/proc/sys/net/netfilter/nf_conntrack_count").parse().unwrap_or(0);
    let max = read_str("/proc/sys/net/netfilter/nf_conntrack_max").parse().unwrap_or(16384);
    (used, max)
}

fn detect_ports_json() -> String {
    let mut parts = Vec::new();
    if let Ok(entries) = fs::read_dir("/sys/class/net") {
        let mut names: Vec<String> = entries
            .flatten()
            .map(|e| e.file_name().to_string_lossy().to_string())
            .filter(|n| n == "wan" || n.starts_with("lan") || n.starts_with("eth"))
            .collect();
        names.sort();
        for dev in names {
            let base = format!("/sys/class/net/{}", dev);
            let up = read_str(&format!("{}/operstate", base)) == "up";
            let speed: i64 = read_str(&format!("{}/speed", base)).parse().unwrap_or(0);
            let duplex = {
                let d = read_str(&format!("{}/duplex", base));
                if d.is_empty() { "unknown".to_string() } else { d }
            };
            let rx: u64 = read_str(&format!("{}/statistics/rx_bytes", base)).parse().unwrap_or(0);
            let tx: u64 = read_str(&format!("{}/statistics/tx_bytes", base)).parse().unwrap_or(0);
            let role = if dev == "wan" || dev == "eth0" { "wan" } else { "lan" };
            parts.push(format!(
                r#"{{"id":"{}","role":"{}","up":{},"speed_mbps":{},"duplex":"{}","rx_bytes":{},"tx_bytes":{}}}"#,
                json_esc(&dev),
                role,
                up,
                speed.max(0),
                json_esc(&duplex),
                rx,
                tx
            ));
        }
    }
    format!("[{}]", parts.join(","))
}

fn status_json() -> String {
    let (family, chipset, driver, model) = detect_platform();
    let (ram_used, ram_avail, ram_pct) = read_mem();
    let (swap_used, swap_total, swap_active) = read_swap();
    let (l1, l5, l15) = read_load_avg();
    let (ct_used, ct_max) = read_conntrack();
    format!(
        r#"{{"ts":{},"collector":"rust-native","platform":{{"family":"{}","chipset":"{}","wireless_driver":"{}","model":"{}"}},"ports":{},"health":{{"ram_pct":{},"ram_used_mb":{},"ram_avail_mb":{},"ram_total_mb":{},"swap_active":{},"swap_used_mb":{},"swap_total_mb":{},"temp_c":{},"conntrack_used":{},"conntrack_max":{},"uptime_sec":{},"load_avg":[{:.2},{:.2},{:.2}]}}}}"#,
        now_ts(),
        json_esc(&family),
        json_esc(&chipset),
        json_esc(&driver),
        json_esc(&model),
        detect_ports_json(),
        ram_pct,
        ram_used,
        ram_avail,
        ram_used + ram_avail,
        swap_active,
        swap_used,
        swap_total,
        read_temp_c(),
        ct_used,
        ct_max,
        read_uptime_sec(),
        l1,
        l5,
        l15
    )
}

fn clients_json() -> String {
    let raw = read_str("/tmp/dhcp.leases");
    let mut rows = Vec::new();
    for line in raw.lines() {
        let mut it = line.split_whitespace();
        let _exp = it.next();
        let (Some(mac), Some(ip), Some(host)) = (it.next(), it.next(), it.next()) else {
            continue;
        };
        let name = if host == "*" { ip } else { host };
        rows.push(format!(
            r#"{{"id":"{}","mac":"{}","ip":"{}","name":"{}","online":true}}"#,
            json_esc(&mac.to_lowercase()),
            json_esc(&mac.to_uppercase()),
            json_esc(ip),
            json_esc(name)
        ));
    }
    format!(r#"{{"ts":{},"collector":"rust-native","clients":[{}]}}"#, now_ts(), rows.join(","))
}

fn serve_cached_or(file_name: &str, fallback: String) -> String {
    let path = format!("{}/{}", RUNTIME_DIR, file_name);
    if let Ok(raw) = fs::read_to_string(path) {
        if !raw.trim().is_empty() {
            return raw;
        }
    }
    fallback
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let cmd = args.get(1).map(|s| s.as_str()).unwrap_or("");
    match cmd {
        "list" => println!(
            r#"{{"status":{{}},"traffic":{{"range":"str"}},"clients":{{}},"client_action":{{"mac":"str","action":"str","value":"str"}},"radios":{{}},"topology":{{}},"connections":{{}},"datamap":{{"range":"str"}},"insights":{{}},"adguard":{{"action":"str"}},"adblock_lean":{{"action":"str"}},"logs":{{}}}}"#
        ),
        "call" => {
            let method = args.get(2).map(|s| s.as_str()).unwrap_or("");
            let out = match method {
                "status" => status_json(),
                "clients" => clients_json(),
                "traffic" => serve_cached_or("traffic.json", format!(r#"{{"ts":{},"collector":"rust-native","5m":[]}}"#, now_ts())),
                "radios" => serve_cached_or("radios.json", format!(r#"{{"ts":{},"collector":"rust-native","radios":[]}}"#, now_ts())),
                "topology" => serve_cached_or("topology.json", status_json()),
                "connections" => serve_cached_or("connections.json", format!(r#"{{"ts":{},"collector":"rust-native","connections":[]}}"#, now_ts())),
                "datamap" => serve_cached_or("datamap.json", format!(r#"{{"ts":{},"collector":"rust-native","top_destinations":[]}}"#, now_ts())),
                "insights" => serve_cached_or("insights.json", format!(r#"{{"ts":{},"collector":"rust-native","daily":[],"outages":[]}}"#, now_ts())),
                "adguard" => serve_cached_or("adguard.json", r#"{"installed":false,"running":false}"#.to_string()),
                "adblock_lean" => serve_cached_or("adblock_lean.json", r#"{"installed":false,"running":false}"#.to_string()),
                "logs" => serve_cached_or("logs.json", format!(r#"{{"ts":{},"collector":"rust-native","logs":[]}}"#, now_ts())),
                "client_action" => r#"{"ok":false,"error":"use_rpcd_wrapper_for_actions"}"#.to_string(),
                _ => format!(r#"{{"error":"unknown_method","method":"{}"}}"#, json_esc(method)),
            };
            println!("{}", out);
        }
        "--version" => println!("openfi-collector 0.1.0 (rust-native)"),
        _ => println!(r#"{{"error":"usage: openfi-collector <list|call <method>|--version>"}}"#),
    }
}
