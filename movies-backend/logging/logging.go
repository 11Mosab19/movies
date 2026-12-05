package logging

import (
	"log/slog"
	"regexp"
	"strings"
)

var (
	credentialURLPattern  = regexp.MustCompile(`(?i)((?:postgres(?:ql)?|cloudinary)://[^:\s/@]+:)[^@\s/]+@`)
	bearerTokenPattern    = regexp.MustCompile(`(?i)\b(bearer)\s+[A-Za-z0-9._~+/-]+=*`)
	jwtPattern            = regexp.MustCompile(`\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*\b`)
	cookieSecretPattern   = regexp.MustCompile(`(?i)\b(refresh_token)\s*=\s*[^;\s,]+`)
	sensitiveValuePattern = regexp.MustCompile(`(?i)\b(password|access[_-]?token|refresh[_-]?token|token|secret|api[_-]?key|authorization)\b\s*([=:])\s*("[^"]*"|'[^']*'|[^,\s;]+)`)
	emailValuePattern     = regexp.MustCompile(`(?i)(email\s*\)?\s*=\s*\(?)[^\s,;\)]+`)
)

func Error(component, operation string, err error) {
	attributes := []any{
		"component", component,
		"operation", operation,
	}
	if err != nil {
		attributes = append(attributes, "cause", Redact(err.Error()))
	}

	slog.Error("internal server error", attributes...)
}

// Security records security-relevant events while redacting sensitive keys and values.
func Security(event string, attrs ...any) {
	attributes := make([]any, 0, len(attrs)+2)
	attributes = append(attributes, "event", event)
	for i := 0; i < len(attrs); i += 2 {
		if i+1 >= len(attrs) {
			break
		}
		key, ok := attrs[i].(string)
		if !ok {
			continue
		}
		val := attrs[i+1]
		if isSensitiveKey(key) {
			val = "[REDACTED]"
		} else if strVal, ok := val.(string); ok {
			val = Redact(strVal)
		}
		attributes = append(attributes, key, val)
	}

	slog.Warn("security event", attributes...)
}

func isSensitiveKey(key string) bool {
	lower := strings.ToLower(strings.TrimSpace(key))
	switch lower {
	case "password", "secret", "token", "access_token", "refresh_token", "hashed_token", "authorization", "cookie", "email":
		return true
	default:
		return strings.Contains(lower, "secret") || strings.Contains(lower, "password") || strings.Contains(lower, "token")
	}
}

// Redact masks credentials, tokens, cookies, and emails in log messages.
func Redact(message string) string {
	message = credentialURLPattern.ReplaceAllString(message, "${1}[REDACTED]@")
	message = bearerTokenPattern.ReplaceAllString(message, "${1} [REDACTED]")
	message = jwtPattern.ReplaceAllString(message, "[REDACTED_JWT]")
	message = cookieSecretPattern.ReplaceAllString(message, "${1}=[REDACTED]")
	message = sensitiveValuePattern.ReplaceAllString(message, "${1}${2}[REDACTED]")
	return emailValuePattern.ReplaceAllString(message, "${1}[REDACTED]")
}
