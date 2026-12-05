import type { ParseResult } from "@markwhen/parser";

/** Parsed hosted imports, independent of HTTP and the renderer framework. */
export interface DocumentImportApi {
  load(input: {
    path: string;
    exclude?: string;
    signal: AbortSignal;
  }): Promise<{
    data: ParseResult;
    statusCode: number;
    redirected: boolean;
  }>;
}

export class DocumentImportError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly redirected = false,
  ) {
    super(message);
    this.name = "DocumentImportError";
  }
}
