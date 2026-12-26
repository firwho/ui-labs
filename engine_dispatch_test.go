//go:build sidecar && windows

package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestEngineRejectsUnknownCommands(t *testing.T) {
	a := NewApp()
	for _, method := range []string{"ReadFile", "WriteFile", "Run", "__proto__", "Greet"} {
		if _, err := engineDispatch(a, method, nil); err == nil {
			t.Fatalf("allowed %s", method)
		}
	}
}
func TestPreferencesCannotGrantRightsAndRoundTrip(t *testing.T) {
	t.Setenv("APPDATA", t.TempDir())
	if err := writePreferences([]byte(`{"subscribed":true}`)); err == nil {
		t.Fatal("accepted entitlement")
	}
	if err := writePreferences([]byte(`{"theme":"light","sidebarCollapsed":true}`)); err != nil {
		t.Fatal(err)
	}
	value, err := readPreferences()
	if err != nil || value["theme"] != "light" {
		t.Fatal("preferences round trip failed")
	}
	path, _ := preferencesPath()
	if _, err = os.Stat(filepath.Join(filepath.Dir(path), "session.dat")); !os.IsNotExist(err) {
		t.Fatal("preferences touched session")
	}
	a := NewApp()
	if _, err = engineDispatch(a, "WritePreferences", []json.RawMessage{json.RawMessage(`{"roles":["gold"]}`)}); err == nil {
		t.Fatal("RPC accepted roles")
	}
}

func TestV1ArgumentsRejectedBeforeDispatch(t *testing.T) {
	for method, raw := range map[string][]string{
		"CreatorMemberships":  {"[]", "[null]", "[1]"},
		"RedeemAccessCode":    {"[]", "[123]"},
		"AuthorizeV1Download": {`["demo",null,"stable"]`, `["demo","","nightly"]`},
		"InstallV1Package":    {`["demo","v1","stable"]`, `["demo","","stable","midnight"]`, `["demo","v1","stable","unknown"]`},
	} {
		for _, input := range raw {
			var args []json.RawMessage
			if err := json.Unmarshal([]byte(input), &args); err != nil {
				t.Fatal(err)
			}
			if _, err := engineDispatch(nil, method, args); err == nil {
				t.Errorf("%s accepted %s", method, input)
			}
		}
	}
}
