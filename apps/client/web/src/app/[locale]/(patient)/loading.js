// Shown at once while the patient area checks the session with the API, instead of a blank page.
export default function PatientLoading() {
  return (
    <div role="status" aria-busy="true" className="flex min-h-dvh items-center justify-center">
      <span className="sr-only">Loading</span>
      <span aria-hidden="true" className="size-8 animate-spin rounded-full border-2 border-current border-t-transparent opacity-40" />
    </div>
  );
}
