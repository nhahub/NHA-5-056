# QR visit workflow (start → live timer → end → review)

## Flow

1. **Booking confirmed.** The patient sees *Generate visit-start code*. Nothing is generated or stored before that tap.
2. **Generate.** `POST /api/bookings/:id/visit-verification/start-challenge` returns a one-time QR token, a 6-digit fallback code and `ttlSeconds` (300). Only HMAC hashes are stored on the booking. The patient's phone counts down from `ttlSeconds` with its own clock. An expired code renews itself twice while the screen stays open, then waits for a tap.
3. **Start.** The provider scans the QR code or types the code. The code is sent as soon as the 6th digit is typed. `POST /api/provider/bookings/:id/visit-verification/start` verifies the code and atomically does the following:
   - consumes the code;
   - takes the provider and patient active-visit locks;
   - sets `in_progress` and `visitStartedAt`.

   Scanning works in every browser. Chrome and Android use the built-in `BarcodeDetector`. Safari (iPhone) and Firefox use jsQR in a Web Worker.
4. **Live timer.** Both screens read `GET …/visit-status`. This is a small read with no populate, and it returns `elapsedSeconds` measured on the server. The timer adds this device's own time on top of that value, so a phone set to the wrong time still shows the right duration.
   - The patient's screen polls every 2.5 s while the QR is shown, so the start appears within about a second. During the visit it polls every 15 s.
   - The provider's screen polls every 30 s while the visit runs.
   - No screen polls while its tab is hidden.
5. **End.** The provider presses *End visit*. A confirmation shows the duration so far and, when it applies, a calm note that the visit will be reviewed. `PATCH /api/provider/bookings/:id/complete` completes the booking immediately, in one transaction:
   - sets the status;
   - records the end time and duration;
   - computes the review flags;
   - settles the payment;
   - releases the locks.

   The patient is notified. Pressing *End visit* twice returns the same result. It does not settle twice and does not show an error.
6. **After.** The patient can rate the visit or report a problem. Admins see every finished visit with its history.

## Review flags

Flags never block completion. They put the visit in the admin list under **Bookings → Visit review → Needs visit review**.

| Flag | When |
|---|---|
| `under_10_minutes` | the visit lasted less than 10 minutes |
| `over_twice_estimate` | the visit lasted more than 2 × the expected duration |
| `auto_closed` | the safety close below ended the visit |
| `started_off_schedule` | the visit started more than 2 hours before or after the booked time |

An admin with `booking_completion_review` closes a review with a note of 10–1000 characters (Admin API: `POST /bookings/:id/visit-review/acknowledge`). The note is audited and is never sent to the patient or the provider.

## Safety

- **Wrong codes.** A code allows 5 wrong tries. At the limit it is cancelled, and the patient generates a new one. A guess therefore has at most a 5 in 1,000,000 chance.
- **Redis.** The Redis rate limit is a second layer. If Redis is down, visits still start, and the per-code limit still applies.
- **One active visit.** A provider or patient can have only one running visit. The error names the provider's own running visit and links to it. It never names another provider's booking.
- **Stale locks.** A lock left by a visit that is no longer running is repaired automatically.

## Visit watchdog (`src/services/visitWatchdog.service.js`, every 5 minutes)

- **Legacy visits.** These were left by the old two-step completion: they are `in_progress` but their end is already recorded. The watchdog completes them with that recorded end and settles them.
  - A patient's old objection becomes an open problem report for the admin.
- **Overrun reminder.** The provider is reminded once when a visit runs past max(2 × the expected duration, 30 minutes).
- **Safety close.** A visit still open after max(`VISIT_AUTO_CLOSE_HOURS`, 4 × the expected duration) is completed by the system and flagged `auto_closed`.

Settings (Client API `.env`):

```
VISIT_WATCHDOG=on          # off = no watchdog at all
VISIT_AUTO_CLOSE=on        # off = reminders only, never close
VISIT_AUTO_CLOSE_HOURS=12  # minimum hours before a safety close (2 or more)
```

## Tests

- Client API: `npx jest src/__tests__/services/visit` covers completion, legacy visits, the safety close, flags, locks, codes and the watchdog.
- Admin API: `node --test tests/booking-intervention-proxy.test.js`.
- Admin web: `npx vitest run src/features/bookings`.
