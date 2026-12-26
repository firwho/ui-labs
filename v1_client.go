package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
)

// postV1 forwards an authenticated POST request to a /v1/* Worker route.
// Any rotated sealed session returned by the Worker is persisted in Go and
// stripped from the JSON payload returned to the frontend.
func (c *authClient) postV1(path string, input any) (json.RawMessage, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := c.loadSession(); err != nil {
		return nil, errors.New("Не удалось прочитать защищённую сессию. Войдите заново")
	}
	if c.session == "" {
		return nil, errors.New("Войдите через Discord")
	}
	endpoint, err := authEndpoint(path)
	if err != nil {
		return nil, err
	}
	body, err := json.Marshal(input)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+c.session)

	response, err := c.http.Do(req)
	if err != nil {
		return nil, transportFailure(err)
	}
	defer response.Body.Close()

	data, err := io.ReadAll(io.LimitReader(response.Body, 1<<20))
	if err != nil {
		return nil, fmt.Errorf("Cloudflare вернул некорректный ответ (HTTP %d)", response.StatusCode)
	}
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil || raw == nil {
		return nil, fmt.Errorf("Cloudflare вернул некорректный ответ (HTTP %d)", response.StatusCode)
	}

	if rawSession, ok := raw["session"]; ok {
		var rotated string
		if json.Unmarshal(rawSession, &rotated) == nil && rotated != "" {
			c.session = rotated
			if err := c.saveSession(rotated); err != nil {
				return nil, errors.New("Не удалось защитить и сохранить сессию Windows")
			}
		}
		delete(raw, "session")
	}

	if response.StatusCode < 200 || response.StatusCode >= 300 {
		if response.StatusCode == http.StatusUnauthorized {
			var code string
			_ = json.Unmarshal(raw["errorCode"], &code)
			c.checkFailed(response.StatusCode, &authFailure{message: "Проверьте вход через Discord", code: code})
		}
		var message string
		if rawErr, ok := raw["error"]; ok {
			_ = json.Unmarshal(rawErr, &message)
		}
		if message == "" {
			message = fmt.Sprintf("Ошибка запроса к сервису (HTTP %d)", response.StatusCode)
		}
		return nil, errors.New(message)
	}

	cleaned, err := json.Marshal(raw)
	if err != nil {
		return nil, err
	}
	return json.RawMessage(cleaned), nil
}

func (a *App) CreatorMemberships(force bool) (json.RawMessage, error) {
	return a.auth.postV1("/v1/me/memberships", map[string]bool{"force": force})
}

func (a *App) RedeemAccessCode(code string) (json.RawMessage, error) {
	return a.auth.postV1("/v1/me/redeem", map[string]string{"code": code})
}

var v1PackPattern = regexp.MustCompile("^[a-z0-9][a-z0-9-]{0,63}$")
var v1VersionPattern = regexp.MustCompile("^[A-Za-z0-9._-]{1,128}$")

func validV1Request(packID, versionID, channel string) bool {
	return v1PackPattern.MatchString(packID) && (versionID == "" || v1VersionPattern.MatchString(versionID)) && (channel == "stable" || channel == "beta")
}

func (a *App) AuthorizeV1Download(packID, versionID, channel string) (json.RawMessage, error) {
	return a.authorizeV1(packID, versionID, channel, "")
}

func (a *App) authorizeV1(packID, versionID, channel, gameID string) (json.RawMessage, error) {
	if !validV1Request(packID, versionID, channel) {
		return nil, errors.New("Некорректный запрос версии сборки")
	}
	payload := map[string]string{"packId": packID}
	if gameID != "" {
		payload["gameId"] = gameID
	}
	if versionID != "" {
		payload["versionId"] = versionID
	}
	if channel != "" {
		payload["channel"] = channel
	}
	return a.auth.postV1("/v1/downloads/authorize", payload)
}
