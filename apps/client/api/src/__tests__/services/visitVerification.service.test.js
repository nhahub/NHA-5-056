jest.mock("../../services/booking.service", () => ({
  issueStartChallenge: jest.fn(),
  getProviderStartChallenge: jest.fn(),
  recordFailedStartAttempt: jest.fn(),
  transitionVerifiedVisit: jest.fn()
}));
jest.mock("../../utils/visitVerificationRateStore", () => ({
  consume: jest.fn()
}));

const bookingService = require("../../services/booking.service");
const rateStore = require("../../utils/visitVerificationRateStore");
const verificationService = require("../../services/visitVerification.service");

describe("visit start verification credentials", () => {
  const patientId = "111111111111111111111111";
  const providerId = "222222222222222222222222";
  const bookingId = "333333333333333333333333";
  let issuedChallenge;

  beforeEach(() => {
    jest.clearAllMocks();
    issuedChallenge = null;
    rateStore.consume.mockResolvedValue(undefined);
    bookingService.issueStartChallenge.mockImplementation(async (_patientId, _bookingId, challenge) => {
      issuedChallenge = challenge;
      return { expiresAt: challenge.expiresAt };
    });
    bookingService.getProviderStartChallenge.mockImplementation(async () => issuedChallenge);
    bookingService.transitionVerifiedVisit.mockResolvedValue({ summary: { status: "in_progress" } });
    bookingService.recordFailedStartAttempt.mockResolvedValue({ exhausted: false, remainingAttempts: 4 });
  });

  test("issues one-time QR/manual credentials but persists only credential hashes", async () => {
    const result = await verificationService.generateStartCredentials(patientId, bookingId, "127.0.0.1");

    expect(result.action).toBe("start");
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(result.code).toMatch(/^\d{6}$/);
    expect(Date.parse(result.expiresAt) - Date.now()).toBeGreaterThan(4 * 60 * 1000);
    expect(Date.parse(result.expiresAt) - Date.now()).toBeLessThanOrEqual(5 * 60 * 1000);
    expect(issuedChallenge.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(issuedChallenge.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(issuedChallenge.tokenHash).not.toBe(result.token);
    expect(issuedChallenge.codeHash).not.toBe(result.code);
    expect(rateStore.consume).toHaveBeenCalledWith(expect.objectContaining({ operation: "issue-start", bookingId, actorId: patientId }));
    expect(result.ttlSeconds).toBe(300);
  });

  test("accepts a valid six-digit code and atomically delegates the consumed challenge", async () => {
    const credentials = await verificationService.generateStartCredentials(patientId, bookingId, "127.0.0.1");
    const result = await verificationService.verifyStartCredentials(providerId, bookingId, { code: credentials.code }, "127.0.0.2");

    expect(result.summary.status).toBe("in_progress");
    expect(bookingService.transitionVerifiedVisit).toHaveBeenCalledWith(expect.objectContaining({
      bookingId,
      providerUserId: providerId,
      action: "start",
      method: "manual",
      credential: expect.objectContaining({ challengeId: issuedChallenge.challengeId, field: "codeHash" })
    }));
    expect(rateStore.consume).toHaveBeenCalledWith(expect.objectContaining({ operation: "verify-start", bookingId, actorId: providerId }));
  });

  test("accepts the QR token through the same single-use transition", async () => {
    const credentials = await verificationService.generateStartCredentials(patientId, bookingId, "127.0.0.1");
    await verificationService.verifyStartCredentials(providerId, bookingId, { token: credentials.token }, "127.0.0.2");

    expect(bookingService.transitionVerifiedVisit).toHaveBeenCalledWith(expect.objectContaining({
      action: "start",
      method: "qr",
      credential: expect.objectContaining({ challengeId: issuedChallenge.challengeId, field: "tokenHash" })
    }));
  });

  test("rejects malformed or incorrect fallback codes without starting a visit", async () => {
    const credentials = await verificationService.generateStartCredentials(patientId, bookingId, "127.0.0.1");
    await expect(verificationService.verifyStartCredentials(providerId, bookingId, { code: "123" }, "127.0.0.2"))
      .rejects.toMatchObject({ statusCode: 400, code: "VALIDATION_ERROR" });
    const wrongCode = credentials.code === "000000" ? "000001" : "000000";
    await expect(verificationService.verifyStartCredentials(providerId, bookingId, { code: wrongCode }, "127.0.0.2"))
      .rejects.toMatchObject({ statusCode: 400, code: "VISIT_CREDENTIAL_INVALID" });
    expect(bookingService.transitionVerifiedVisit).not.toHaveBeenCalled();
  });

  test("a wrong code counts against the challenge and tells how many tries are left", async () => {
    const credentials = await verificationService.generateStartCredentials(patientId, bookingId, "127.0.0.1");
    const wrongCode = credentials.code === "000000" ? "000001" : "000000";
    await expect(verificationService.verifyStartCredentials(providerId, bookingId, { code: wrongCode }, "127.0.0.2"))
      .rejects.toMatchObject({ statusCode: 400, code: "VISIT_CREDENTIAL_INVALID", publicDetails: { remainingAttempts: 4 } });
    expect(bookingService.recordFailedStartAttempt).toHaveBeenCalledWith(bookingId, issuedChallenge.challengeId, verificationService.MAX_CODE_ATTEMPTS);
  });

  test("the challenge is dropped after too many wrong codes, even the right code no longer works", async () => {
    const credentials = await verificationService.generateStartCredentials(patientId, bookingId, "127.0.0.1");
    const wrongCode = credentials.code === "000000" ? "000001" : "000000";
    bookingService.recordFailedStartAttempt.mockResolvedValueOnce({ exhausted: true, remainingAttempts: 0 });
    await expect(verificationService.verifyStartCredentials(providerId, bookingId, { code: wrongCode }, "127.0.0.2"))
      .rejects.toMatchObject({ statusCode: 410, code: "VISIT_CHALLENGE_EXHAUSTED" });

    issuedChallenge = { ...issuedChallenge, failedAttempts: verificationService.MAX_CODE_ATTEMPTS };
    await expect(verificationService.verifyStartCredentials(providerId, bookingId, { code: credentials.code }, "127.0.0.2"))
      .rejects.toMatchObject({ statusCode: 410, code: "VISIT_CHALLENGE_EXHAUSTED" });
    expect(bookingService.transitionVerifiedVisit).not.toHaveBeenCalled();
  });

  test("no code shown yet and an expired code are reported separately", async () => {
    await expect(verificationService.verifyStartCredentials(providerId, bookingId, { code: "123456" }, "127.0.0.2"))
      .rejects.toMatchObject({ statusCode: 410, code: "VISIT_CHALLENGE_MISSING" });
    await verificationService.generateStartCredentials(patientId, bookingId, "127.0.0.1");
    issuedChallenge = { ...issuedChallenge, expiresAt: new Date(Date.now() - 1000) };
    await expect(verificationService.verifyStartCredentials(providerId, bookingId, { code: "123456" }, "127.0.0.2"))
      .rejects.toMatchObject({ statusCode: 410, code: "VISIT_CHALLENGE_EXPIRED" });
  });

  test("a Redis outage does not stop visits; a real rate limit still does", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    rateStore.consume.mockRejectedValue(Object.assign(new Error("down"), { statusCode: 503, code: "RATE_LIMIT_UNAVAILABLE" }));
    const credentials = await verificationService.generateStartCredentials(patientId, bookingId, "127.0.0.1");
    await verificationService.verifyStartCredentials(providerId, bookingId, { code: credentials.code }, "127.0.0.2");
    expect(bookingService.transitionVerifiedVisit).toHaveBeenCalledTimes(1);

    rateStore.consume.mockRejectedValue(Object.assign(new Error("slow down"), { statusCode: 429, code: "VISIT_VERIFICATION_RATE_LIMITED" }));
    await expect(verificationService.generateStartCredentials(patientId, bookingId, "127.0.0.1"))
      .rejects.toMatchObject({ statusCode: 429 });
    warn.mockRestore();
  });
});
