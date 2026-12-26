//go:build windows

package main

import (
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

func auraPackage(data []byte) PackageInfo {
	sum := sha256.Sum256(data)
	sha := hex.EncodeToString(sum[:])
	return PackageInfo{ID: "classic-mage", Name: "Mage Classic", Version: "1.0.0", GameID: "forever-classic", Kind: "aura", ClassName: "Mage", Resource: "ui:gold", SHA256: sha, Size: int64(len(data)), Parts: []PackagePart{{SHA256: sha, Size: int64(len(data))}}}
}
func TestAuraDownloadVerifiesPersistsReceiptAndRotation(t *testing.T) {
	data := []byte("!WA:2!test-fixture-import-string")
	p := auraPackage(data)
	parts := 0
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/authorize" {
			_ = json.NewEncoder(w).Encode(authReply{Allowed: true, Profile: DiscordProfile{Connected: true, Verified: true, Subscribed: true}})
			return
		}
		if r.URL.Path == "/catalog" {
			_ = json.NewEncoder(w).Encode(authReply{Configured: true, Packages: []PackageInfo{p}, Profile: DiscordProfile{Connected: true, Verified: true, Subscribed: true}})
			return
		}
		if r.URL.Path != "/package-part" {
			t.Error("unexpected endpoint")
		}
		parts++
		w.Header().Set("X-Firwho-Session", "rotated-session")
		_, _ = w.Write(data)
	})
	a.installer.dataDir = t.TempDir()
	if err := a.InstallPackage(p.ID); err != nil {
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
	if state.Task.Phase != "completed" || parts != 1 || len(state.Installed) != 1 {
		t.Fatalf("unexpected state: %+v", state)
	}
	if a.auth.session != "rotated-session" {
		t.Fatal("binary response lost rotated session")
	}
	saved, err := os.ReadFile(state.Installed[0].AuraFile)
	if err != nil || string(saved) != string(data) {
		t.Fatal("aura file mismatch")
	}
	reloaded := newPackageInstaller()
	reloaded.dataDir = a.installer.dataDir
	if err = reloaded.load(); err != nil || len(reloaded.config.Installed) != 1 {
		t.Fatal("installation receipt did not persist")
	}
}
func TestDownloadRejectsDamagedOrDeniedPayload(t *testing.T) {
	data := []byte("!WA:2!test-fixture-import-string")
	p := auraPackage(data)
	for _, scenario := range []string{"checksum", "oversize", "short", "denied"} {
		t.Run(scenario, func(t *testing.T) {
			a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
				if scenario == "denied" {
					w.WriteHeader(403)
					_, _ = w.Write([]byte(`{"error":"subscription removed"}`))
					return
				}
				body := append([]byte{}, data...)
				switch scenario {
				case "checksum":
					body[10] = 'X'
				case "oversize":
					body = append(body, 'x')
				case "short":
					body = body[:len(body)-1]
				}
				_, _ = w.Write(body)
			})
			a.installer.task = &InstallTask{}
			file := filepath.Join(t.TempDir(), "download.bin")
			if err := a.downloadPackage(context.Background(), p, file); err == nil {
				t.Fatal("unverified download succeeded")
			}
		})
	}
}
func TestCancelledDownloadAndUnpublishedPackageDoNotInstall(t *testing.T) {
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(authReply{Configured: true, Packages: []PackageInfo{}, Profile: DiscordProfile{Connected: true, Verified: true, Subscribed: true}})
	})
	a.installer.dataDir = t.TempDir()
	if err := a.InstallPackage("not-published"); err != nil {
		t.Fatal(err)
	}
	a.installer.mu.Lock()
	done := a.installer.done
	a.installer.mu.Unlock()
	<-done
	state, _ := a.InstallerState()
	if state.Task.Phase != "error" || len(state.Installed) != 0 {
		t.Fatal("unpublished package installed")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	p := auraPackage([]byte("!WA:2!fixture-export"))
	if err := a.downloadPackage(ctx, p, filepath.Join(t.TempDir(), "download.bin")); err != context.Canceled {
		t.Fatalf("expected cancellation, got %v", err)
	}
}
func TestPackageValidationAndTaskStateCopies(t *testing.T) {
	p := auraPackage([]byte("!WA:2!fixture-export"))
	p.Parts[0].SHA256 = "https://untrusted"
	if validatePackage(p) == nil {
		t.Fatal("invalid hash accepted")
	}
	a := NewApp()
	a.installer.dataDir = t.TempDir()
	a.installer.task = &InstallTask{Phase: "downloading"}
	state, _ := a.InstallerState()
	state.Task.Phase = "changed"
	state.Folders["midnight"] = "attacker"
	next, _ := a.InstallerState()
	if next.Task.Phase != "downloading" || strings.Contains(next.Folders["midnight"], "attacker") {
		t.Fatal("state aliases mutable installer data")
	}
}

func TestInstallerRetriesUnreadableSettingsAfterRestart(t *testing.T) {
	m := newPackageInstaller()
	m.dataDir = t.TempDir()
	path := filepath.Join(m.dataDir, "packages.json")
	if err := os.WriteFile(path, []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := m.load(); err == nil {
		t.Fatal("accepted incomplete settings")
	}
	if err := os.WriteFile(path, []byte(`{"folders":{"midnight":"saved"}}`), 0600); err != nil {
		t.Fatal(err)
	}
	if err := m.load(); err != nil || m.config.Folders["midnight"] != "saved" {
		t.Fatal("folder did not recover")
	}
}
