import passport from "passport";
import * as AuthService from "../services/auth.service.js";
import * as MailService from "../services/mail.service.js";
import {
  beginGoogleOAuth,
  completeGoogleOAuthCallback,
  createDesktopAuthorizationCode,
  exchangeAuthorizationCode,
} from "../services/auth/oauth.service.js";
import catchAsync from "../utils/catchAsync.js";

const getRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const getRefreshCookieClearOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax",
});

const serializeUser = (user) => ({
  id: user._id,
  name: user?.name,
  email: user.email,
  avatar: user.avatar,
  isVerified: user.isVerified,
});

const setRefreshCookie = (res, refreshToken) =>
  res.cookie("refreshToken", refreshToken, getRefreshCookieOptions());

const sendAuthenticatedResponse = (res, { user, accessToken, refreshToken }) => {
  setRefreshCookie(res, refreshToken);
  res.status(200).json({
    success: true,
    message: "Email verified successfully.",
    accessToken,
    refreshToken,
    user: serializeUser(user),
  });
};

export const registerUser = catchAsync(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ message: "Please provide name, email and password" });
  }

  const { user, verificationToken, verificationOtp } =
    await AuthService.registerUser({ name, email, password });

  const verificationUrl = `${process.env.FRONTEND_URL}/verify-email/${verificationToken}`;
  MailService.sendVerificationEmail(
    email,
    name,
    verificationUrl,
    verificationOtp,
  ).catch((err) => {
    console.error("Verification email sending failed on register:", err);
  });

  res.status(201).json({
    success: true,
    message:
      "Registration successful! Please check your email to verify your account.",
    user: serializeUser(user),
  });
});

export const verifyOtp = catchAsync(async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res
      .status(400)
      .json({ message: "Please provide email and 6-digit verification code" });
  }

  const result = await AuthService.verifyUserOtp(email, otp);
  sendAuthenticatedResponse(res, result);
});

export const verifyEmail = catchAsync(async (req, res) => {
  const { token } = req.params;
  const result = await AuthService.verifyUserEmail(token);
  sendAuthenticatedResponse(res, result);
});

export const resendVerification = catchAsync(async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res
      .status(400)
      .json({ message: "Please provide your email address" });
  }

  await AuthService.resendVerificationToken(email);

  res.status(200).json({
    success: true,
    message: "A new verification email has been sent. Please check your inbox.",
  });
});

export const loginUser = catchAsync(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res
      .status(400)
      .json({ message: "Please provide email and password" });
  }

  const { user, accessToken, refreshToken } =
    await AuthService.loginUser(email, password);

  setRefreshCookie(res, refreshToken);
  res.status(200).json({
    success: true,
    accessToken,
    user: serializeUser(user),
  });
});

export const getAllUsers = catchAsync(async (req, res) => {
  const users = await AuthService.fetchAllUsers();
  res.status(200).json({ success: true, users });
});

export const getShowcaseUsers = catchAsync(async (req, res) => {
  const users = await AuthService.fetchShowcaseUsers();
  res.status(200).json({ success: true, users });
});

export const refreshToken = catchAsync(async (req, res) => {
  // Desktop clients send the current rotated token explicitly.
  const clientRefreshToken =
    req.get("X-Refresh-Token") ?? req.cookies.refreshToken;

  const { accessToken, refreshToken, user } =
    await AuthService.refreshAccessToken(clientRefreshToken);

  setRefreshCookie(res, refreshToken);
  res.status(200).json({
    success: true,
    accessToken,
    // Desktop clients persist the rotated token in secure storage.
    refreshToken,
    user: serializeUser(user),
  });
});

export const logoutUser = catchAsync(async (req, res) => {
  // Desktop/mobile clients send the rotated token explicitly. Prefer it over a
  // potentially stale browser cookie, mirroring the refresh endpoint.
  const clientRefreshToken =
    req.get("X-Refresh-Token") ?? req.cookies.refreshToken;

  await AuthService.logoutUser(clientRefreshToken);
  res.clearCookie("refreshToken", getRefreshCookieClearOptions());

  res.json({ message: "Logged out successfully" });
});

export const getMe = catchAsync(async (req, res) => {
  const user = await AuthService.getUserById(req.user._id);

  res.status(200).json({
    success: true,
    user: serializeUser(user),
  });
});

export const desktopLogin = catchAsync(async (req, res) => {
  const { authorizationCode, redirectUri } =
    await createDesktopAuthorizationCode({
      email: req.body.email,
      password: req.body.password,
      codeChallenge: req.body.code_challenge,
      redirectUri: req.body.redirect_uri,
      clientId: req.body.clientId,
      clientType: req.body.clientType,
    });

  res.status(200).json({
    success: true,
    authorizationCode,
    redirectUri,
  });
});

export const initiateGoogleAuth = catchAsync(async (req, res, next) => {
  const oauthState = await beginGoogleOAuth({
    codeChallenge: req.query.code_challenge,
    redirectUri: req.query.redirect_uri,
    clientId: req.query.clientId,
    clientType: req.query.clientType,
  });

  passport.authenticate("google", {
    scope: ["profile", "email"],
    state: oauthState,
    session: false,
  })(req, res, next);
});

export const googleCallback = catchAsync(async (req, res) => {
  const targetRedirectUri = await completeGoogleOAuthCallback({
    user: req.user,
    state: req.query.state,
  });

  res.redirect(targetRedirectUri);
});

export const exchangeCode = catchAsync(async (req, res) => {
  const { user, accessToken, refreshToken, isDeviceClient } =
    await exchangeAuthorizationCode({
      code: req.body.code,
      codeVerifier: req.body.code_verifier,
    });

  const responsePayload = {
    success: true,
    accessToken,
    user: serializeUser(user),
  };

  if (isDeviceClient) {
    responsePayload.refreshToken = refreshToken;
  } else {
    setRefreshCookie(res, refreshToken);
  }

  return res.status(200).json(responsePayload);
});

export const forgotPassword = catchAsync(async (req, res) => {
  const { email } = req.body;

  const resetToken = await AuthService.generatePasswordResetToken(email);
  const resetUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;
  await MailService.sendResetPasswordEmail(email, resetUrl);

  res.status(200).json({
    success: true,
    message: "A reset link has been sent to your email.",
  });
});

export const resetPassword = catchAsync(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;
  await AuthService.resetUserPassword(token, password);

  res.status(200).json({
    success: true,
    message:
      "Password reset successfully. You can now login with your new password.",
  });
});
