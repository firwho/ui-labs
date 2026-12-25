//go:build sidecar

package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"os"
)

// Private stdin/stdout transport. No listening socket or credentials in arguments.
func main() {
	app := NewApp()
	defer app.shutdown(context.Background())
	input := bufio.NewScanner(os.Stdin)
	input.Buffer(make([]byte, 4096), 8<<20)
	output := json.NewEncoder(os.Stdout)
	for input.Scan() {
		var req struct {
			Method string            `json:"method"`
			Args   []json.RawMessage `json:"args"`
		}
		if json.Unmarshal(input.Bytes(), &req) != nil {
			_ = output.Encode(map[string]any{"error": "Invalid request"})
			continue
		}
		value, err := engineDispatch(app, req.Method, req.Args)
		if err != nil {
			_ = output.Encode(map[string]any{"error": err.Error()})
		} else {
			_ = output.Encode(map[string]any{"result": value})
		}
	}
}

func engineDispatch(a *App, method string, args []json.RawMessage) (any, error) {
	arg := func(i int) string {
		var value string
		if i < len(args) {
			_ = json.Unmarshal(args[i], &value)
		}
		return value
	}
	switch method {
	case "DiscordProfile":
		return a.DiscordProfile(), nil
	case "RefreshDiscordProfile":
		return a.RefreshDiscordProfile(), nil
	case "BeginDiscordLogin":
		return a.BeginDiscordLogin()
	case "LogoutDiscord":
		return nil, a.LogoutDiscord()
	case "CheckEntitlement":
		return a.CheckEntitlement(arg(0))
	case "CreatorMemberships":
		var force bool
		if len(args) > 0 {
			_ = json.Unmarshal(args[0], &force)
		}
		return a.CreatorMemberships(force)
	case "RedeemAccessCode":
		return a.RedeemAccessCode(arg(0))
	case "AuthorizeV1Download":
		return a.AuthorizeV1Download(arg(0), arg(1), arg(2))
	case "InstallV1Package":
		return nil, a.InstallV1Package(arg(0), arg(1), arg(2))
	case "PackageCatalog":
		return a.PackageCatalog()
	case "InstallerState":
		return a.InstallerState()
	case "InstallPackage":
		return nil, a.InstallPackage(arg(0))
	case "CancelPackageInstall":
		a.CancelPackageInstall()
		return nil, nil
	case "SetPackageGameFolder":
		return a.SetPackageGameFolder(arg(0), arg(1))
	case "CopyPackageAura":
		var text string
		a.copyText = func(value string) error { text = value; return nil }
		defer func() { a.copyText = nil }()
		err := a.CopyPackageAura(arg(0))
		return text, err
	case "ReadPreferences":
		return readPreferences()
	case "WritePreferences":
		if len(args) != 1 {
			return nil, errors.New("Invalid preferences")
		}
		return nil, writePreferences(args[0])
	default:
		return nil, errors.New("Unknown desktop command")
	}
}
