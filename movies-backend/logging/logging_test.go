package logging

import (
	"bytes"
	"errors"
	"log/slog"
	"strings"
	"testing"
)

func TestRedactMasksSensitiveSecrets(t *testing.T) {
	input := "err authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyX2lkIjoxfQ.sig123 cookie refresh_token=superSecretCookieVal; postgres://user:dbpass123@db.local:5432/app email=alice@example.com"
	out := Redact(input)

	for _, leaked := range []string{"eyJhbGciOiJIUzI1NiJ9", "sig123", "superSecretCookieVal", "dbpass123", "alice@example.com"} {
		if strings.Contains(out, leaked) {
			t.Fatalf("Redact failed to mask %q in %q", leaked, out)
		}
	}
}

func TestSecurityAndErrorLoggingRedaction(t *testing.T) {
	prev := slog.Default()
	var buf bytes.Buffer
	slog.SetDefault(slog.New(slog.NewTextHandler(&buf, nil)))
	defer slog.SetDefault(prev)

	Security("refresh_token_reuse_detected",
		"user_id", 42,
		"family_id", "fam-123",
		"refresh_token", "raw-secret-refresh-token",
		"access_token", "eyJhbGciOiJIUzI1NiJ9.payload.sig",
	)
	Error("auth", "refresh", errors.New("failed with bearer eyJhbGciOiJIUzI1NiJ9.abc.def"))

	logged := buf.String()
	for _, secret := range []string{"raw-secret-refresh-token", "eyJhbGciOiJIUzI1NiJ9"} {
		if strings.Contains(logged, secret) {
			t.Fatalf("log output leaked secret %q: %s", secret, logged)
		}
	}
	if !strings.Contains(logged, "user_id=42") || !strings.Contains(logged, "family_id=fam-123") {
		t.Fatalf("expected non-sensitive fields preserved in log: %s", logged)
	}
}
