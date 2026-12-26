package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

const discordRedirectURL = "http://127.0.0.1:4387/callback"

// Public configuration embedded with -ldflags. Desktop builds contain no secrets.
var authAPIURL string
var discordClientID string

type DiscordProfile struct {
	Connected    bool     `json:"connected"`
	Subscribed   bool     `json:"subscribed"`
	Verified     bool     `json:"verified"`
	ID           string   `json:"id"`
	Username     string   `json:"username"`
	AvatarURL    string   `json:"avatarUrl"`
	Roles        []string `json:"roles"`
	Entitlements []string `json:"entitlements"`
	Tier         string   `json:"tier"`
	Message      string   `json:"message"`
	CheckedAt    int64    `json:"checkedAt"`
	LoginPending bool     `json:"loginPending"`
}

type authReply struct {
	Session    string         `json:"session"`
	Profile    DiscordProfile `json:"profile"`
	Error      string         `json:"error"`
	Allowed    bool           `json:"allowed"`
	Packages   []PackageInfo  `json:"packages"`
	Configured bool           `json:"configured"`
	ErrorCode  string         `json:"errorCode"`
	RequestID  string         `json:"requestId"`
	RetryAfter int            `json:"retryAfter"`
}

type authClient struct {
	mu             sync.Mutex
	profile        DiscordProfile
	session        string
	loaded         bool
	nextCheck      time.Time
	lastVerifiedAt time.Time
	server         *http.Server
	loginTimer     *time.Timer
	generation     uint64
	http           *http.Client
	storagePath    string
	retryUntil     time.Time
	lastFailure    *authFailure
}

func newAuthClient() *authClient {
	return &authClient{http: &http.Client{Timeout: 15 * time.Second, CheckRedirect: func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }}}
}

func emptyProfile(message string) DiscordProfile {
	return DiscordProfile{Roles: []string{}, Entitlements: []string{}, Message: message}
}

func authEndpoint(path string) (string, error) {
	u, err := url.Parse(authAPIURL)
	if err != nil || u.Scheme != "https" || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
		return "", errors.New("Сервис авторизации не настроен: нужна сборка с HTTPS-адресом Worker")
	}
	return strings.TrimRight(u.String(), "/") + path, nil
}

func (c *authClient) path() (string, error) {
	if c.storagePath != "" {
		return c.storagePath, nil
	}
	dir, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "FirwhoHub", "session.dat"), nil
}

func (c *authClient) saveSession(token string) error {
	path, err := c.path()
	if err != nil {
		return err
	}
	data, err := protectSession([]byte(token))
	if err != nil {
		return err
	}
	if err = os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	f, err := os.CreateTemp(filepath.Dir(path), "session-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if err = f.Chmod(0600); err != nil {
		f.Close()
		return err
	}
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
	return replaceSessionFile(f.Name(), path)
}

func (c *authClient) loadSession() error {
	if c.loaded {
		return nil
	}
	path, err := c.path()
	if err != nil {
		return err
	}
	data, err := os.ReadFile(path)
	if os.IsNotExist(err) {
		c.loaded = true
		return nil
	}
	if err != nil {
		return err
	}
	plain, err := unprotectSession(data)
	if err != nil {
		return err
	}
	c.session = string(plain)
	c.loaded = true
	return nil
}

func (c *authClient) clearSession() error {
	c.loaded = true
	c.session = ""
	c.retryUntil = time.Time{}
	c.lastFailure = nil
	path, err := c.path()
	if err != nil {
		return err
	}
	err = os.Remove(path)
	if os.IsNotExist(err) {
		return nil
	}
	return err
}

// Caller holds mu through refresh, persistence and logout to serialize rotation.
func (c *authClient) request(path string, input any, authenticated bool) (authReply, int, error) {
	if authenticated && path != "/logout" && time.Now().Before(c.retryUntil) && c.lastFailure != nil {
		return authReply{}, 429, c.lastFailure
	}
	endpoint, err := authEndpoint(path)
	if err != nil {
		return authReply{}, 0, err
	}
	body, err := json.Marshal(input)
	if err != nil {
		return authReply{}, 0, err
	}
	req, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return authReply{}, 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	if authenticated {
		req.Header.Set("Authorization", "Bearer "+c.session)
	}
	response, err := c.http.Do(req)
	if err != nil {
		failure := transportFailure(err)
		c.recordAuthFailure(path, 0, failure)
		return authReply{}, 0, failure
	}
	defer response.Body.Close()
	var reply authReply
	limit := int64(64 << 10)
	if path == "/catalog" {
		limit = 1 << 20
	}
	if err := json.NewDecoder(io.LimitReader(response.Body, limit)).Decode(&reply); err != nil {
		failure := &authFailure{code: "WORKER_INVALID_RESPONSE", message: fmt.Sprintf("Cloudflare вернул некорректный ответ (HTTP %d)", response.StatusCode)}
		c.recordAuthFailure(path, response.StatusCode, failure)
		if response.StatusCode >= 200 && response.StatusCode < 300 {
			return reply, http.StatusServiceUnavailable, failure
		}
		return reply, response.StatusCode, failure
	}
	// Save rotated credentials even if the subsequent role lookup failed.
	if reply.Session != "" && (authenticated || response.StatusCode == http.StatusOK) {
		c.session = reply.Session
		if err := c.saveSession(reply.Session); err != nil {
			return reply, response.StatusCode, errors.New("Не удалось защитить и сохранить сессию Windows")
		}
	}
	if response.StatusCode < 200 || response.StatusCode >= 300 {
		if reply.Error == "" {
			reply.Error = "Не удалось проверить подписку"
		}
		failure := &authFailure{message: reply.Error, code: safeDiagnosticCode(reply.ErrorCode), requestID: safeRequestID(reply.RequestID)}
		if reply.RetryAfter > 0 && reply.RetryAfter <= 86400 {
			failure.retryAt = time.Now().Add(time.Duration(reply.RetryAfter) * time.Second)
			c.retryUntil, c.lastFailure = failure.retryAt, failure
		}
		c.recordAuthFailure(path, response.StatusCode, failure)
		return reply, response.StatusCode, failure
	}
	return reply, response.StatusCode, nil
}

// Only a successful server response confirms page access. It is kept in memory,
// never restored from disk. Transient outages retain it until a definitive result.
func (c *authClient) acceptProfile(profile DiscordProfile) {
	c.profile = profile
	c.retryUntil = time.Time{}
	c.lastFailure = nil
	c.lastVerifiedAt = time.Now()
	c.nextCheck = time.Now().Add(60 * time.Second)
}

// An unclassified 401 (e.g. a proxy response) denies access but must not
// destroy the saved credentials. Only the auth service confirms revocation.
func sessionInvalidated(code string) bool {
	return code == "SESSION_EXPIRED" || code == "DISCORD_INVALID_GRANT" || code == "DISCORD_TOKEN_REVOKED"
}

func (c *authClient) checkFailed(status int, err error) {
	now := time.Now()
	c.nextCheck = now.Add(15 * time.Second)
	var failure *authFailure
	if errors.As(err, &failure) && failure.retryAt.After(c.nextCheck) {
		c.nextCheck = failure.retryAt
	}
	transient := status == 0 || status == 408 || status == 429 || status >= 500
	if transient && c.profile.Verified && c.profile.Subscribed && !c.lastVerifiedAt.IsZero() {
		c.profile.Message = "Временный сбой проверки: " + err.Error() + ". Доступ к страницам сохранён по последней успешной проверке; следующая попытка " + c.nextCheck.Local().Format("15:04:05")
		return
	}
	c.profile = emptyProfile(err.Error())
	c.lastVerifiedAt = time.Time{}
	if status == http.StatusUnauthorized && failure != nil && sessionInvalidated(failure.code) {
		_ = c.clearSession()
	}
}

func (c *authClient) check(force bool) DiscordProfile {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.profile.LoginPending {
		return c.profile
	}
	if err := c.loadSession(); err != nil {
		c.profile = emptyProfile("Не удалось прочитать защищённую сессию. Повторим проверку автоматически")
		return c.profile
	}
	if c.session == "" {
		return c.profile
	}
	if !force && time.Now().Before(c.nextCheck) {
		return c.profile
	}
	reply, status, err := c.request("/session", struct{}{}, true)
	if err != nil {
		c.checkFailed(status, err)
		return c.profile
	}
	c.acceptProfile(reply.Profile)
	return c.profile
}

func (a *App) DiscordProfile() DiscordProfile        { return a.auth.check(false) }
func (a *App) RefreshDiscordProfile() DiscordProfile { return a.auth.check(true) }

func randomToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func (c *authClient) cancelLogin() {
	c.generation++
	if c.loginTimer != nil {
		c.loginTimer.Stop()
		c.loginTimer = nil
	}
	if c.server != nil {
		_ = c.server.Close()
		c.server = nil
	}
	c.profile.LoginPending = false
}

func (a *App) BeginDiscordLogin() (string, error) {
	c := a.auth
	c.mu.Lock()
	defer c.mu.Unlock()
	if _, err := authEndpoint("/exchange"); err != nil {
		return "", err
	}
	if discordClientID == "" {
		return "", errors.New("Discord Application ID не настроен в сборке")
	}
	state, err := randomToken()
	if err != nil {
		return "", err
	}
	verifier, err := randomToken()
	if err != nil {
		return "", err
	}
	c.cancelLogin()
	listener, err := net.Listen("tcp", "127.0.0.1:4387")
	if err != nil {
		return "", errors.New("Порт входа 4387 занят. Закройте другую копию UI Labs и повторите")
	}
	generation := c.generation
	mux := http.NewServeMux()
	server := &http.Server{Handler: mux, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 25 * time.Second, IdleTimeout: 5 * time.Second, MaxHeaderBytes: 8 << 10}
	mux.HandleFunc("/callback", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		if r.Method != http.MethodGet || r.Host != "127.0.0.1:4387" {
			http.Error(w, "Invalid callback", 400)
			return
		}
		if subtle.ConstantTimeCompare([]byte(r.URL.Query().Get("state")), []byte(state)) != 1 {
			http.Error(w, "Invalid OAuth state", 400)
			return
		}
		c.mu.Lock()
		defer c.mu.Unlock()
		if generation != c.generation || c.server != server {
			http.Error(w, "Login expired", 400)
			return
		}
		c.generation++ // one-shot state, consumed before network requests
		if c.loginTimer != nil {
			c.loginTimer.Stop()
		}
		defer func() {
			c.profile.LoginPending = false
			c.server = nil
			go func() {
				ctx, cancel := context.WithTimeout(context.Background(), time.Second)
				defer cancel()
				_ = server.Shutdown(ctx)
			}()
		}()
		query := r.URL.Query()
		if query.Get("error") != "" || query.Get("code") == "" {
			c.profile.Message = "Вход через Discord отменён"
			http.Error(w, "Discord login cancelled. Return to UI Labs.", 400)
			return
		}
		if query.Get("iss") != "https://discord.com" {
			c.profile.Message = "Неверный источник ответа Discord"
			http.Error(w, "Invalid OAuth issuer", 400)
			return
		}
		reply, _, err := c.request("/exchange", map[string]string{"code": query.Get("code"), "verifier": verifier}, false)
		if err != nil {
			c.profile = emptyProfile(err.Error())
			http.Error(w, "Login failed. Return to UI Labs for details.", 502)
			return
		}
		c.loaded = true
		c.acceptProfile(reply.Profile)
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		_, _ = io.WriteString(w, "Discord connected. You can close this tab and return to UI Labs.")
	})
	c.server = server
	c.profile.LoginPending = true
	c.profile.Verified = false
	c.profile.Subscribed = false
	c.profile.Message = "Завершите вход в браузере"
	c.nextCheck = time.Time{}
	c.loginTimer = time.AfterFunc(3*time.Minute, func() {
		c.mu.Lock()
		defer c.mu.Unlock()
		if generation == c.generation {
			c.cancelLogin()
			c.profile.Message = "Время входа истекло. Повторите вход"
		}
	})
	go func() { _ = server.Serve(listener) }()
	challenge := sha256.Sum256([]byte(verifier))
	query := url.Values{"client_id": {discordClientID}, "redirect_uri": {discordRedirectURL}, "response_type": {"code"}, "scope": {"identify guilds guilds.members.read"}, "state": {state}, "code_challenge": {base64.RawURLEncoding.EncodeToString(challenge[:])}, "code_challenge_method": {"S256"}}
	authURL := "https://discord.com/oauth2/authorize?" + query.Encode()
	if a.ctx != nil {
		runtime.BrowserOpenURL(a.ctx, authURL)
	}
	return authURL, nil
}

func (a *App) LogoutDiscord() error {
	a.installer.cancelActive()
	c := a.auth
	c.mu.Lock()
	defer c.mu.Unlock()
	c.cancelLogin()
	_ = c.loadSession()
	var revokeErr error
	if c.session != "" {
		_, _, revokeErr = c.request("/logout", struct{}{}, true)
	}
	c.profile = emptyProfile("")
	c.lastVerifiedAt = time.Time{}
	c.nextCheck = time.Time{}
	if err := c.clearSession(); err != nil {
		return errors.New("Не удалось удалить сохранённую сессию Windows")
	}
	if revokeErr != nil {
		c.profile.Message = "Вы вышли локально. Discord недоступен: отозвать доступ можно в Discord → Авторизованные приложения"
	}
	return nil
}

// Downloads must ALSO check entitlements on the serving endpoint. A desktop
// check or frontend flag alone cannot protect publicly accessible files.
func (a *App) CheckEntitlement(resource string) (bool, error) {
	c := a.auth
	c.mu.Lock()
	defer c.mu.Unlock()
	if err := c.loadSession(); err != nil {
		return false, err
	}
	if c.session == "" {
		return false, errors.New("Войдите через Discord")
	}
	reply, status, err := c.request("/authorize", map[string]string{"resource": resource}, true)
	if err != nil {
		c.checkFailed(status, err)
		return false, err
	}
	c.acceptProfile(reply.Profile)
	if !reply.Allowed {
		return false, fmt.Errorf("Подписка не даёт доступ к %s", resource)
	}
	return true, nil
}

func (a *App) shutdown(_ context.Context) {
	a.installer.stop()
	a.auth.mu.Lock()
	defer a.auth.mu.Unlock()
	a.auth.cancelLogin()
}
