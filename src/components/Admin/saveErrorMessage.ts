/** Turns a failed admin `PUT` response into a short message for the save bar. */
export async function saveErrorMessage(
  res: Response,
  /** Single-document editors (Profile) leave out the "entry n" part. */
  { single = false }: { single?: boolean } = {},
): Promise<string> {
  if (res.status === 401)
    return "Session expired: log in again in a new tab (/admin/login), then click Save All - your edits stay here.";
  try {
    const body = (await res.json()) as {
      error?: string;
      fieldErrors?: { index: number; errors: Record<string, string> }[];
    };
    if (body.fieldErrors?.length) {
      const first = body.fieldErrors[0];
      const [field, text] = Object.entries(first.errors)[0];
      return single
        ? `Not saved: ${field}: ${text}`
        : `Not saved: entry ${first.index + 1}, ${field}: ${text}`;
    }
    if (body.error) return `Not saved (HTTP ${res.status}): ${body.error}.`;
  } catch {
    // Non-JSON error page (e.g. a proxy) - fall through.
  }
  return `Failed to save (HTTP ${res.status}).`;
}
