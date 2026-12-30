// Future Rust drop-in collector implementing the rpcd `unifi-lookout` contract.
use std::env;

fn main() {
    let args: Vec<String> = env::args().collect();
    let cmd = args.get(1).map(|s| s.as_str()).unwrap_or("");
    match cmd {
        "list" => println!(
            r#"{{"status":{{}},"traffic":{{"range":"str"}},"clients":{{}},"client_action":{{"mac":"str","action":"str","value":"str"}},"radios":{{}},"topology":{{}},"connections":{{}},"datamap":{{"range":"str"}},"insights":{{}},"adguard":{{}},"adblock_lean":{{}},"logs":{{}}}}"#
        ),
        "call" => {
            let method = args.get(2).map(|s| s.as_str()).unwrap_or("");
            println!(r#"{{"collector":"rust-native-stub","method":"{}","status":"scaffold_ready"}}"#, method);
        }
        _ => println!(r#"{{"error":"missing command (expected list|call)"}}"#),
    }
}
