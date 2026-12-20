// Sequential explicit human decisions, not an automatic AI approval and not an atomic transaction.
export async function approveReviewedSequentially(ids: readonly string[], approve: (id: string) => Promise<boolean>) {
  const approved: string[] = [];
  let failed: string | null = null;
  for (const id of new Set(ids)) {
    try {
      if (!await approve(id)) { failed = id; break; }
      approved.push(id);
    } catch { failed = id; break; }
  }
  return { approved, failed };
}
