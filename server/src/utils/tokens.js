import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const getAccessSecret = () => process.env.JWT_ACCESS_SECRET;
const getRefreshSecret = () => process.env.JWT_REFRESH_SECRET;
const getAccessExpiresIn = () => process.env.JWT_ACCESS_EXPIRES_IN || "15m";
const getRefreshExpiresIn = () => process.env.JWT_REFRESH_EXPIRES_IN || "7d";

export const signAccessToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    getAccessSecret(),
    { expiresIn: getAccessExpiresIn() }
  );
};

export const signRefreshToken = (user) => {
  return jwt.sign({ id: user.id }, getRefreshSecret(), {
    expiresIn: getRefreshExpiresIn(),
  });
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, getAccessSecret());
};

export const verifyRefreshToken = (token) => {
  return jwt.verify(token, getRefreshSecret());
};

export const hashToken = async (token) => {
  return bcrypt.hash(token, 10);
};

export const compareTokenHash = async (token, hash) => {
  if (!token || !hash) return false;
  return bcrypt.compare(token, hash);
};

/** Parse durations like 15m / 7d into maxAge ms for cookies */
export const refreshCookieMaxAge = () => {
  const value = getRefreshExpiresIn();
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) return 7 * 24 * 60 * 60 * 1000;

  const amount = Number(match[1]);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return amount * multipliers[unit];
};

const REFRESH_COOKIE_PATH = "/api/v1/auth";

export const setRefreshCookie = (res, refreshToken) => {
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: refreshCookieMaxAge(),
    path: REFRESH_COOKIE_PATH,
  });
};

export const clearRefreshCookie = (res) => {
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: REFRESH_COOKIE_PATH,
  });
};

export const generateTokenPair = async (user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const refreshTokenHash = await hashToken(refreshToken);

  return { accessToken, refreshToken, refreshTokenHash };
};
