let accessToken = null;

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token) {
  if (typeof token === 'string' && token.trim()) {
    accessToken = token.trim();
    return;
  }
  accessToken = null;
}

export function clearAccessToken() {
  accessToken = null;
}
