//go:build windows

package main

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestRateLimitCooldownCannotBeBypassedAndPreservesPageAccess(t *testing.T) {
	calls := 0
	a := mockAuth(t, func(w http.ResponseWriter, _ *http.Request) {
		calls++
		w.WriteHeader(503)
		_ = json.NewEncoder(w).Encode(authReply{Error: "Discord ограничил запросы", ErrorCode: "DISCORD_MEMBERSHIP_RATE_LIMIT", RequestID: "12345678-1234-1234-1234-123456789abc", RetryAfter: 240})
	})
	a.auth.acceptProfile(DiscordProfile{Verified: true, Subscribed: true})
	confirmed := a.auth.lastVerifiedAt
	profile := a.RefreshDiscordProfile()
	if !profile.Subscribed || !strings.Contains(profile.Message, "DISCORD_MEMBERSHIP_RATE_LIMIT") {
		t.Fatal("missing grace or diagnostics")
	}
	a.RefreshDiscordProfile()
	if allowed, err := a.CheckEntitlement("ui:gold"); allowed || err == nil {
		t.Fatal("cooldown granted a protected operation")
	}
	if calls != 1 {
		t.Fatal("manual check bypassed cooldown")
	}
	if a.auth.lastVerifiedAt != confirmed {
		t.Fatal("failure renewed grace")
	}
	a.auth.lastVerifiedAt = time.Now().Add(-7 * 24 * time.Hour)
	if !a.RefreshDiscordProfile().Subscribed {
		t.Fatal("long cooldown dropped confirmed page access")
	}
	log, err := os.ReadFile(filepath.Join(filepath.Dir(a.auth.storagePath), "auth-diagnostics.jsonl"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(log), "DISCORD_MEMBERSHIP_RATE_LIMIT") || strings.Contains(string(log), "old-session") || strings.Contains(string(log), "Discord ограничил") {
		t.Fatal("unsafe or missing diagnostics")
	}
}

func TestMalformedSuccessIsTemporaryAndNeverRenewsConfirmedAccess(t *testing.T) {
	a := mockAuth(t, func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write([]byte("truncated response")) })
	a.auth.acceptProfile(DiscordProfile{Verified: true, Subscribed: true})
	confirmed := a.auth.lastVerifiedAt
	profile := a.RefreshDiscordProfile()
	if !profile.Subscribed || !strings.Contains(profile.Message, "WORKER_INVALID_RESPONSE") || a.auth.lastVerifiedAt != confirmed {
		t.Fatal("malformed response dropped access or renewed confirmation")
	}
	if allowed, err := a.CheckEntitlement("ui:gold"); allowed || err == nil {
		t.Fatal("malformed response authorized protected operation")
	}
}

func TestPreservedPageAccessIsNotRestoredOnRestartAndLogoutClearsIt(t *testing.T) {
	a := mockAuth(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(503)
		_ = json.NewEncoder(w).Encode(authReply{Error: "temporary outage"})
	})
	if err := a.auth.saveSession("old-session"); err != nil {
		t.Fatal(err)
	}
	a.auth.acceptProfile(DiscordProfile{Verified: true, Subscribed: true})
	a.auth.lastVerifiedAt = time.Now().Add(-24 * time.Hour)
	if !a.RefreshDiscordProfile().Subscribed {
		t.Fatal("outage dropped existing page access")
	}
	restarted := newAuthClient()
	restarted.storagePath = a.auth.storagePath
	restarted.http = a.auth.http
	if profile := restarted.check(false); profile.Verified || profile.Subscribed {
		t.Fatal("restart restored unverified page access")
	}
	if err := a.LogoutDiscord(); err != nil {
		t.Fatal(err)
	}
	if profile := a.DiscordProfile(); profile.Verified || profile.Subscribed || a.auth.session != "" {
		t.Fatal("logout retained access during outage")
	}
}
