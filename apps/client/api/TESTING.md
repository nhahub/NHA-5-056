# Testing Guide - M1 Test Suite

Quick reference for running the M1 booking system test suite.

## Quick Start

```bash
# Navigate to Client API
cd client/api

# Install dependencies (if not already installed)
npm install

# Run all M1 tests
npm test -- __tests__/services/

# Run with coverage
npm test -- --coverage __tests__/services/
```

## Individual Test Suites

```bash
# Unit tests (eligibility & validation)
npm test -- __tests__/services/request.service.test.js

# Integration tests (applications & offers)
npm test -- __tests__/services/marketplace.service.test.js

# Concurrency tests (CRITICAL - atomic selection)
npm test -- __tests__/services/marketplace.concurrency.test.js

# State machine tests (transitions & authorization)
npm test -- __tests__/services/booking.statemachine.test.js
```

## Expected Results

✅ **All tests should pass with 100% success rate**

```
Test Suites: 4 passed, 4 total
Tests:       60-75 passed, 60-75 total
Time:        ~5-10 seconds
```

## Success Criteria

| Test Suite | Expected | Critical |
|------------|----------|----------|
| request.service.test.js | ✅ 100% pass | Medium |
| marketplace.service.test.js | ✅ 100% pass | High |
| marketplace.concurrency.test.js | ✅ 100% pass | 🔴 CRITICAL |
| booking.statemachine.test.js | ✅ 100% pass | High |

## If Tests Fail

1. **Read the error message carefully**
   - Shows which test failed and why
   - Shows expected vs actual values

2. **Check the mock setup**
   - Are all dependencies mocked?
   - Are mocks returning correct values?

3. **Check the implementation**
   - Does the code match what the test expects?
   - Are error codes correct?

4. **Re-run after fixes**
   ```bash
   npm test -- __tests__/services/
   ```

## Critical Tests to Watch

### 🔴 Concurrency Test
**Location:** `marketplace.concurrency.test.js`  
**What it tests:** 10 parallel selections → 1 booking, 9 clean 409 errors

This is THE most important test. If this fails, the booking system is NOT safe for production.

### State Machine Test
**Location:** `booking.statemachine.test.js`  
**What it tests:** All legal and illegal status transitions

Verifies that providers can't skip states or modify bookings they don't own.

## Coverage Report

```bash
# Generate coverage report
npm test -- --coverage __tests__/services/

# View HTML report
# Opens in: client/api/coverage/lcov-report/index.html
```

**Target:** 80%+ coverage for M1 services

## Detailed Documentation

- **Full guide:** `client/api/src/__tests__/M1-test-runner.md`
- **Test summary:** `docs/booking/M1_TESTING_COMPLETE.md`
- **Session summary:** `docs/booking/SESSION3_SUMMARY.md`

## Next Steps After 100% Pass

1. ✅ All tests pass
2. Run cross-API verification (Client writes, Admin reads)
3. Update M1_COMPLETE.md with results
4. Mark M1 as complete in PROGRESS.md
5. Begin M2: Visit Tracking

---

**Last Updated:** December 4, 2026
