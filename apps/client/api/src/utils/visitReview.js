"use strict";

// Review flags for a finished visit. A flag never blocks completion: it only puts the visit in the
// admin review list. Kept in one place so the completion path, the watchdog and the tests agree.

const SHORT_VISIT_SECONDS = 10 * 60;
const OFF_SCHEDULE_MS = 2 * 60 * 60 * 1000;

const VISIT_REVIEW_FLAGS = ["under_10_minutes", "over_twice_estimate", "auto_closed", "started_off_schedule"];
// visitDurationReviewReason keeps one value for older readers (the first duration flag).
const DURATION_FLAGS = ["auto_closed", "under_10_minutes", "over_twice_estimate"];

const time = (value) => (value ? new Date(value).getTime() : NaN);

function visitReviewFlags({ durationSeconds, expectedMinutes, startedAt, scheduledAt, autoClosed = false }) {
  const flags = [];
  const seconds = Number(durationSeconds);
  const expected = Number(expectedMinutes);
  if (autoClosed) flags.push("auto_closed");
  else if (Number.isFinite(seconds) && seconds < SHORT_VISIT_SECONDS) flags.push("under_10_minutes");
  else if (Number.isFinite(seconds) && expected > 0 && seconds > expected * 120) flags.push("over_twice_estimate");
  const start = time(startedAt);
  const scheduled = time(scheduledAt);
  if (Number.isFinite(start) && Number.isFinite(scheduled) && Math.abs(start - scheduled) > OFF_SCHEDULE_MS) {
    flags.push("started_off_schedule");
  }
  return flags;
}

const durationReason = (flags) => DURATION_FLAGS.find((flag) => flags.includes(flag)) || null;

module.exports = {
  SHORT_VISIT_SECONDS,
  OFF_SCHEDULE_MS,
  VISIT_REVIEW_FLAGS,
  visitReviewFlags,
  durationReason
};
