# M1 Test Suite - Execution Guide

This document describes how to run the M1 test suite and interpret results.

## Test Files

### Unit Tests
1. **request.service.test.js** - Patient eligibility and request validation
2. **marketplace.service.test.js** - Provider applications and offer comparison

### Integration Tests
3. **marketplace.concurrency.test.js** 🔴 **CRITICAL** - Atomic selection with 10+ parallel requests
4. **booking.statemachine.test.js** - Status transitions and state machine validation

## Running Tests

### Prerequisites
```bash
cd client/api
npm install
```

### Run All M1 Tests
```bash
# Run all tests in __tests__ directory
npm test -- __tests__/services/

# Or run specific test files
npm test -- __tests__/services/request.service.test.js
npm test -- __tests__/services/marketplace.service.test.js
npm test -- __tests__/services/marketplace.concurrency.test.js
npm test -- __tests__/services/booking.statemachine.test.js
```

### Run with Coverage
```bash
npm test -- --coverage __tests__/services/
```

### Run Critical Concurrency Test Only
```bash
npm test -- __tests__/services/marketplace.concurrency.test.js
```

## Expected Results

### request.service.test.js
- ✅ Eligibility check passes for verified patients
- ✅ Throws PROFILE_INCOMPLETE for missing fields
- ✅ Throws PATIENT_NOT_VERIFIED when unverified with no docs
- ✅ Passes when unverified but has approved required docs
- ✅ Validation rejects short descriptions, unsupported areas, times too soon, budgets too low
- ✅ Request creation succeeds with valid data

**Expected:** All tests pass, ~10-15 test cases

### marketplace.service.test.js
- ✅ Provider eligibility checks (approved + authorized)
- ✅ Throws PROVIDER_NOT_APPROVED for unapproved providers
- ✅ Throws SERVICE_NOT_AUTHORIZED when not authorized
- ✅ Application creation increments offersCount
- ✅ Throws APPLICATION_ALREADY_EXISTS for duplicates
- ✅ Throws REQUEST_NOT_OPEN for non-open requests
- ✅ Offer comparison returns provider profiles (no N+1)
- ✅ Privacy enforced (no phone, email, documents)
- ✅ Authorization enforced (non-owner gets 404)

**Expected:** All tests pass, ~15-20 test cases

### marketplace.concurrency.test.js 🔴 CRITICAL
- ✅ **10 parallel selections → 1 booking, 9 clean 409 errors**
- ✅ All errors have code CONCURRENT_MODIFICATION
- ✅ Exactly 1 request update succeeds
- ✅ Exactly 1 offer update succeeds
- ✅ Exactly 1 booking created
- ✅ Idempotent selection (repeat returns 409)
- ✅ Stale data detection (409 when status changed)
- ✅ Transaction rollback on failure

**Expected:** All tests pass, ~8-10 test cases

**This is the MOST IMPORTANT test.** If this test fails, the booking system is NOT safe for production.

### booking.statemachine.test.js
- ✅ All legal transitions succeed (11 transitions)
- ✅ All illegal transitions blocked (10+ transitions)
- ✅ Provider-only transitions enforced
- ✅ Non-participant blocked (403)
- ✅ Conditional updates detect races (409)
- ✅ History tracking appends entries
- ✅ Completion deducts commission
- ✅ Completion emits domain event

**Expected:** All tests pass, ~25-30 test cases

## Success Criteria

| Test Suite | Pass Rate | Critical |
|------------|-----------|----------|
| request.service.test.js | 100% | Medium |
| marketplace.service.test.js | 100% | High |
| marketplace.concurrency.test.js | 100% | 🔴 CRITICAL |
| booking.statemachine.test.js | 100% | High |

**Overall:** All tests must pass with 100% success rate.

## Troubleshooting

### Test Failures

#### "Cannot find module"
```bash
# Install dependencies
npm install
```

#### "Timeout exceeded"
Increase Jest timeout in test file:
```javascript
jest.setTimeout(10000); // 10 seconds
```

#### "Database connection error"
These are unit tests with mocked database - no real DB connection needed. If you see this error, check that mongoose is properly mocked.

#### "Race condition test flaky"
The concurrency test uses mocks to simulate races. If flaky:
1. Check mock implementation (request update should fail after first success)
2. Verify Promise.all() runs all selections in parallel
3. Ensure no sleeps/delays that serialize execution

### Common Issues

1. **Mock not resetting between tests**
   - Solution: Add `jest.clearAllMocks()` in `afterEach()`

2. **Async test not awaiting**
   - Solution: Ensure all test functions are `async` and use `await`

3. **Wrong error expectations**
   - Solution: Use `.rejects.toMatchObject()` for async errors

## Next Steps After Tests Pass

1. **Update M1_COMPLETE.md** with test results
2. **Update PROGRESS.md** with testing completion
3. **Run cross-API verification** (Client writes, Admin reads)
4. **Begin M2: Visit Tracking**

## Notes

- All tests use Jest mocks (no real database)
- Concurrency test simulates 10 parallel requests
- State machine test covers all legal and illegal transitions
- Tests follow AAA pattern (Arrange, Act, Assert)
- Error codes match those in the implementation

**Last Updated:** December 4, 2026
