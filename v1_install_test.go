//go:build windows

package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func buildTestAddonZip(t *testing.T) ([]byte, string) {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	f, err := zw.Create("Interface/AddOns/TestAddon/TestAddon.toc")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := f.Write([]byte("## Interface: 110000\n## Title: TestAddon\n")); err != nil {
		t.Fatal(err)
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	data := buf.Bytes()
	sum := sha256.Sum256(data)
	return data, hex.EncodeToString(sum[:])
}

func TestInstallV1PackageStreamsVerifiesAndBacksUpAddons(t *testing.T) {
	zipBytes, zipHash := buildTestAddonZip(t)

	wowDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(wowDir, "Wow.exe"), []byte("exe"), 0600); err != nil {
		t.Fatal(err)
	}
	oldAddonDir := filepath.Join(wowDir, "Interface", "AddOns", "TestAddon")
	if err := os.MkdirAll(oldAddonDir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(oldAddonDir, "old.lua"), []byte("-- old"), 0600); err != nil {
		t.Fatal(err)
	}

	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/v1/downloads/authorize":
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]any{
				"storage":        "github",
				"packId":         "firwho-dps-color",
				"versionId":      "v1",
				"version":        "1.0.0",
				"gameId":         "midnight",
				"channel":        "stable",
				"sha256":         zipHash,
				"size":           len(zipBytes),
				"streamEndpoint": "/v1/downloads/stream",
				"parts":          []any{},
			})
		case "/v1/downloads/stream":
			w.Header().Set("Content-Type", "application/octet-stream")
			w.Header().Set("X-Firwho-Session", "rotated-stream-session")
			_, _ = w.Write(zipBytes)
		default:
			t.Errorf("unexpected path: %s", r.URL.Path)
			w.WriteHeader(http.StatusNotFound)
		}
	})
	a.installer.dataDir = t.TempDir()
	if _, err := a.SetPackageGameFolder("midnight", wowDir); err != nil {
		t.Fatal(err)
	}

	taskID, err := a.InstallV1Package("firwho-dps-color", "v1", "stable", "midnight")
	if err != nil {
		t.Fatal(err)
	}
	a.installer.mu.Lock()
	done := a.installer.done
	a.installer.mu.Unlock()
	<-done

	state, err := a.InstallerState()
	if err != nil {
		t.Fatal(err)
	}
	if state.Task == nil || taskID == "" || state.Task.TaskID != taskID || state.Task.GameID != "midnight" || state.Task.Phase != "completed" {
		t.Fatalf("expected completed task, got %#v", state.Task)
	}
	if len(state.Installed) != 1 || state.Installed[0].Package.ID != "firwho-dps-color" {
		t.Fatalf("unexpected installed receipts: %#v", state.Installed)
	}
	if state.Installed[0].Backup == "" {
		t.Fatal("expected backup path to be recorded")
	}
	if _, err := os.Stat(filepath.Join(oldAddonDir, "TestAddon.toc")); err != nil {
		t.Fatalf("new addon file missing: %v", err)
	}
	if a.auth.session != "rotated-stream-session" {
		t.Fatalf("expected rotated stream session to be persisted, got %s", a.auth.session)
	}
}

func TestV1RejectMismatchedReleaseBeforeFileAccess(t *testing.T) {
	for _, field := range []string{"packId", "versionId", "gameId", "channel"} {
		t.Run(field, func(t *testing.T) {
			a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path != "/v1/downloads/authorize" {
					t.Errorf("unexpected download: %s", r.URL.Path)
				}
				var req map[string]string
				if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req["gameId"] != "midnight" {
					t.Error("missing selected game")
				}
				req[field] = "different"
				req["version"] = "1"
				_ = json.NewEncoder(w).Encode(req)
			})
			err := a.performV1Package(context.Background(), "demo", "v1", "stable", "midnight")
			if err == nil || !strings.Contains(err.Error(), "другой выпуск") {
				t.Fatalf("expected release mismatch: %v", err)
			}
		})
	}
}

func TestInstallV1AuraAndCopyDoesNotOverwriteUIReceipt(t *testing.T) {
	auraBytes := []byte("!WA:2!1234567890abcdef")
	sum := sha256.Sum256(auraBytes)
	auraHash := hex.EncodeToString(sum[:])

	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/v1/downloads/authorize":
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]any{
				"storage":        "github",
				"packId":         "firwho-warlock-aura",
				"kind":           "aura",
				"versionId":      "a1",
				"version":        "1.2.0",
				"gameId":         "wrath-classic",
				"channel":        "stable",
				"sha256":         auraHash,
				"size":           len(auraBytes),
				"streamEndpoint": "/v1/downloads/stream",
				"parts":          []any{},
			})
		case "/v1/downloads/stream":
			w.Header().Set("Content-Type", "application/octet-stream")
			_, _ = w.Write(auraBytes)
		default:
			t.Errorf("unexpected path: %s", r.URL.Path)
			w.WriteHeader(http.StatusNotFound)
		}
	})
	a.installer.dataDir = t.TempDir()
	a.installer.config = installerConfig{
		Folders: map[string]string{},
		Installed: []InstallReceipt{{
			VersionID: "ui-v1",
			Channel:   "stable",
			Package:   PackageInfo{ID: "existing-ui", Name: "UI", Version: "1.0.0", GameID: "wrath-classic", Kind: "ui"},
			Folder:    "C:/WoW/_classic_",
		}},
	}
	a.installer.loaded = true

	taskID, err := a.InstallV1Package("firwho-warlock-aura", "a1", "stable", "wrath-classic")
	if err != nil {
		t.Fatal(err)
	}
	a.installer.mu.Lock()
	done := a.installer.done
	a.installer.mu.Unlock()
	<-done

	state, err := a.InstallerState()
	if err != nil {
		t.Fatal(err)
	}
	if state.Task == nil || state.Task.TaskID != taskID || state.Task.Kind != "aura" || state.Task.Phase != "completed" {
		t.Fatalf("expected completed aura task, got %#v", state.Task)
	}
	if len(state.Installed) != 2 {
		t.Fatalf("expected existing UI receipt to be preserved, got %#v", state.Installed)
	}
	if _, err := os.Stat(filepath.Join(a.installer.dir(), "auras", auraHash+".txt")); err != nil {
		t.Fatalf("expected cached aura file: %v", err)
	}

	var copied string
	a.copyText = func(v string) error { copied = v; return nil }
	defer func() { a.copyText = nil }()
	if err := a.CopyPackageAura("firwho-warlock-aura"); err != nil {
		t.Fatalf("CopyPackageAura failed for V1 aura: %v", err)
	}
	if copied != string(auraBytes) {
		t.Fatalf("unexpected copied aura: %q", copied)
	}
}

func TestOpenV1StreamPersistsSessionFrom403Body(t *testing.T) {
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusForbidden)
		_ = json.NewEncoder(w).Encode(map[string]any{
			"error":     "Нет нужной роли",
			"errorCode": "ACCESS_DENIED",
			"session":   "body-rotated-session",
		})
	})
	_, err := a.openV1Stream(context.Background(), "/v1/downloads/stream", map[string]any{"packId": "demo"})
	if err == nil {
		t.Fatal("expected 403 error")
	}
	if a.auth.session != "body-rotated-session" {
		t.Fatalf("expected rotated session from 403 body to be persisted, got %s", a.auth.session)
	}
}
