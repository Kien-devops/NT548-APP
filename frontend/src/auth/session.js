const tokenKey = 'nt548_access_token';
const userKey = 'nt548_current_user';

export function getAccessToken() {
  return sessionStorage.getItem(tokenKey) || localStorage.getItem(tokenKey);
}
export function clearSession() {
  for (const storage of [sessionStorage, localStorage]) {
    storage.removeItem(tokenKey);
    storage.removeItem(userKey);
  }
}
export function saveSession(data, remember) {
  clearSession();
  const storage = remember ? localStorage : sessionStorage;
  storage.setItem(tokenKey, data.access_token);
  storage.setItem(userKey, JSON.stringify(data.user));
}
export function endSession() {
  clearSession();
  location.replace('/login.html');
}
