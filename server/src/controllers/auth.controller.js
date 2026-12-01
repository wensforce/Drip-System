import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import {
  conflict,
  created,
  notFound,
  ok,
  unauthorized,
} from "../utils/response.js";
import {
  clearRefreshCookie,
  compareTokenHash,
  generateTokenPair,
  setRefreshCookie,
  verifyRefreshToken,
} from "../utils/tokens.js";

const sanitizeUser = (user) => {
  const { password, refreshTokenHash, ...safe } = user;
  return safe;
};

const issueTokens = async (res, user) => {
  const { accessToken, refreshToken, refreshTokenHash } =
    await generateTokenPair(user);

  await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash },
  });

  setRefreshCookie(res, refreshToken);

  return { accessToken, refreshToken, user: sanitizeUser(user) };
};

export const register = async (req, res) => {
  const { email, password } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return conflict(res, "Email already registered");
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, password: hashedPassword },
  });

  const tokens = await issueTokens(res, user);
  return created(res, tokens, "User registered successfully");
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return unauthorized(res, "Invalid credentials");
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return unauthorized(res, "Invalid credentials");
  }

  const tokens = await issueTokens(res, user);
  return ok(res, tokens, "Login successful");
};

export const refresh = async (req, res) => {
  const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

  if (!refreshToken) {
    return unauthorized(res, "Refresh token required");
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    clearRefreshCookie(res);
    return unauthorized(res, "Invalid or expired refresh token");
  }

  const user = await prisma.user.findUnique({ where: { id: payload.id } });
  if (!user?.refreshTokenHash) {
    clearRefreshCookie(res);
    return unauthorized(res, "Refresh token revoked");
  }

  const matches = await compareTokenHash(refreshToken, user.refreshTokenHash);
  if (!matches) {
    // Possible reuse — revoke stored token
    await prisma.user.update({
      where: { id: user.id },
      data: { refreshTokenHash: null },
    });
    clearRefreshCookie(res);
    return unauthorized(res, "Refresh token reuse detected");
  }

  const tokens = await issueTokens(res, user);
  return ok(res, tokens, "Token refreshed");
};

export const logout = async (req, res) => {
  const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

  if (refreshToken) {
    try {
      const payload = verifyRefreshToken(refreshToken);
      await prisma.user.update({
        where: { id: payload.id },
        data: { refreshTokenHash: null },
      });
    } catch {
      // Token already invalid — still clear cookie
    }
  }

  clearRefreshCookie(res);
  return ok(res, null, "Logged out successfully");
};

export const getUser = async (req, res) => {
  const { id } = req.params;
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) {
    return notFound(res, "User not found");
  }
  return ok(res, sanitizeUser(user));
};

export const updateUser = async (req, res) => {
  const { id } = req.params;
  const { email, password } = req.body;

  const data = {};
  if (email) data.email = email;
  if (password) data.password = await bcrypt.hash(password, 10);

  const user = await prisma.user.update({
    where: { id },
    data,
  });
  return ok(res, sanitizeUser(user), "User updated successfully");
};

export const me = async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) {
    return notFound(res, "User not found");
  }
  return ok(res, sanitizeUser(user));
};
