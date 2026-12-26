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
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type v1DownloadAuth struct {
	Storage        string        `json:"storage"`
	PackID         string        `json:"packId"`
	Kind           string        `json:"kind"`
	VersionID      string        `json:"versionId"`
	Version        string        `json:"version"`
	GameID         string        `json:"gameId"`
	Channel        string        `json:"channel"`
	SHA256         string        `json:"sha256"`
	Size           int64         `json:"size"`
	DownloadURL    string        `json:"downloadUrl"`
	StreamEndpoint string        `json:"streamEndpoint"`
	Parts          []PackagePart `json:"parts"`
	Instructions   string        `json:"instructions"`
}

func (a *App) InstallV1Package(packID, versionID, channel, gameID string) (string, error) {
	if !validV1Request(packID, versionID, channel) || versionID == "" || !gameIDs[gameID] {
		return "", errors.New("Укажите пакет, выпуск и версию WoW")
	}
	taskID, err := randomToken()
	if err != nil {
		return "", err
	}
	m := a.installer
	m.mu.Lock()
	defer m.mu.Unlock()
	if err := m.load(); err != nil {
		return "", err
	}
	if m.cancel != nil {
		return "", errors.New("Другая установка уже выполняется")
	}
	ctx, cancel := context.WithCancel(context.Background())
	m.cancel = cancel
	m.done = make(chan struct{})
	m.task = &InstallTask{TaskID: taskID, GameID: gameID, PackageID: packID, Name: packID, Phase: "authorizing", Message: "Проверяем доступ и версию пакета"}
	go a.runV1Package(ctx, packID, versionID, channel, gameID)
	return taskID, nil
}

func (a *App) runV1Package(ctx context.Context, packID, versionID, channel, gameID string) {
	m := a.installer
	defer func() {
		m.mu.Lock()
		m.cancel()
		m.cancel = nil
		close(m.done)
		m.mu.Unlock()
	}()
	err := a.performV1Package(ctx, packID, versionID, channel, gameID)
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

func (a *App) performV1Package(ctx context.Context, packID, versionID, channel, gameID string) error {
	raw, err := a.authorizeV1(packID, versionID, channel, gameID)
	if err != nil {
		return err
	}
	var auth v1DownloadAuth
	if err := json.Unmarshal(raw, &auth); err != nil {
		return errors.New("Некорректный ответ авторизации загрузки")
	}
	if auth.GameID != gameID || auth.PackID != packID || auth.VersionID != versionID || auth.Channel != channel || auth.Version == "" {
		return errors.New("Сервер вернул другой выпуск или версию WoW. Обновите каталог")
	}
	kind := auth.Kind
	if kind == "" {
		kind = "ui"
	}
	if kind != "ui" && kind != "aura" {
		return errors.New("Некорректные метаданные пакета")
	}
	if !gameIDs[auth.GameID] || !hashPattern.MatchString(auth.SHA256) || auth.Size <= 0 || auth.Size > 512<<20 || (kind == "aura" && auth.Size > 4<<20) {
		return errors.New("Некорректные метаданные пакета")
	}
	if auth.Storage != "r2" && auth.Storage != "github" {
		return errors.New("Неподдерживаемый источник загрузки")
	}

	m := a.installer
	m.mu.Lock()
	m.task.Name = auth.PackID
	m.task.Version = auth.Version
	m.task.Kind = kind
	m.task.Total = auth.Size
	folder := ""
	if kind == "ui" {
		folder = m.config.Folders[gameID]
	}
	m.mu.Unlock()

	if kind == "ui" {
		if folder == "" {
			return errors.New("Выберите папку версии WoW")
		}
		if _, err = validateGameFolder(folder); err != nil {
			return err
		}
		if err = ensureGameClosed(); err != nil {
			return err
		}
	}

	work, err := os.MkdirTemp("", "uilabs-v1-*")
	if err != nil {
		return err
	}
	defer os.RemoveAll(work)
	file := filepath.Join(work, "package.bin")

	if err = a.downloadV1File(ctx, auth, file); err != nil {
		return err
	}
	if err = ctx.Err(); err != nil {
		return err
	}

	var backup string
	var auraFile string
	if kind == "aura" {
		m.update("verifying", "Проверяем строку импорта", auth.Size)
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
		auraFile = filepath.Join(cache, auth.SHA256+".txt")
		if err = copyNewFile(file, auraFile); err != nil {
			return err
		}
	} else {
		m.update("verifying", "Проверяем содержимое архива", auth.Size)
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

		m.update("installing", "Сохраняем резервную копию и устанавливаем аддоны", auth.Size)
		backup, err = commitAddonStage(stage, folder)
		m.mu.Lock()
		m.task.Backup = backup
		m.mu.Unlock()
		if err != nil {
			return err
		}
	}

	receipt := InstallReceipt{
		VersionID: versionID, Channel: channel,
		Package: PackageInfo{
			ID:           auth.PackID,
			Name:         auth.PackID,
			Version:      auth.Version,
			GameID:       auth.GameID,
			Kind:         kind,
			SHA256:       auth.SHA256,
			Size:         auth.Size,
			Parts:        auth.Parts,
			Instructions: auth.Instructions,
		},
		Folder:      folder,
		AuraFile:    auraFile,
		InstalledAt: time.Now().UnixMilli(),
		Backup:      backup,
	}

	m.mu.Lock()
	defer m.mu.Unlock()
	previous := append([]InstallReceipt{}, m.config.Installed...)
	next := make([]InstallReceipt, 0, len(m.config.Installed)+1)
	for _, r := range m.config.Installed {
		if r.Package.GameID == gameID && (r.Package.ID == auth.PackID || (kind == "ui" && r.Package.Kind == "ui")) {
			continue
		}
		next = append(next, r)
	}
	m.config.Installed = append(next, receipt)
	if err = m.save(); err != nil {
		m.config.Installed = previous
		if kind == "aura" {
			return fmt.Errorf("Аура загружена, но не удалось сохранить запись об установке")
		}
		return fmt.Errorf("Файлы установлены, но не удалось сохранить запись об установке. Резервная копия: %s", backup)
	}
	m.task.Phase = "completed"
	m.task.Received = auth.Size
	m.task.Backup = backup
	m.task.Message = "Установка завершена"
	if kind == "aura" {
		m.task.Message = "Аура загружена. Скопируйте строку и импортируйте через /wa в игре"
	}
	return nil
}

func (a *App) downloadV1File(ctx context.Context, auth v1DownloadAuth, path string) error {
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

	streamCopy := func(body io.ReadCloser, maxSize int64, partHash string) error {
		defer body.Close()
		partSum := sha256.New()
		writer := io.MultiWriter(f, whole, partSum)
		reader := io.LimitReader(body, maxSize+1)
		buf := make([]byte, 64<<10)
		var written int64
		last := time.Now()
		for {
			n, readErr := reader.Read(buf)
			if n > 0 {
				if written+int64(n) > maxSize {
					return errors.New("Размер файла не совпадает с каталогом")
				}
				if _, wErr := writer.Write(buf[:n]); wErr != nil {
					return wErr
				}
				written += int64(n)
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
				if ctx.Err() != nil {
					return ctx.Err()
				}
				return errors.New("Загрузка прервалась. Повторите попытку")
			}
		}
		if written != maxSize {
			return errors.New("Размер файла не совпадает с каталогом")
		}
		if partHash != "" && hex.EncodeToString(partSum.Sum(nil)) != partHash {
			return errors.New("Контрольная сумма части пакета не совпадает")
		}
		return nil
	}

	if auth.Storage == "r2" {
		u, err := url.Parse(auth.DownloadURL)
		if err != nil || u.Scheme != "https" || u.Hostname() == "" {
			return errors.New("Некорректная ссылка на загрузку R2")
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
		if err != nil {
			return err
		}
		client := a.streamHTTPClient()
		resp, err := client.Do(req)
		if err != nil {
			return errors.New("Не удалось загрузить пакет из R2")
		}
		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			return fmt.Errorf("R2 вернул ошибку загрузки (HTTP %d)", resp.StatusCode)
		}
		if err := streamCopy(resp.Body, auth.Size, ""); err != nil {
			return err
		}
	} else {
		streamPath := auth.StreamEndpoint
		if streamPath == "" {
			streamPath = "/v1/downloads/stream"
		}
		if !strings.HasPrefix(streamPath, "/v1/") {
			return errors.New("Некорректный адрес потока загрузки")
		}
		if len(auth.Parts) > 0 {
			for i, part := range auth.Parts {
				if !hashPattern.MatchString(part.SHA256) || part.Size <= 0 || part.Size > 20<<20 {
					return errors.New("Некорректное описание части пакета")
				}
				resp, err := a.openV1Stream(ctx, streamPath, map[string]any{
					"packId":    auth.PackID,
					"versionId": auth.VersionID,
					"gameId":    auth.GameID,
					"channel":   auth.Channel,
					"part":      i,
				})
				if err != nil {
					return err
				}
				if err := streamCopy(resp.Body, part.Size, part.SHA256); err != nil {
					return err
				}
			}
		} else {
			resp, err := a.openV1Stream(ctx, streamPath, map[string]any{
				"packId":    auth.PackID,
				"versionId": auth.VersionID,
				"gameId":    auth.GameID,
				"channel":   auth.Channel,
			})
			if err != nil {
				return err
			}
			if err := streamCopy(resp.Body, auth.Size, ""); err != nil {
				return err
			}
		}
	}

	if hex.EncodeToString(whole.Sum(nil)) != auth.SHA256 {
		return errors.New("Контрольная сумма пакета не совпадает")
	}
	return nil
}

func (a *App) streamHTTPClient() http.Client {
	client := *a.auth.http
	client.Timeout = 0
	client.CheckRedirect = func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }
	return client
}

func (a *App) openV1Stream(ctx context.Context, path string, payload map[string]any) (*http.Response, error) {
	c := a.auth
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := c.loadSession(); err != nil {
		return nil, err
	}
	if c.session == "" {
		return nil, errors.New("Войдите через Discord")
	}
	endpoint, err := authEndpoint(path)
	if err != nil {
		return nil, err
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(string(body)))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+c.session)
	req.Header.Set("Content-Type", "application/json")
	client := a.streamHTTPClient()
	resp, err := client.Do(req)
	if err != nil {
		return nil, errors.New("Не удалось загрузить пакет. Проверьте соединение и повторите")
	}
	rotated := resp.Header.Get("X-Firwho-Session")
	if rotated != "" {
		c.session = rotated
		if err = c.saveSession(rotated); err != nil {
			resp.Body.Close()
			return nil, errors.New("Не удалось сохранить обновлённую сессию")
		}
	}
	if resp.StatusCode != http.StatusOK {
		defer resp.Body.Close()
		var reply authReply
		_ = json.NewDecoder(io.LimitReader(resp.Body, 64<<10)).Decode(&reply)
		if rotated == "" && reply.Session != "" {
			c.session = reply.Session
			if err := c.saveSession(reply.Session); err != nil {
				return nil, errors.New("Не удалось сохранить обновлённую сессию")
			}
		}
		if reply.Error == "" {
			reply.Error = "Сервер отклонил загрузку"
		}
		if resp.StatusCode == http.StatusUnauthorized {
			c.checkFailed(resp.StatusCode, &authFailure{message: reply.Error, code: safeDiagnosticCode(reply.ErrorCode)})
		}
		return nil, errors.New(reply.Error)
	}
	return resp, nil
}
