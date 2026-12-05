import { describe, expect, it, vi } from "vitest";
import type {
  ApplyEditsResult,
  DocumentApi,
  DocumentOrigin,
  DocumentRef,
  TextEdit,
} from "./documentApi";

type ContractDocument = DocumentApi & { ref: DocumentRef };

export type DocumentApiContractHarness = {
  document: ContractDocument;
  apply(request: {
    baseRevision: string;
    edits: readonly TextEdit[];
    origin: DocumentOrigin;
  }): Promise<ApplyEditsResult>;
  cleanup(): void;
};

const extensionOrigin = {
  kind: "extension",
  extensionId: "document-api-contract",
} as const;

/**
 * The core guarantees every document provider must preserve. Provider-specific
 * tests remain free to cover OT, filesystem, or transport details separately.
 */
export const runDocumentApiContract = (
  name: string,
  create: () =>
    Promise<DocumentApiContractHarness> | DocumentApiContractHarness,
) => {
  describe(`${name} document API contract`, () => {
    it("reads a versioned snapshot with its own document reference", async () => {
      const harness = await create();
      try {
        await expect(
          harness.document.read(harness.document.ref),
        ).resolves.toMatchObject({
          ref: harness.document.ref,
          revision: expect.any(String),
          text: expect.any(String),
          type: expect.any(String),
        });
      } finally {
        harness.cleanup();
      }
    });

    it("applies revision-checked edits and publishes one post-commit change", async () => {
      const harness = await create();
      try {
        const initial = await harness.document.read(harness.document.ref);
        const received = vi.fn();
        harness.document.subscribe(harness.document.ref, received);

        const result = await harness.apply({
          baseRevision: initial.revision,
          edits: [{ from: 5, to: 10, insert: "tomorrow" }],
          origin: extensionOrigin,
        });

        expect(result).toMatchObject({
          status: "applied",
          revision: expect.any(String),
          transactionId: expect.any(String),
        });
        await expect(
          harness.document.read(harness.document.ref),
        ).resolves.toMatchObject({
          text: "Plan tomorrow",
        });
        expect(received).toHaveBeenCalledTimes(1);
        expect(received).toHaveBeenCalledWith(
          expect.objectContaining({
            previousRevision: initial.revision,
            origin: extensionOrigin,
            transactionId: expect.any(String),
          }),
        );
      } finally {
        harness.cleanup();
      }
    });

    it("returns a typed conflict without attempting stale edits", async () => {
      const harness = await create();
      try {
        const initial = await harness.document.read(harness.document.ref);
        const applied = await harness.apply({
          baseRevision: initial.revision,
          edits: [{ from: 5, to: 10, insert: "tomorrow" }],
          origin: extensionOrigin,
        });
        expect(applied.status).toBe("applied");

        await expect(
          harness.document.applyEdits({
            ref: harness.document.ref,
            baseRevision: initial.revision,
            edits: [{ from: 0, to: 4, insert: "Ship" }],
            origin: extensionOrigin,
          }),
        ).resolves.toEqual({
          status: "conflict",
          current: expect.objectContaining({ text: "Plan tomorrow" }),
        });
      } finally {
        harness.cleanup();
      }
    });
  });
};
