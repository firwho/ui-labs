package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

type PackagePart struct {
	SHA256 string `json:"sha256"`
	Size   int64  `json:"size"`
}
type PackageInfo struct {
	ID           string        `json:"id"`
	Name         string        `json:"name"`
	Version      string        `json:"version"`
	GameID       string        `json:"gameId"`
	Kind         string        `json:"kind"`
	Variant      string        `json:"variant"`
	ClassName    string        `json:"className"`
	Resource     string        `json:"resource"`
	SHA256       string        `json:"sha256"`
	Size         int64         `json:"size"`
	Parts        []PackagePart `json:"parts"`
	Instructions string        `json:"instructions"`
}
type PackageCatalog struct {
	Configured bool          `json:"configured"`
	Packages   []PackageInfo `json:"packages"`
}
type InstallTask struct {
	TaskID    string `json:"taskId,omitempty"`
	GameID    string `json:"gameId,omitempty"`
	PackageID string `json:"packageId"`
	Name      string `json:"name"`
	Version   string `json:"version"`
	Kind      string `json:"kind"`
	Phase     string `json:"phase"`
	Received  int64  `json:"received"`
	Total     int64  `json:"total"`
	Message   string `json:"message"`
	Backup    string `json:"backup"`
}
type InstallReceipt struct {
	VersionID   string      `json:"versionId,omitempty"`
	Channel     string      `json:"channel,omitempty"`
	Package     PackageInfo `json:"package"`
	Folder      string      `json:"folder"`
	AuraFile    string      `json:"auraFile"`
	InstalledAt int64       `json:"installedAt"`
	Backup      string      `json:"backup"`
}
type InstallerState struct {
	Task      *InstallTask      `json:"task"`
	Folders   map[string]string `json:"folders"`
	Installed []InstallReceipt  `json:"installed"`
}
type installerConfig struct {
	Folders   map[string]string `json:"folders"`
	Installed []InstallReceipt  `json:"installed"`
}
type packageInstaller struct {
	mu      sync.Mutex
	loaded  bool
	config  installerConfig
	task    *InstallTask
	cancel  context.CancelFunc
	done    chan struct{}
	dataDir string
}

var packageIDPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,95}$`)
var hashPattern = regexp.MustCompile(`^[a-f0-9]{64}$`)
var gameIDs = map[string]bool{"tbc-anniversary": true, "wrath-classic": true, "mists-of-pandaria": true, "midnight": true, "forever-classic": true}

func newPackageInstaller() *packageInstaller { return &packageInstaller{} }
func (m *packageInstaller) dir() string {
	if m.dataDir != "" {
		return m.dataDir
	}
	dir, err := os.UserConfigDir()
	if err != nil {
		return ""
	}
	return filepath.Join(dir, "FirwhoHub")
}
func (m *packageInstaller) load() error {
	if m.loaded {
		return nil
	}
	m.config = installerConfig{Folders: map[string]string{}, Installed: []InstallReceipt{}}
	if m.dir() == "" {
		return errors.New("Не удалось открыть папку настроек")
	}
	data, err := os.ReadFile(filepath.Join(m.dir(), "packages.json"))
	if os.IsNotExist(err) {
		m.loaded = true
		return nil
	}
	if err != nil || len(data) > 2<<20 {
		return errors.New("Не удалось прочитать настройки установки")
	}
	if json.Unmarshal(data, &m.config) != nil {
		return errors.New("Настройки установки повреждены")
	}
	if m.config.Folders == nil {
		m.config.Folders = map[string]string{}
	}
	if m.config.Installed == nil {
		m.config.Installed = []InstallReceipt{}
	}
	m.loaded = true
	return nil
}
func (m *packageInstaller) save() error {
	if err := os.MkdirAll(m.dir(), 0700); err != nil {
		return err
	}
	data, err := json.MarshalIndent(m.config, "", "  ")
	if err != nil {
		return err
	}
	f, err := os.CreateTemp(m.dir(), "packages-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if _, err = f.Write(data); err != nil {
		f.Close()
		return err
	}
	if err = f.Sync(); err != nil {
		f.Close()
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	return replaceSessionFile(f.Name(), filepath.Join(m.dir(), "packages.json"))
}
func (a *App) InstallerState() (InstallerState, error) {
	m := a.installer
	m.mu.Lock()
	defer m.mu.Unlock()
	if err := m.load(); err != nil {
		return InstallerState{}, err
	}
	state := InstallerState{Folders: map[string]string{}, Installed: append([]InstallReceipt{}, m.config.Installed...)}
	for k, v := range m.config.Folders {
		state.Folders[k] = v
	}
	if m.task != nil {
		task := *m.task
		state.Task = &task
	}
	return state, nil
}
func (a *App) SetPackageGameFolder(gameID, folder string) (string, error) {
	if !gameIDs[gameID] {
		return "", errors.New("Неизвестная версия игры")
	}
	resolved, err := validateGameFolder(folder)
	if err != nil {
		return "", err
	}
	m := a.installer
	m.mu.Lock()
	defer m.mu.Unlock()
	if err = m.load(); err != nil {
		return "", err
	}
	if m.cancel != nil {
		return "", errors.New("Дождитесь окончания установки")
	}
	previous := m.config.Folders[gameID]
	m.config.Folders[gameID] = resolved
	if err = m.save(); err != nil {
		m.config.Folders[gameID] = previous
		return "", err
	}
	return resolved, nil
}
func (a *App) ChoosePackageGameFolder(gameID string) (string, error) {
	if a.ctx == nil {
		return "", errors.New("Диалог доступен в приложении")
	}
	folder, err := runtime.OpenDirectoryDialog(a.ctx, runtime.OpenDialogOptions{Title: "Выберите папку версии WoW с WoW.exe (например _retail_ или _classic_)"})
	if err != nil {
		return "", err
	}
	if folder == "" {
		return "", nil
	}
	return a.SetPackageGameFolder(gameID, folder)
}
func (a *App) PackageCatalog() (PackageCatalog, error) {
	c := a.auth
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := c.loadSession(); err != nil {
		return PackageCatalog{}, err
	}
	if c.session == "" {
		return PackageCatalog{}, errors.New("Войдите через Discord")
	}
	reply, status, err := c.request("/catalog", struct{}{}, true)
	if err != nil {
		c.checkFailed(status, err)
		return PackageCatalog{}, err
	}
	c.acceptProfile(reply.Profile)
	if reply.Packages == nil {
		reply.Packages = []PackageInfo{}
	}
	for _, p := range reply.Packages {
		if err := validatePackage(p); err != nil {
			return PackageCatalog{}, err
		}
	}
	return PackageCatalog{Configured: reply.Configured, Packages: reply.Packages}, nil
}
func validatePackage(p PackageInfo) error {
	invalid := errors.New("Некорректный пакет в каталоге")
	if !packageIDPattern.MatchString(p.ID) || !gameIDs[p.GameID] || !hashPattern.MatchString(p.SHA256) || p.Size <= 0 || p.Size > 512<<20 || len(p.Parts) < 1 || len(p.Parts) > 32 || p.Version == "" || len(p.Name) > 160 {
		return invalid
	}
	if p.Resource != "ui:silver" && p.Resource != "ui:gold" && p.Resource != "ui:diamond" {
		return invalid
	}
	if p.Kind != "ui" && p.Kind != "aura" {
		return invalid
	}
	if p.Kind == "ui" && p.Variant != "color" && p.Variant != "dark" {
		return invalid
	}
	if p.Kind == "aura" && p.Size > 4<<20 {
		return invalid
	}
	var total int64
	for _, part := range p.Parts {
		if !hashPattern.MatchString(part.SHA256) || part.Size <= 0 || part.Size > 20<<20 {
			return invalid
		}
		total += part.Size
	}
	if total != p.Size {
		return invalid
	}
	return nil
}
func (m *packageInstaller) update(phase, message string, received int64) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.task == nil {
		return
	}
	m.task.Phase = phase
	m.task.Message = message
	if received >= 0 {
		m.task.Received = received
	}
}
func (m *packageInstaller) cancelActive() {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.cancel != nil && m.task != nil && m.task.Phase != "installing" {
		m.cancel()
	}
}
func (m *packageInstaller) stop() {
	m.mu.Lock()
	done := m.done
	if m.cancel != nil {
		m.cancel()
	}
	m.mu.Unlock()
	if done != nil {
		<-done
	}
}
func (a *App) CancelPackageInstall() { a.installer.cancelActive() }
func (a *App) InstallPackage(id string) error {
	if !packageIDPattern.MatchString(id) {
		return errors.New("Неизвестный пакет")
	}
	m := a.installer
	m.mu.Lock()
	defer m.mu.Unlock()
	if err := m.load(); err != nil {
		return err
	}
	if m.cancel != nil {
		return errors.New("Другая установка уже выполняется")
	}
	ctx, cancel := context.WithCancel(context.Background())
	m.cancel = cancel
	m.done = make(chan struct{})
	m.task = &InstallTask{PackageID: id, Name: id, Phase: "authorizing", Message: "Проверяем подписку и версию пакета"}
	go a.runPackage(ctx, id)
	return nil
}
func (a *App) runPackage(ctx context.Context, id string) {
	m := a.installer
	defer func() { m.mu.Lock(); m.cancel(); m.cancel = nil; close(m.done); m.mu.Unlock() }()
	err := a.performPackage(ctx, id)
	if err != nil {
		phase := "error"
		message := err.Error()
		if errors.Is(err, context.Canceled) {
			phase = "cancelled"
			message = "Загрузка отменена"
		}
		m.update(phase, message, -1)
	}
}
func (a *App) performPackage(ctx context.Context, id string) error {
	catalog, err := a.PackageCatalog()
	if err != nil {
		return err
	}
	var p PackageInfo
	for _, item := range catalog.Packages {
		if item.ID == id {
			p = item
			break
		}
	}
	if p.ID == "" {
		return errors.New("Пак ещё не опубликован или недоступен по подписке")
	}
	m := a.installer
	m.mu.Lock()
	m.task.Name = p.Name
	m.task.Version = p.Version
	m.task.Kind = p.Kind
	m.task.Total = p.Size
	folder := m.config.Folders[p.GameID]
	m.mu.Unlock()
	if p.Kind == "ui" {
		if _, err = validateGameFolder(folder); err != nil {
			return err
		}
		if err = ensureGameClosed(); err != nil {
			return err
		}
	}
	work, err := os.MkdirTemp("", "firwho-package-*")
	if err != nil {
		return err
	}
	defer os.RemoveAll(work)
	file := filepath.Join(work, "package.bin")
	if err = a.downloadPackage(ctx, p, file); err != nil {
		return err
	}
	if err = ctx.Err(); err != nil {
		return err
	}
	if allowed, checkErr := a.CheckEntitlement(p.Resource); checkErr != nil || !allowed {
		if checkErr != nil {
			return checkErr
		}
		return errors.New("Подписка больше не даёт доступ к пакету")
	}
	if err = ctx.Err(); err != nil {
		return err
	}
	receipt := InstallReceipt{Package: p, Folder: folder, InstalledAt: time.Now().UnixMilli()}
	if p.Kind == "aura" {
		raw, err := os.ReadFile(file)
		if err != nil {
			return err
		}
		if _, err = validateAura(raw); err != nil {
			return err
		}
		cache := filepath.Join(m.dir(), "auras")
		if err = os.MkdirAll(cache, 0700); err != nil {
			return err
		}
		receipt.AuraFile = filepath.Join(cache, p.SHA256+".txt")
		if err = copyNewFile(file, receipt.AuraFile); err != nil {
			return err
		}
	} else {
		stage, err := stageAddonZIP(ctx, file, work)
		if err != nil {
			return err
		}
		if err = ctx.Err(); err != nil {
			return err
		}
		if err = ensureGameClosed(); err != nil {
			return err
		}
		m.update("installing", "Сохраняем резервную копию и устанавливаем аддоны", -1)
		receipt.Backup, err = commitAddonStage(stage, folder)
		m.mu.Lock()
		m.task.Backup = receipt.Backup
		m.mu.Unlock()
		if err != nil {
			return err
		}
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	previous := append([]InstallReceipt{}, m.config.Installed...)
	next := []InstallReceipt{}
	for _, r := range m.config.Installed {
		if r.Package.GameID == p.GameID && (r.Package.ID == p.ID || (p.Kind == "ui" && r.Package.Kind == "ui")) {
			continue
		}
		next = append(next, r)
	}
	m.config.Installed = append(next, receipt)
	if err = m.save(); err != nil {
		m.config.Installed = previous
		m.task.Backup = receipt.Backup
		return fmt.Errorf("Файлы установлены, но не удалось сохранить запись об установке. Резервная копия: %s", receipt.Backup)
	}
	m.task.Phase = "completed"
	m.task.Received = p.Size
	m.task.Backup = receipt.Backup
	m.task.Message = "Установка завершена"
	if p.Kind == "aura" {
		m.task.Message = "Аура загружена. Скопируйте строку и импортируйте через /wa в игре"
	}
	return nil
}

func (a *App) downloadPart(ctx context.Context, p PackageInfo, index int) (*http.Response, error) {
	c := a.auth
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := c.loadSession(); err != nil {
		return nil, err
	}
	if c.session == "" {
		return nil, errors.New("Войдите через Discord")
	}
	endpoint, err := authEndpoint("/package-part")
	if err != nil {
		return nil, err
	}
	body, _ := json.Marshal(map[string]any{"packageId": p.ID, "sha256": p.SHA256, "part": index})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(string(body)))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+c.session)
	req.Header.Set("Content-Type", "application/json")
	client := *c.http
	client.Timeout = 0 // The enclosing job deadline bounds body streaming; auth polling uses its own client timeout.
	transport := http.DefaultTransport.(*http.Transport).Clone()
	if existing, ok := c.http.Transport.(*http.Transport); ok {
		transport = existing.Clone()
	}
	transport.ResponseHeaderTimeout = 20 * time.Second
	client.Transport = transport
	defer transport.CloseIdleConnections()
	response, err := client.Do(req)
	if err != nil {
		return nil, errors.New("Не удалось загрузить пакет. Проверьте соединение и повторите")
	}
	rotated := response.Header.Get("X-Firwho-Session")
	if rotated != "" {
		c.session = rotated
		if err = c.saveSession(rotated); err != nil {
			response.Body.Close()
			return nil, errors.New("Не удалось сохранить обновлённую сессию")
		}
	}
	if response.StatusCode != 200 {
		defer response.Body.Close()
		var reply authReply
		_ = json.NewDecoder(io.LimitReader(response.Body, 64<<10)).Decode(&reply)
		if reply.Session != "" {
			c.session = reply.Session
			if err = c.saveSession(reply.Session); err != nil {
				return nil, err
			}
		}
		if reply.Error == "" {
			reply.Error = "Сервер отклонил загрузку"
		}
		err = &authFailure{message: reply.Error, code: safeDiagnosticCode(reply.ErrorCode)}
		c.checkFailed(response.StatusCode, err)
		return nil, err
	}
	return response, nil
}
func (a *App) downloadPackage(ctx context.Context, p PackageInfo, path string) error {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Minute)
	defer cancel()
	f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer f.Close()
	whole := sha256.New()
	var received int64
	a.installer.update("downloading", "Загружаем пакет", 0)
	for index, part := range p.Parts {
		if err = ctx.Err(); err != nil {
			return err
		}
		response, err := a.downloadPart(ctx, p, index)
		if err != nil {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return err
		}
		hash := sha256.New()
		writer := io.MultiWriter(f, whole, hash)
		reader := io.LimitReader(response.Body, part.Size+1)
		buf := make([]byte, 64<<10)
		var size int64
		last := time.Now()
		for {
			n, readErr := reader.Read(buf)
			if n > 0 {
				if size+int64(n) > part.Size {
					response.Body.Close()
					return errors.New("Размер файла не совпадает с каталогом")
				}
				if _, err = writer.Write(buf[:n]); err != nil {
					response.Body.Close()
					return err
				}
				size += int64(n)
				received += int64(n)
				if time.Since(last) > 150*time.Millisecond {
					a.installer.update("downloading", "Загружаем пакет", received)
					last = time.Now()
				}
			}
			if readErr == io.EOF {
				break
			}
			if readErr != nil {
				response.Body.Close()
				if ctx.Err() != nil {
					return ctx.Err()
				}
				return errors.New("Загрузка прервалась. Повторите попытку")
			}
		}
		response.Body.Close()
		if size != part.Size || hex.EncodeToString(hash.Sum(nil)) != part.SHA256 {
			return errors.New("Проверка целостности части пакета не пройдена")
		}
		a.installer.update("downloading", "Загружаем пакет", received)
	}
	a.installer.update("verifying", "Проверяем целостность пакета", received)
	if received != p.Size || hex.EncodeToString(whole.Sum(nil)) != p.SHA256 {
		return errors.New("Контрольная сумма пакета не совпадает")
	}
	return f.Sync()
}
func validateAura(data []byte) (string, error) {
	text := strings.TrimSpace(strings.TrimPrefix(string(data), "\ufeff"))
	if len(data) > 4<<20 || len(text) < 10 || !strings.HasPrefix(text, "!WA:") || strings.ContainsAny(text, "\x00\r\n\t ") {
		return "", errors.New("Файл не содержит одну корректную строку экспорта WeakAuras (!WA:)")
	}
	return text, nil
}
func (a *App) CopyPackageAura(id string) error {
	m := a.installer
	m.mu.Lock()
	if err := m.load(); err != nil {
		m.mu.Unlock()
		return err
	}
	var receipt InstallReceipt
	for _, r := range m.config.Installed {
		if r.Package.ID == id && r.Package.Kind == "aura" && (receipt.AuraFile == "" || r.InstalledAt >= receipt.InstalledAt) {
			receipt = r
		}
	}
	m.mu.Unlock()
	if receipt.AuraFile == "" {
		return errors.New("Сначала загрузите ауру")
	}
	if receipt.VersionID != "" {
		if !validV1Request(receipt.Package.ID, receipt.VersionID, receipt.Channel) || !gameIDs[receipt.Package.GameID] || !hashPattern.MatchString(receipt.Package.SHA256) || receipt.Package.Size <= 0 || receipt.Package.Size > 4<<20 {
			return errors.New("Некорректный пакет в каталоге")
		}
		raw, err := a.authorizeV1(receipt.Package.ID, receipt.VersionID, receipt.Channel, receipt.Package.GameID)
		if err != nil {
			return err
		}
		var auth v1DownloadAuth
		if err := json.Unmarshal(raw, &auth); err != nil || auth.PackID != receipt.Package.ID || auth.VersionID != receipt.VersionID || auth.SHA256 != receipt.Package.SHA256 {
			return errors.New("Пак обновлён или повреждён. Загрузите заново")
		}
	} else {
		if err := validatePackage(receipt.Package); err != nil {
			return err
		}
		if ok, err := a.CheckEntitlement(receipt.Package.Resource); err != nil || !ok {
			if err != nil {
				return err
			}
			return errors.New("Подписка не подтверждена")
		}
	}
	file, err := os.Open(filepath.Join(m.dir(), "auras", receipt.Package.SHA256+".txt"))
	if err != nil {
		return err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, (4<<20)+1))
	if err != nil {
		return err
	}
	if len(data) > 4<<20 {
		return errors.New("Файл ауры превышает допустимый размер. Загрузите заново")
	}
	hash := sha256.Sum256(data)
	if hex.EncodeToString(hash[:]) != receipt.Package.SHA256 {
		return errors.New("Файл ауры повреждён. Загрузите заново")
	}
	text, err := validateAura(data)
	if err != nil {
		return err
	}
	if a.copyText != nil {
		return a.copyText(text)
	}
	if a.ctx == nil {
		return errors.New("Буфер обмена доступен в приложении")
	}
	return runtime.ClipboardSetText(a.ctx, text)
}
