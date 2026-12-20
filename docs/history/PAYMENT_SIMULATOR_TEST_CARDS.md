# Tabibi Go — dedicated simulator cards

**SIMULATION MODE — NO REAL MONEY WILL BE CHARGED.** Never enter a real card or use these credentials with a payment processor. These are publicly documented synthetic test fixtures only.

| Scenario | Number | Expected backend result |
|---|---|---|
| Successful | 4111111111111111 | success |
| Declined | 4000000000000002 | declined |
| Insufficient funds | 4000000000009995 | insufficient_funds |

Use cardholder `TABIBI GO TEST`, expiry `12/30`, CVV `123` for each. For expiration testing use the success number with an already expired date, e.g. `01/20`; the backend validates the end of the expiry month in UTC before returning `expired_card`. Invalid months, malformed expiration and unrecognized card numbers are rejected. Future expiry dates other than 12/30 are not accepted for these dedicated fixtures. Once December 2030 ends, these fixtures will expire by design.

## Local development setup

1. Use a dedicated non-production MongoDB replica set or Atlas development database supporting transactions. Keep the Client and Admin applications pointed at the same development database.
2. Preserve your local environment values; add `PAYMENT_SIMULATION_ENABLED=true` to `api/.env` for testing only. The example defaults to false. No external gateway is used.
3. Install the existing pinned dependencies in each of `api`, `web`, `adminapi`, `adminweb` using `npm ci` and a compatible Node version (22.22.2 or newer compatible LTS, subject to the lockfiles).
4. Run `npm run test:payment` in `api`. Start the Client backend and frontend using their existing `npm run dev` scripts. Start Admin using its existing scripts.
5. On the patient account select an eligible provider's offer for a future appointment. Open its pending-payment booking details. The development-only checkout buttons fill the three synthetic credentials. They do not submit or choose the payment result.
6. First try a declined card, then insufficient funds, then expired expiry. Check that booking remains pending, no wallet credits exist, and failed attempts are visible in history. Next pay with the successful test card. Check booking confirmation, transaction reference, pending provider earnings and pending commission. Verify repeat payment requests never create another successful payment.
7. On a separate successfully paid booking, cancel before service starts and check the full refund, reversed pending allocations, schedule release and read-only chat. On another booking, complete it and verify settlement, then try the fixed simulated payout reference Visa ending 1234. Pending earnings must not be withdrawable.
8. Check Admin Finance dashboard simulation journal and commission settings. Change the commission in the isolated test database and verify that existing journal rows retain their prior rate.
9. In both locales and at mobile and desktop widths, verify card front/back flip on CVV focus/blur, reduced motion, keyboard navigation, success and failure messages and booking link. Test with independent Patient, Provider and Admin identities.

Do not use production accounts, real card numbers, or live financial data. No cardholder, full card number, CVV or expiry is written to the new financial journal. The frontend holds input only in transient React state; CVV is masked, cleared after attempts, and all card fields clear on success. There is no real card processing or real withdrawal.
