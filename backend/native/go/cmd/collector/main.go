package main

import (
	"encoding/json"
	"fmt"
	"os"
	"time"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Println(`{"error":"missing command (expected list|call)"}`)
		os.Exit(1)
	}
	switch os.Args[1] {
	case "list":
		fmt.Println(`{"status":{},"traffic":{"range":"str"},"clients":{},"client_action":{"mac":"str","action":"str","value":"str"},"radios":{},"topology":{},"connections":{},"datamap":{"range":"str"},"insights":{},"adguard":{},"adblock_lean":{},"logs":{}}`)
	case "call":
		method := ""
		if len(os.Args) >= 3 {
			method = os.Args[2]
		}
		out := map[string]any{
			"collector": "go-native-stub",
			"method":    method,
			"ts":        time.Now().Unix(),
			"status":    "scaffold_ready",
		}
		_ = json.NewEncoder(os.Stdout).Encode(out)
	}
}
