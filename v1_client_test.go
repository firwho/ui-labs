//go:build windows

package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

func TestV1ProxyForwardsBearerPersistsAndStripsRotatedSession(t *testing.T) {
	var seenPath, seenAuth string
	var seenBody map[string]any
	a := mockAuth(t, func(w http.ResponseWriter, r *http.Request) {
		seenPath = r.URL.Path
		seenAuth = r.Header.Get("Authorization")
		_ = json.NewDecoder(r.Body).Decode(&seenBody)
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"session":"rotated-v1-session","memberships":[],"unlockedPackIds":["firwho-dps-color"],"cached":false}`))
	})

	result, err := a.CreatorMemberships(true)
	if err != nil {
		t.Fatalf("CreatorMemberships failed: %v", err)
	}
	if seenPath != "/v1/me/memberships" {
		t.Fatalf("unexpected path: %s", seenPath)
	}
	if seenAuth != "Bearer old-session" {
		t.Fatalf("unexpected Authorization header: %s", seenAuth)
	}
	if seenBody["force"] != true {
		t.Fatalf("expected force=true, got %#v", seenBody["force"])
	}
	if a.auth.session != "rotated-v1-session" {
		t.Fatalf("rotated session was not persisted in memory: %s", a.auth.session)
	}
	if strings.Contains(string(result), "rotated-v1-session") || strings.Contains(string(result), `"session"`) {
		t.Fatalf("sealed session leaked to frontend: %s", string(result))
	}

	dlResult, err := a.AuthorizeV1Download("firwho-dps-color", "", "stable")
	if err != nil {
		t.Fatalf("AuthorizeV1Download failed: %v", err)
	}
	if seenPath != "/v1/downloads/authorize" {
		t.Fatalf("unexpected download path: %s", seenPath)
	}
	if seenAuth != "Bearer rotated-v1-session" {
		t.Fatalf("expected rotated bearer on second call, got: %s", seenAuth)
	}
	if seenBody["packId"] != "firwho-dps-color" || seenBody["channel"] != "stable" {
		t.Fatalf("unexpected download payload: %#v", seenBody)
	}
	if _, hasVersion := seenBody["versionId"]; hasVersion {
		t.Fatalf("empty versionId should be omitted: %#v", seenBody)
	}
	if strings.Contains(string(dlResult), `"session"`) {
		t.Fatalf("sealed session leaked in download reply: %s", string(dlResult))
	}
}

func TestV1ProxyRejectsUnauthenticatedAndClearsSessionOn401(t *testing.T) {
	a := mockAuth(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"error":"Сессия истекла","errorCode":"SESSION_EXPIRED"}`))
	})
	a.auth.session = ""
	if _, err := a.CreatorMemberships(false); err == nil {
		t.Fatal("expected error without session")
	}

	a.auth.session = "expired-session"
	if _, err := a.AuthorizeV1Download("firwho-dps-color", "v1", "stable"); err == nil {
		t.Fatal("expected error on 401")
	}
	if a.auth.session != "" {
		t.Fatal("401 did not clear session")
	}
}
