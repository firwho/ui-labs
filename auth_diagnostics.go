package main

import (
	"crypto/x509"
	"encoding/json"
	"errors"
	"net"
	"os"
	"path/filepath"
	"regexp"
	"time"
)

type authFailure struct {
	message, code, requestID string
	retryAt                  time.Time
}

func (e *authFailure) Error() string {
	text := e.message
	if e.code != "" {
		text += " [" + e.code + "]"
	}
	if e.requestID != "" {
		text += " Код запроса: " + e.requestID
	}
	return text
}

var diagnosticCodePattern = regexp.MustCompile(`^[A-Z][A-Z0-9_]{0,79}$`)
var requestIDPattern = regexp.MustCompile(`^[a-f0-9-]{36}$`)

func safeDiagnosticCode(value string) string {
	if diagnosticCodePattern.MatchString(value) {
		return value
	}
	return "AUTH_HTTP_ERROR"
}
func safeRequestID(value string) string {
	if requestIDPattern.MatchString(value) {
		return value
	}
	return ""
}

func transportFailure(err error) *authFailure {
	var authority x509.UnknownAuthorityError
	var hostname x509.HostnameError
	var invalid x509.CertificateInvalidError
	if errors.As(err, &authority) || errors.As(err, &hostname) || errors.As(err, &invalid) {
		return &authFailure{code: "CLIENT_TLS_CERTIFICATE", message: "Windows отклонила сертификат Cloudflare. Проверьте дату Windows и HTTPS-фильтрацию антивируса или прокси"}
	}
	var dns *net.DNSError
	var network net.Error
	if errors.As(err, &dns) {
		return &authFailure{code: "CLIENT_DNS", message: "Windows не удалось определить адрес сервиса Cloudflare"}
	}
	if errors.As(err, &network) && network.Timeout() {
		return &authFailure{code: "CLIENT_TIMEOUT", message: "Cloudflare не ответил за 15 секунд"}
	}
	return &authFailure{code: "CLIENT_CONNECTION", message: "Не удалось установить защищённое соединение Windows → Cloudflare"}
}

// Allowlisted metadata only. Never write error strings, tokens, bodies or user data.
// Caller holds auth mutex. Rotation bounds local diagnostics to about 2 MiB.
func (c *authClient) recordAuthFailure(endpoint string, status int, failure *authFailure) {
	if endpoint != "/session" && endpoint != "/exchange" && endpoint != "/authorize" && endpoint != "/catalog" && endpoint != "/logout" {
		return
	}
	sessionPath, err := c.path()
	if err != nil {
		return
	}
	logPath := filepath.Join(filepath.Dir(sessionPath), "auth-diagnostics.jsonl")
	if os.MkdirAll(filepath.Dir(logPath), 0700) != nil {
		return
	}
	if info, err := os.Stat(logPath); err == nil && info.Size() >= 1<<20 {
		_ = os.Remove(logPath + ".previous")
		if os.Rename(logPath, logPath+".previous") != nil {
			return
		}
	}
	file, err := os.OpenFile(logPath, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
	if err != nil {
		return
	}
	defer file.Close()
	_ = json.NewEncoder(file).Encode(struct {
		Time      string `json:"time"`
		Endpoint  string `json:"endpoint"`
		HTTP      int    `json:"http"`
		Code      string `json:"code"`
		RequestID string `json:"requestId,omitempty"`
		RetryAt   string `json:"retryAt,omitempty"`
	}{time.Now().UTC().Format(time.RFC3339), endpoint, status, safeDiagnosticCode(failure.code), safeRequestID(failure.requestID), retryTimestamp(failure.retryAt)})
}

func retryTimestamp(at time.Time) string {
	if at.IsZero() {
		return ""
	}
	return at.UTC().Format(time.RFC3339)
}
