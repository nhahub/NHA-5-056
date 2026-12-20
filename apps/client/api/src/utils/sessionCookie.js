const getSessionCookieName = () => process.env.SESSION_COOKIE_NAME || "jwt";

const getSessionCookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
});

const setSessionCookie = (res, token, absoluteExpiresAt) => {
  res.cookie(getSessionCookieName(), token, {
    ...getSessionCookieOptions(),
    maxAge: Math.max(0, new Date(absoluteExpiresAt).getTime() - Date.now()),
  });
};

const clearSessionCookie = (res) => {
  res.clearCookie(getSessionCookieName(), getSessionCookieOptions());
};

const getCookieSessionToken = (req) => {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  const targetName = getSessionCookieName();
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === targetName) {
      const rawVal = pair.slice(idx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
};

const getSessionCredential = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) return { token: authHeader.split(" ")[1], source: "bearer" };
  return { token: getCookieSessionToken(req), source: "cookie" };
};
const getSessionTokenFromRequest = req => getSessionCredential(req).token;

module.exports = {
  getCookieSessionToken,
  getSessionCredential,
  getSessionCookieName,
  setSessionCookie,
  clearSessionCookie,
  getSessionTokenFromRequest,
};
