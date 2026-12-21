package main

import (
	"archive/zip"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

func validateGameFolder(folder string) (string, error) {
	if folder == "" {
		return "", errors.New("Сначала выберите папку этой версии WoW в настройках")
	}
	absolute, err := filepath.Abs(folder)
	if err != nil {
		return "", err
	}
	resolved, err := filepath.EvalSymlinks(absolute)
	if err != nil {
		return "", errors.New("Папка игры недоступна")
	}
	found := false
	for _, name := range []string{"Wow.exe", "WoW.exe", "WowClassic.exe", "WowClassicB.exe", "Wow-64.exe", "WowT.exe", "World of Warcraft.app/Contents/MacOS/World of Warcraft", "World of Warcraft Classic.app/Contents/MacOS/World of Warcraft Classic"} {
		info, err := os.Stat(filepath.Join(resolved, name))
		if err == nil && info.Mode().IsRegular() {
			found = true
			break
		}
	}
	if !found {
		return "", errors.New("Выберите папку самой версии игры с WoW.exe, например _retail_ или _classic_, а не папку AddOns")
	}
	return resolved, nil
}

var addonNamePattern = regexp.MustCompile(`^[a-zA-Z0-9_!][a-zA-Z0-9_!.-]{0,100}$`)
var allowedAddonExtensions = map[string]bool{".lua": true, ".toc": true, ".xml": true, ".tga": true, ".blp": true, ".ttf": true, ".otf": true, ".ogg": true, ".mp3": true, ".wav": true, ".png": true, ".jpg": true, ".jpeg": true, ".dds": true, ".txt": true, ".md": true, ".csv": true, ".json": true}

// Treat Windows path syntax as unsafe even when tests run on another OS.
func safeZIPPath(name string) bool {
	if name == "" || strings.ContainsAny(name, "\\:\x00") || strings.HasPrefix(name, "/") || !fs.ValidPath(name) {
		return false
	}
	for _, part := range strings.Split(name, "/") {
		if strings.TrimRight(part, ". ") != part || strings.ContainsAny(part, "<>\"|?*") {
			return false
		}
		for _, c := range part {
			if c < 32 {
				return false
			}
		}
		base := strings.ToUpper(strings.SplitN(part, ".", 2)[0])
		if base == "CON" || base == "PRN" || base == "AUX" || base == "NUL" || base == "CONIN$" || base == "CONOUT$" {
			return false
		}
		if len(base) == 4 && (strings.HasPrefix(base, "COM") || strings.HasPrefix(base, "LPT")) && base[3] >= '0' && base[3] <= '9' {
			return false
		}
	}
	return true
}

func stageAddonZIP(ctx context.Context, archive, work string) (string, error) {
	z, err := zip.OpenReader(archive)
	if err != nil {
		return "", errors.New("Не удалось открыть ZIP-архив UI")
	}
	defer z.Close()
	if len(z.File) == 0 || len(z.File) > 20000 {
		return "", errors.New("Некорректное число файлов в архиве")
	}
	stage := filepath.Join(work, "staged")
	if err = os.Mkdir(stage, 0700); err != nil {
		return "", err
	}
	seen := map[string]bool{}
	addons := map[string]bool{}
	toc := map[string]bool{}
	var total uint64
	var files int
	for _, entry := range z.File {
		if err = ctx.Err(); err != nil {
			return "", err
		}
		name := strings.TrimSuffix(entry.Name, "/")
		if !safeZIPPath(name) || entry.Mode()&os.ModeSymlink != 0 || (!entry.FileInfo().IsDir() && !entry.Mode().IsRegular()) {
			return "", fmt.Errorf("Небезопасный путь или тип файла в ZIP: %s", entry.Name)
		}
		// All content must be explicitly packaged as Interface/AddOns/<Addon>/... .
		if entry.FileInfo().IsDir() && (name == "Interface" || name == "Interface/AddOns") {
			continue
		}
		parts := strings.Split(name, "/")
		if len(parts) < 3 || parts[0] != "Interface" || parts[1] != "AddOns" || !addonNamePattern.MatchString(parts[2]) {
			return "", errors.New("ZIP должен содержать только Interface/AddOns/<Аддон>/... . WTF и системные файлы не устанавливаются")
		}
		key := strings.ToLower(name)
		if seen[key] {
			return "", errors.New("В ZIP повторяются пути файлов")
		}
		seen[key] = true
		target := filepath.Join(stage, filepath.FromSlash(name))
		if entry.FileInfo().IsDir() {
			if err = os.MkdirAll(target, 0700); err != nil {
				return "", err
			}
			continue
		}
		if len(parts) < 4 || !allowedAddonExtensions[strings.ToLower(filepath.Ext(name))] {
			return "", fmt.Errorf("Недопустимый файл аддона: %s", name)
		}
		if entry.UncompressedSize64 > 256<<20 {
			return "", errors.New("Файл в ZIP слишком большой")
		}
		total += entry.UncompressedSize64
		if total > 2<<30 {
			return "", errors.New("Распакованный UI превышает 2 ГБ")
		}
		addon := strings.ToLower(parts[2])
		addons[addon] = true
		if len(parts) == 4 && strings.EqualFold(filepath.Ext(name), ".toc") {
			toc[addon] = true
		}
		if err = os.MkdirAll(filepath.Dir(target), 0700); err != nil {
			return "", err
		}
		src, err := entry.Open()
		if err != nil {
			return "", err
		}
		dst, err := os.OpenFile(target, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			src.Close()
			return "", err
		}
		n, copyErr := io.Copy(dst, io.LimitReader(src, int64(entry.UncompressedSize64)+1))
		src.Close()
		closeErr := dst.Close()
		if copyErr != nil || closeErr != nil || uint64(n) != entry.UncompressedSize64 {
			return "", errors.New("ZIP повреждён или не прошёл проверку CRC")
		}
		files++
	}
	if files == 0 {
		return "", errors.New("В архиве нет файлов аддонов")
	}
	for addon := range addons {
		if !toc[addon] {
			return "", fmt.Errorf("У аддона %s нет .toc-файла", addon)
		}
	}
	return filepath.Join(stage, "Interface", "AddOns"), nil
}

func copyNewFile(from, to string) error {
	src, err := os.Open(from)
	if err != nil {
		return err
	}
	defer src.Close()
	// An existing content-addressed aura is never trusted without verification.
	dst, err := os.OpenFile(to, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	_, err = io.Copy(dst, src)
	if err == nil {
		err = dst.Sync()
	}
	closeErr := dst.Close()
	if err != nil {
		return err
	}
	return closeErr
}

func rejectLinks(root *os.Root, path string) error {
	current := ""
	for _, part := range strings.Split(filepath.Clean(path), string(filepath.Separator)) {
		current = filepath.Join(current, part)
		info, err := root.Lstat(current)
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return err
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return fmt.Errorf("Установка через ссылку запрещена: %s", path)
		}
	}
	return nil
}

type addonTransaction struct {
	State    string   `json:"state"`
	New      []string `json:"new"`
	Existing []string `json:"existing"`
}

func writeTransaction(root *os.Root, path string, t addonTransaction) error {
	data, err := json.MarshalIndent(t, "", "  ")
	if err != nil {
		return err
	}
	f, err := root.OpenFile(path, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	_, err = f.Write(data)
	if err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	return closeErr
}

func commitAddonStage(stage, folder string) (string, error) {
	return commitAddonStageWithRename(stage, folder, func(root *os.Root, from, to string) error { return root.Rename(from, to) })
}

func commitAddonStageWithRename(stage, folder string, rename func(*os.Root, string, string) error) (string, error) {
	resolved, err := validateGameFolder(folder)
	if err != nil {
		return "", err
	}
	root, err := os.OpenRoot(resolved)
	if err != nil {
		return "", err
	}
	defer root.Close()
	for _, path := range []string{"Interface/AddOns", ".FirwhoHub/backups", ".FirwhoHub/staging"} {
		if err = rejectLinks(root, filepath.FromSlash(path)); err != nil {
			return "", err
		}
	}
	if err = root.MkdirAll("Interface/AddOns", 0755); err != nil {
		return "", err
	}
	if err = root.MkdirAll(".FirwhoHub/backups", 0700); err != nil {
		return "", err
	}
	backups, err := root.Open(".FirwhoHub/backups")
	if err != nil {
		return "", err
	}
	entries, err := backups.ReadDir(-1)
	backups.Close()
	if err != nil {
		return "", err
	}
	for _, entry := range entries {
		if !entry.IsDir() {
			continue
		}
		path := filepath.Join(".FirwhoHub", "backups", entry.Name(), "transaction.json")
		data, readErr := root.ReadFile(path)
		if os.IsNotExist(readErr) {
			continue
		}
		var t addonTransaction
		if readErr != nil || json.Unmarshal(data, &t) != nil || (t.State != "committed" && t.State != "rolled-back") {
			return "", fmt.Errorf("Найдена незавершённая установка. Проверьте резервную копию: %s", filepath.Join(resolved, filepath.Dir(path)))
		}
	}
	random := make([]byte, 8)
	if _, err = rand.Read(random); err != nil {
		return "", err
	}
	id := time.Now().Format("20060102-150405") + "-" + hex.EncodeToString(random)
	temp := filepath.Join(".FirwhoHub", "staging", id)
	backup := filepath.Join(".FirwhoHub", "backups", id)
	fullBackup := filepath.Join(resolved, backup)
	if err = root.MkdirAll(temp, 0700); err != nil {
		return "", err
	}
	defer root.RemoveAll(temp)
	// Copy validated files onto the game volume before changing any installed addon.
	err = filepath.WalkDir(stage, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		relative, err := filepath.Rel(stage, path)
		if err != nil {
			return err
		}
		if relative == "." {
			return nil
		}
		target := filepath.Join(temp, relative)
		if entry.Type()&os.ModeSymlink != 0 {
			return errors.New("Ссылка во временных файлах")
		}
		if entry.IsDir() {
			return root.MkdirAll(target, 0755)
		}
		src, err := os.Open(path)
		if err != nil {
			return err
		}
		defer src.Close()
		dst, err := root.OpenFile(target, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
		if err != nil {
			return err
		}
		_, err = io.Copy(dst, src)
		if err == nil {
			err = dst.Sync()
		}
		closeErr := dst.Close()
		if err != nil {
			return err
		}
		return closeErr
	})
	if err != nil {
		return "", err
	}
	addons, err := os.ReadDir(stage)
	if err != nil {
		return "", err
	}
	transaction := addonTransaction{State: "pending", New: []string{}, Existing: []string{}}
	for _, addon := range addons {
		if !addon.IsDir() || !addonNamePattern.MatchString(addon.Name()) {
			return "", errors.New("Некорректная папка аддона")
		}
		name := addon.Name()
		target := filepath.Join("Interface", "AddOns", name)
		if err = rejectLinks(root, target); err != nil {
			return "", err
		}
		info, statErr := root.Stat(target)
		if statErr == nil {
			if !info.IsDir() {
				return "", errors.New("Путь аддона занят файлом")
			}
			transaction.Existing = append(transaction.Existing, name)
		} else if !os.IsNotExist(statErr) {
			return "", statErr
		}
		transaction.New = append(transaction.New, name)
	}
	if err = root.MkdirAll(backup, 0700); err != nil {
		return "", err
	}
	journal := filepath.Join(backup, "transaction.json")
	if err = writeTransaction(root, journal, transaction); err != nil {
		return "", err
	}
	movedOld := []string{}
	movedNew := []string{}
	rollback := func(cause error) (string, error) {
		var rollbackErr error
		for i := len(movedNew) - 1; i >= 0; i-- {
			name := movedNew[i]
			if e := rename(root, filepath.Join("Interface", "AddOns", name), filepath.Join(temp, name)); e != nil {
				rollbackErr = errors.Join(rollbackErr, e)
			}
		}
		for i := len(movedOld) - 1; i >= 0; i-- {
			name := movedOld[i]
			if e := rename(root, filepath.Join(backup, name), filepath.Join("Interface", "AddOns", name)); e != nil {
				rollbackErr = errors.Join(rollbackErr, e)
			}
		}
		if rollbackErr == nil {
			transaction.State = "rolled-back"
			_ = writeTransaction(root, journal, transaction)
			return fullBackup, fmt.Errorf("Установка отменена, прежние аддоны восстановлены: %w", cause)
		}
		return fullBackup, fmt.Errorf("Установка прервана. Нужна проверка резервной копии %s: %w", fullBackup, errors.Join(cause, rollbackErr))
	}
	for _, name := range transaction.Existing {
		if err = rename(root, filepath.Join("Interface", "AddOns", name), filepath.Join(backup, name)); err != nil {
			return rollback(err)
		}
		movedOld = append(movedOld, name)
	}
	for _, name := range transaction.New {
		if err = rename(root, filepath.Join(temp, name), filepath.Join("Interface", "AddOns", name)); err != nil {
			return rollback(err)
		}
		movedNew = append(movedNew, name)
	}
	transaction.State = "committed"
	if err = writeTransaction(root, journal, transaction); err != nil {
		return rollback(err)
	}
	return fullBackup, nil
}
