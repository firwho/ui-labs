//go:build windows

package main

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func mockAuth(t *testing.T, handler http.HandlerFunc) *App {
	t.Helper()
	server := httptest.NewTLSServer(handler)
	t.Cleanup(server.Close)
	old := authAPIURL
	authAPIURL = server.URL
	t.Cleanup(func() { authAPIURL = old })
	a := NewApp()
	a.auth.http = server.Client()
	a.auth.storagePath = filepath.Join(t.TempDir(), "session.dat")
	a.auth.loaded = true
	a.auth.session = "old-session"
	return a
}

func TestRoleRemovalAndUnavailableServiceWithoutActiveGrantClearAccess(t *testing.T) {
	status := 200
	subscribed := true
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer old-session" {
			t.Error("missing bearer")
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(authReply{Profile: DiscordProfile{Connected: true, Verified: true, Subscribed: subscribed}, ErrorCode: "DISCORD_TOKEN_REVOKED"})
	})
	if !a.RefreshDiscordProfile().Subscribed {
		t.Fatal("expected active subscription")
	}
	subscribed = false
	if a.RefreshDiscordProfile().Subscribed {
		t.Fatal("removed role still active")
	}
	status = 503
	profile := a.RefreshDiscordProfile()
	if profile.Verified || profile.Subscribed {
		t.Fatal("network failure retained access")
	}
	if a.auth.session == "" {
		t.Fatal("transient failure erased session")
	}
	status = 401
	a.RefreshDiscordProfile()
	if a.auth.session != "" {
		t.Fatal("revoked session retained")
	}
}

func TestLongOutagePreservesPagesAndSuccessfulRemovalTakesEffect(t *testing.T) {
	status, subscribed := 200, true
	a := mockAuth(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(authReply{Profile: DiscordProfile{Connected: true, Verified: true, Subscribed: subscribed, Username: "tester"}, Error: "temporary failure"})
	})
	a.RefreshDiscordProfile()
	confirmed := a.auth.lastVerifiedAt
	status = 503
	for range 3 {
		profile := a.RefreshDiscordProfile()
		if !profile.Verified || !profile.Subscribed || profile.Username != "tester" || !strings.Contains(profile.Message, "Временный сбой") {
			t.Fatal("transient failure dropped recently confirmed profile")
		}
		if a.auth.lastVerifiedAt != confirmed {
			t.Fatal("failed check extended grace period")
		}
	}
	// Preserved page access must never authorize protected operations.
	if allowed, err := a.CheckEntitlement("ui:gold"); allowed || err == nil {
		t.Fatal("grace granted a protected operation")
	}
	if !a.auth.profile.Subscribed {
		t.Fatal("failed protected operation reset page access during grace")
	}
	a.auth.lastVerifiedAt = time.Now().Add(-7 * 24 * time.Hour)
	if !a.RefreshDiscordProfile().Subscribed {
		t.Fatal("long outage dropped confirmed page access")
	}
	if a.auth.session == "" {
		t.Fatal("temporary failure erased recoverable session")
	}
	status = 200
	if !a.RefreshDiscordProfile().Subscribed {
		t.Fatal("successful retry did not restore access")
	}
	subscribed = false
	if a.RefreshDiscordProfile().Subscribed {
		t.Fatal("confirmed role removal used grace")
	}
	status = 503
	if a.RefreshDiscordProfile().Subscribed {
		t.Fatal("failure resurrected revoked access")
	}
}

func TestOutageNeverOverridesDenialOrGrantsUnverifiedAccess(t *testing.T) {
	for _, status := range []int{0, 408, 429, 500, 503} {
		c := newAuthClient()
		c.checkFailed(status, errors.New("offline"))
		if c.profile.Subscribed || c.profile.Verified {
			t.Fatal("failure granted access without server confirmation")
		}
		c.acceptProfile(DiscordProfile{Connected: true, Verified: true, Subscribed: true})
		confirmed := c.lastVerifiedAt
		c.checkFailed(status, errors.New("offline"))
		if !c.profile.Subscribed || c.lastVerifiedAt != confirmed {
			t.Fatal("transient failure dropped access or extended grace")
		}
		c.lastVerifiedAt = time.Now().Add(-7 * 24 * time.Hour)
		c.checkFailed(status, errors.New("offline"))
		if !c.profile.Subscribed || c.nextCheck.Before(time.Now()) {
			t.Fatal("long outage dropped access or stopped retries")
		}
	}
	a := mockAuth(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(401)
		_, _ = io.WriteString(w, `{"error":"revoked","errorCode":"DISCORD_TOKEN_REVOKED"}`)
	})
	a.auth.acceptProfile(DiscordProfile{Connected: true, Verified: true, Subscribed: true})
	if a.RefreshDiscordProfile().Subscribed || a.auth.session != "" {
		t.Fatal("401 retained access during grace")
	}
}

func TestRotationPersistsBeforeUpstreamError(t *testing.T) {
	a := mockAuth(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(503)
		_ = json.NewEncoder(w).Encode(authReply{Session: "rotated-session", Error: "temporary failure"})
	})
	a.RefreshDiscordProfile()
	if a.auth.session != "rotated-session" {
		t.Fatal("rotation lost in memory")
	}
	data, err := os.ReadFile(a.auth.storagePath)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(data), "rotated-session") {
		t.Fatal("session saved as plaintext")
	}
	plain, err := unprotectSession(data)
	if err != nil || string(plain) != "rotated-session" {
		t.Fatalf("DPAPI round trip: %v", err)
	}
	if err := a.auth.saveSession("newer-session"); err != nil {
		t.Fatal(err)
	}
	reloaded := newAuthClient()
	reloaded.storagePath = a.auth.storagePath
	if err := reloaded.loadSession(); err != nil || reloaded.session != "newer-session" {
		t.Fatalf("atomic replacement failed: %v", err)
	}
}

func TestPollingIsCachedAndLogoutCannotBeUndoneByConcurrentCheck(t *testing.T) {
	var checks int
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/session" {
			checks++
		}
		_ = json.NewEncoder(w).Encode(authReply{Profile: DiscordProfile{Connected: true, Verified: true, Subscribed: true}})
	})
	a.DiscordProfile()
	a.DiscordProfile()
	if checks != 1 {
		t.Fatalf("expected cached check, got %d", checks)
	}
	var wg sync.WaitGroup
	wg.Add(2)
	go func() { defer wg.Done(); a.RefreshDiscordProfile() }()
	go func() { defer wg.Done(); _ = a.LogoutDiscord() }()
	wg.Wait()
	if a.DiscordProfile().Subscribed || a.auth.session != "" {
		t.Fatal("late check restored logout")
	}
}

func TestCallbackStatePKCEAndLogoutCancelsPendingLogin(t *testing.T) {
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/exchange" {
			t.Error("untrusted callback reached exchange")
		}
		_, _ = io.WriteString(w, `{}`)
	})
	oldID := discordClientID
	discordClientID = "123"
	t.Cleanup(func() { discordClientID = oldID; a.shutdown(nil) })
	loginURL, err := a.BeginDiscordLogin()
	if err != nil {
		t.Fatal(err)
	}
	u, _ := url.Parse(loginURL)
	q := u.Query()
	if q.Get("code_challenge_method") != "S256" || len(q.Get("code_challenge")) != 43 || len(q.Get("state")) != 43 {
		t.Fatal("missing PKCE/state")
	}
	client := &http.Client{Timeout: time.Second}
	response, err := client.Get(discordRedirectURL + "?state=wrong&code=attacker")
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != 400 {
		t.Fatal("invalid state accepted")
	}
	if !a.DiscordProfile().LoginPending {
		t.Fatal("invalid state cancelled legitimate login")
	}
	if err := a.LogoutDiscord(); err != nil {
		t.Fatal(err)
	}
	if a.DiscordProfile().LoginPending {
		t.Fatal("logout retained callback")
	}
	response, err = client.Get(discordRedirectURL + "?state=" + q.Get("state") + "&code=late")
	if err == nil {
		response.Body.Close()
		t.Fatal("callback still listening after logout")
	}
}

func TestNoPlaintextLegacySessionIsLoaded(t *testing.T) {
	c := newAuthClient()
	c.storagePath = filepath.Join(t.TempDir(), "session.dat")
	if err := os.WriteFile(c.storagePath, []byte(`{"refreshToken":"legacy"}`), 0600); err != nil {
		t.Fatal(err)
	}
	if err := c.loadSession(); err == nil || c.session != "" {
		t.Fatal("plaintext accepted")
	}
}

func TestSuccessfulCallbackExchangesVerifierAndStateCannotBeReused(t *testing.T) {
	var challenge string
	var exchanges int
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/exchange" {
			t.Errorf("unexpected path: %s", r.URL.Path)
		}
		var body map[string]string
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		hash := sha256.Sum256([]byte(body["verifier"]))
		if base64.RawURLEncoding.EncodeToString(hash[:]) != challenge {
			t.Error("PKCE verifier mismatch")
		}
		if body["code"] != "real-code" {
			t.Error("wrong authorization code")
		}
		exchanges++
		_ = json.NewEncoder(w).Encode(authReply{Session: "fresh-session", Profile: DiscordProfile{Connected: true, Verified: true, Subscribed: true}})
	})
	oldID := discordClientID
	discordClientID = "123"
	t.Cleanup(func() { discordClientID = oldID; a.shutdown(nil) })
	loginURL, err := a.BeginDiscordLogin()
	if err != nil {
		t.Fatal(err)
	}
	u, _ := url.Parse(loginURL)
	challenge = u.Query().Get("code_challenge")
	callback := discordRedirectURL + "?" + url.Values{"state": {u.Query().Get("state")}, "code": {"real-code"}, "iss": {"https://discord.com"}}.Encode()
	client := &http.Client{Timeout: 2 * time.Second}
	response, err := client.Get(callback)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != 200 {
		t.Fatalf("callback status: %d", response.StatusCode)
	}
	if !a.DiscordProfile().Subscribed || a.DiscordProfile().LoginPending {
		t.Fatal("login not applied")
	}
	response, err = client.Get(callback)
	if err == nil {
		response.Body.Close()
		if response.StatusCode == 200 {
			t.Fatal("state accepted twice")
		}
	}
	if exchanges != 1 {
		t.Fatal("authorization code exchanged twice")
	}
}

func TestCallbackUpstreamFailureDoesNotReportSuccess(t *testing.T) {
	a := mockAuth(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(503)
		_ = json.NewEncoder(w).Encode(authReply{Error: "Discord unavailable"})
	})
	oldID := discordClientID
	discordClientID = "123"
	t.Cleanup(func() { discordClientID = oldID; a.shutdown(nil) })
	loginURL, err := a.BeginDiscordLogin()
	if err != nil {
		t.Fatal(err)
	}
	u, _ := url.Parse(loginURL)
	callback := discordRedirectURL + "?" + url.Values{"state": {u.Query().Get("state")}, "code": {"real-code"}, "iss": {"https://discord.com"}}.Encode()
	response, err := (&http.Client{Timeout: 2 * time.Second}).Get(callback)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != 502 {
		t.Fatal("failed exchange reported success")
	}
	a.auth.mu.Lock()
	defer a.auth.mu.Unlock()
	if a.auth.profile.Verified || a.auth.profile.Subscribed || a.auth.profile.LoginPending {
		t.Fatal("failed login retained access")
	}
}

func TestAuthConfigurationRequiresHTTPS(t *testing.T) {
	old := authAPIURL
	t.Cleanup(func() { authAPIURL = old })
	for _, invalid := range []string{"", "http://example.com", "https://user:pass@example.com", "https://example.com?token=x", "https://example.com/#fragment"} {
		authAPIURL = invalid
		if _, err := authEndpoint("/session"); err == nil {
			t.Fatalf("accepted %q", invalid)
		}
	}
}

func TestEntitlementAlwaysMakesFreshRequestAndFailsClosed(t *testing.T) {
	var checks int
	status := 200
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/authorize" {
			t.Error("wrong endpoint")
		}
		var body map[string]string
		_ = json.NewDecoder(r.Body).Decode(&body)
		if body["resource"] != "ui:gold" {
			t.Error("resource not sent to service")
		}
		checks++
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(authReply{Allowed: false, Profile: DiscordProfile{Connected: true, Verified: true}})
	})
	a.auth.profile = DiscordProfile{Connected: true, Verified: true, Subscribed: true}
	a.auth.nextCheck = time.Now().Add(time.Hour)
	for _, next := range []int{200, 503, 401} {
		status = next
		if allowed, err := a.CheckEntitlement("ui:gold"); allowed || err == nil {
			t.Fatal("denial or failure granted access")
		}
	}
	if checks != 3 {
		t.Fatal("cached entitlement was trusted")
	}
}

func TestUnclassifiedUnauthorizedDeniesAccessButKeepsSession(t *testing.T) {
	a := mockAuth(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = io.WriteString(w, `{"error":"gateway"}`)
	})
	a.auth.acceptProfile(DiscordProfile{Connected: true, Verified: true, Subscribed: true})
	if a.RefreshDiscordProfile().Verified || a.auth.session != "old-session" {
		t.Fatal("gateway failure must deny access without losing credentials")
	}
}

func TestRestartRetriesUnavailableStorageAndServiceWithoutNewLogin(t *testing.T) {
	status := http.StatusServiceUnavailable
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/session" || r.Header.Get("Authorization") != "Bearer restored" {
			t.Error("unexpected request during recovery")
		}
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(authReply{Profile: DiscordProfile{Connected: true, Verified: true, Username: "restored"}, Error: "temporary failure"})
	})
	c := a.auth
	c.session, c.loaded = "", false
	if err := os.WriteFile(c.storagePath, []byte("temporarily unreadable"), 0600); err != nil {
		t.Fatal(err)
	}
	if c.check(false).Connected || c.loaded {
		t.Fatal("failed read cached as logged out")
	}
	if err := c.saveSession("restored"); err != nil {
		t.Fatal(err)
	}
	if c.check(false).Verified || c.session != "restored" {
		t.Fatal("outage destroyed local session or granted access")
	}
	status = http.StatusOK
	if p := c.check(true); !p.Verified || p.Username != "restored" {
		t.Fatal("session did not recover")
	}
	restarted := newAuthClient()
	restarted.storagePath, restarted.http = c.storagePath, c.http
	if !restarted.check(false).Verified {
		t.Fatal("restart did not restore session")
	}
}
