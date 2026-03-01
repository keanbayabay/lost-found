// common auth utilities
function getToken() {
  return localStorage.getItem('token');
}

function setToken(token) {
  localStorage.setItem('token', token);
}

function logout() {
  localStorage.removeItem('token');
  window.location = '/';
}

function authFetch(url, options={}) {
  const token = getToken();
  const headers = options.headers || {};
  if (token) headers['Authorization'] = 'Bearer ' + token;
  return fetch(url, {...options, headers});
}

function requireAuth() {
  if (!getToken()) {
    window.location = '/';
  }
}
