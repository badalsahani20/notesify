import crypto from "node:crypto";
import User from "../../models/user.model.js";
import { redis } from "../../../config/redis.js";
import * as AuthService from "../auth.service.js";

const ALLOWED_DESKTOP_REDIRECTS = [
  "notesify://callback",
  "https://localhost:5500/oauth-success",
];

const ALLOWED_CLIENT_TYPES = ["desktop", "mobile"];
const MAX_ACTIVE_SESSIONS = 5;

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const parseStoredJson = (rawValue) =>
  typeof rawValue === "string" ? JSON.parse(rawValue) : rawValue;

const storeAuthorizationCode = async (authorizationCode, authorizationCodeData) => {
  await redis.set(
    `authorization_code:${authorizationCode}`,
    JSON.stringify(authorizationCodeData),
    { ex: 60 },
  );
};

export const createDesktopAuthorizationCode = async ({
  email,
  password,
  codeChallenge: rawCodeChallenge,
  redirectUri: rawRedirectUri,
  clientId: rawClientId,
  clientType: rawClientType,
}) => {
  const emailVal = email?.trim();
  const passwordVal = password;
  const codeChallenge = rawCodeChallenge?.trim();
  const redirectUri = rawRedirectUri?.trim();
  const clientIdVal = rawClientId?.trim();
  const clientTypeVal = rawClientType?.trim();

  if (!emailVal || !passwordVal || !codeChallenge || !redirectUri) {
    throw createHttpError("All fields are required.", 400);
  }

  const clientId = clientIdVal || "notesify-desktop";
  const clientType = clientTypeVal || "desktop";

  if (!ALLOWED_CLIENT_TYPES.includes(clientType)) {
    throw createHttpError("Invalid client type.", 400);
  }

  if (!ALLOWED_DESKTOP_REDIRECTS.includes(redirectUri)) {
    throw createHttpError("Invalid redirect URI.", 400);
  }

  // Authenticate credentials. Tokens are issued only after the authorization
  // code exchange.
  const user = await AuthService.verifyCredentials(emailVal, passwordVal);

  const authorizationCode = crypto.randomBytes(32).toString("hex");
  await storeAuthorizationCode(authorizationCode, {
    userId: user._id.toString(),
    clientId,
    clientType,
    codeChallenge,
    redirectUri,
  });

  return { authorizationCode, redirectUri };
};

export const beginGoogleOAuth = async ({
  codeChallenge: rawCodeChallenge,
  redirectUri: rawRedirectUri,
  clientId: rawClientId,
  clientType: rawClientType,
}) => {
  const codeChallenge = rawCodeChallenge?.trim();
  const redirectUri = rawRedirectUri?.trim();
  const clientIdValue = rawClientId?.trim();
  const clientTypeValue = rawClientType?.trim();

  // Only PKCE flows need persisted state.
  const isPkceFlow =
    codeChallenge !== undefined || redirectUri !== undefined;

  if (!isPkceFlow) {
    return undefined;
  }

  // Both parameters are required for PKCE.
  if (!codeChallenge || !redirectUri) {
    throw createHttpError(
      "Both code_challenge and redirect_uri are required.",
      400,
    );
  }

  const clientId = clientIdValue || "notesify-desktop";
  const clientType = clientTypeValue || "desktop";

  if (!ALLOWED_CLIENT_TYPES.includes(clientType)) {
    throw createHttpError("Invalid client type.", 400);
  }

  // Prevent open redirect attacks.
  if (!ALLOWED_DESKTOP_REDIRECTS.includes(redirectUri)) {
    throw createHttpError("Invalid redirect URI.", 400);
  }

  const oauthState = crypto.randomBytes(16).toString("hex");
  const oauthStateData = {
    codeChallenge,
    redirectUri,
    clientId,
    clientType,
  };

  await redis.set(
    `oauth_state:${oauthState}`,
    JSON.stringify(oauthStateData),
    { ex: 300 },
  );

  return oauthState;
};

export const completeGoogleOAuthCallback = async ({ user, state }) => {
  let oauthStateData = null;

  if (state) {
    const rawState = await redis.get(`oauth_state:${state}`);
    if (rawState) await redis.del(`oauth_state:${state}`);

    if (!rawState) {
      return `${process.env.FRONTEND_URL}/login?error=Invalid+or+expired+OAuth+state`;
    }

    oauthStateData = parseStoredJson(rawState);
  }

  const authorizationCode = crypto.randomBytes(32).toString("hex");
  let authCodeData;
  let targetRedirectUri;

  if (oauthStateData) {
    authCodeData = {
      userId: user._id.toString(),
      clientId: oauthStateData.clientId,
      clientType: oauthStateData.clientType,
      codeChallenge: oauthStateData.codeChallenge,
      redirectUri: oauthStateData.redirectUri,
    };

    const redirectUrl = new URL(oauthStateData.redirectUri);
    redirectUrl.searchParams.set("code", authorizationCode);
    targetRedirectUri = redirectUrl.toString();
  } else {
    // Standard web OAuth flow.
    authCodeData = {
      userId: user._id.toString(),
      clientId: "notesify-web",
      clientType: "web",
    };

    const redirectUrl = new URL(`${process.env.FRONTEND_URL}/oauth-success`);
    redirectUrl.searchParams.set("code", authorizationCode);
    targetRedirectUri = redirectUrl.toString();
  }

  await storeAuthorizationCode(authorizationCode, authCodeData);
  return targetRedirectUri;
};

export const exchangeAuthorizationCode = async ({
  code: rawCode,
  codeVerifier: rawCodeVerifier,
}) => {
  const code = rawCode?.trim();
  const codeVerifier = rawCodeVerifier?.trim();

  if (!code) {
    throw createHttpError("Authorization code is required.", 400);
  }

  // 1. Consume the authorization code.
  const rawAuthorizationCodeData = await redis.get(
    `authorization_code:${code}`,
  );
  if (rawAuthorizationCodeData) {
    await redis.del(`authorization_code:${code}`);
  }

  if (!rawAuthorizationCodeData) {
    throw createHttpError("Invalid or expired authorization code.", 400);
  }

  const authorizationCodeData = parseStoredJson(rawAuthorizationCodeData);

  // 2. PKCE verification (desktop / mobile only).
  if (authorizationCodeData.codeChallenge) {
    if (!codeVerifier) {
      throw createHttpError("code_verifier is required.", 400);
    }

    const computedChallenge = crypto
      .createHash("sha256")
      .update(codeVerifier)
      .digest("base64url");

    const expected = Buffer.from(authorizationCodeData.codeChallenge);
    const actual = Buffer.from(computedChallenge);

    if (
      expected.length !== actual.length ||
      !crypto.timingSafeEqual(expected, actual)
    ) {
      throw createHttpError("Invalid code_verifier.", 401);
    }
  }

  // 3. Lookup authenticated user.
  const user = await AuthService.getUserById(authorizationCodeData.userId);
  if (!user) {
    throw createHttpError("Invalid user.", 404);
  }

  // 4. Generate tokens.
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();

  // 5. Store hashed refresh token, keeping only the latest sessions.
  const hashedRefreshToken = AuthService.hashRefreshToken(refreshToken);
  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        refreshToken: {
          $each: [{ token: hashedRefreshToken }],
          $slice: -MAX_ACTIVE_SESSIONS,
        },
      },
    },
  );

  return {
    user,
    accessToken,
    refreshToken,
    isDeviceClient: ["desktop", "mobile"].includes(
      authorizationCodeData.clientType,
    ),
  };
};
