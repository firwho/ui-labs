package main

import (
	"archive/zip"
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func zipFixture(t *testing.T, files map[string]string) string {
	t.Helper()
	file := filepath.Join(t.TempDir(), "pack.zip")
	f, err := os.Create(file)
	if err != nil {
		t.Fatal(err)
	}
	z := zip.NewWriter(f)
	for name, body := range files {
		w, err := z.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = w.Write([]byte(body)); err != nil {
			t.Fatal(err)
		}
	}
	if err = z.Close(); err != nil {
		t.Fatal(err)
	}
	f.Close()
	return file
}
func fakeGame(t *testing.T) string {
	t.Helper()
	folder := t.TempDir()
	if err := os.WriteFile(filepath.Join(folder, "Wow.exe"), []byte("test fixture, never executed"), 0600); err != nil {
		t.Fatal(err)
	}
	return folder
}
func writeFixture(t *testing.T, path, text string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(text), 0600); err != nil {
		t.Fatal(err)
	}
}
func TestZIPRejectsUnsafePathsAndUnexpectedContent(t *testing.T) {
	for _, name := range []string{"../escape.lua", "/escape.lua", "Interface/AddOns/A/../../escape.lua", "Interface\\AddOns\\A\\a.lua", "Interface/AddOns/A/a.lua:stream", "Interface/AddOns/A/CON.txt", "Interface/AddOns/A/trailing. ", "Interface/AddOns/A/app.exe", "WTF/Account/player/SavedVariables.lua", "Interface/AddOns/A/core.lua"} {
		t.Run(name, func(t *testing.T) {
			archive := zipFixture(t, map[string]string{name: "unsafe"})
			if _, err := stageAddonZIP(context.Background(), archive, t.TempDir()); err == nil {
				t.Fatal("unsafe or incomplete archive accepted")
			}
		})
	}
	duplicate := zipFixture(t, map[string]string{"Interface/AddOns/A/A.toc": "toc", "Interface/AddOns/A/Core.lua": "one", "Interface/AddOns/A/core.lua": "two"})
	if _, err := stageAddonZIP(context.Background(), duplicate, t.TempDir()); err == nil {
		t.Fatal("case collision accepted")
	}
}
func TestInstallerBacksUpReplacesOnlyPackAddonsAndPreservesWTF(t *testing.T) {
	game := fakeGame(t)
	old := filepath.Join(game, "Interface", "AddOns", "Firwho", "core.lua")
	writeFixture(t, old, "old")
	writeFixture(t, filepath.Join(game, "Interface", "AddOns", "Other", "core.lua"), "unrelated")
	writeFixture(t, filepath.Join(game, "WTF", "Account", "SavedVariables.lua"), "personal settings")
	archive := zipFixture(t, map[string]string{"Interface/AddOns/Firwho/Firwho.toc": "## Interface: 11500", "Interface/AddOns/Firwho/core.lua": "new", "Interface/AddOns/Second/Second.toc": "toc"})
	stage, err := stageAddonZIP(context.Background(), archive, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	backup, err := commitAddonStage(stage, game)
	if err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]string{old: "new", filepath.Join(backup, "Firwho", "core.lua"): "old", filepath.Join(game, "Interface", "AddOns", "Other", "core.lua"): "unrelated", filepath.Join(game, "WTF", "Account", "SavedVariables.lua"): "personal settings"} {
		data, err := os.ReadFile(path)
		if err != nil || string(data) != want {
			t.Fatalf("%s: %q %v", path, data, err)
		}
	}
	journal, _ := os.ReadFile(filepath.Join(backup, "transaction.json"))
	if !strings.Contains(string(journal), "committed") {
		t.Fatal("missing committed journal")
	}
}
func TestInstallerRollsBackIfSecondRenameFails(t *testing.T) {
	game := fakeGame(t)
	old := filepath.Join(game, "Interface", "AddOns", "Firwho", "core.lua")
	writeFixture(t, old, "old")
	archive := zipFixture(t, map[string]string{"Interface/AddOns/Firwho/Firwho.toc": "toc", "Interface/AddOns/Firwho/core.lua": "new"})
	stage, err := stageAddonZIP(context.Background(), archive, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	calls := 0
	_, err = commitAddonStageWithRename(stage, game, func(root *os.Root, from, to string) error {
		calls++
		if calls == 2 {
			return errors.New("simulated locked file")
		}
		return root.Rename(from, to)
	})
	if err == nil {
		t.Fatal("replacement failure ignored")
	}
	data, readErr := os.ReadFile(old)
	if readErr != nil || string(data) != "old" {
		t.Fatal("old addon was not restored")
	}
}
func TestIncompleteJournalPreventsNextInstall(t *testing.T) {
	game := fakeGame(t)
	writeFixture(t, filepath.Join(game, ".FirwhoHub", "backups", "interrupted", "transaction.json"), `{"state":"pending"}`)
	archive := zipFixture(t, map[string]string{"Interface/AddOns/Firwho/Firwho.toc": "toc"})
	stage, err := stageAddonZIP(context.Background(), archive, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if _, err = commitAddonStage(stage, game); err == nil {
		t.Fatal("interrupted transaction ignored")
	}
}
func TestGameFolderAndAuraValidation(t *testing.T) {
	if _, err := validateGameFolder(t.TempDir()); err == nil {
		t.Fatal("non-game folder accepted")
	}
	if _, err := validateGameFolder(fakeGame(t)); err != nil {
		t.Fatal(err)
	}
	for _, text := range []string{"", "not an aura", "!WA:2!one\nsecond", "!WA:2!has space"} {
		if _, err := validateAura([]byte(text)); err == nil {
			t.Fatal("invalid aura accepted")
		}
	}
	if text, err := validateAura([]byte("\ufeff!WA:2!testString\r\n")); err != nil || text != "!WA:2!testString" {
		t.Fatal("export normalization failed")
	}
}
