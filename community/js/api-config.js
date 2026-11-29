// Local mode uses the same hostname as the page so session cookies remain same-site.
const host = window.location.hostname;
const local = ["localhost", "127.0.0.1", "::1"].includes(host);
window.FREELAND_COMMUNITY_CONFIG = Object.freeze({
  apiBaseUrl: local ? `${window.location.protocol}//${host}:8001` : "",
  endpoints: Object.freeze({ health: "/api/health", categories: "/api/community/categories", posts: "/api/community/posts", me: "/api/auth/me", login: "/api/auth/login", register: "/api/auth/register", logout: "/api/auth/logout", profile: "/api/profile" })
});
