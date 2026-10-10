export interface FieldError { field: string; message: string }

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details: FieldError[] = []) { super(message); }
  static from(status: number, body: unknown): ApiError {
    const e = (body as { error?: { code?: string; message?: string; details?: unknown } } | null)?.error;
    const details = Array.isArray(e?.details) ? (e!.details as FieldError[]) : [];
    return new ApiError(status, e?.code ?? "error", e?.message ?? "Something went wrong. Please try again.", details);
  }
  /** Message for a specific form field, if the server reported one. */
  field(name: string) { return this.details.find((d) => d.field === name)?.message; }
}
