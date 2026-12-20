import { afterEach, describe, expect, it } from "vitest";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { generateId, mutateStore, readStore } from "@/lib/store/serverStore";

const tempStorePath = path.join(os.tmpdir(), `qubitforge-test-${process.pid}.json`);

afterEach(async () => {
  delete process.env.QUBITFORGE_STORE_PATH;
  await fs.rm(tempStorePath, { force: true });
});

describe("Persistent serverStore", () => {
  it("persists mutations atomically and logs activities", async () => {
    process.env.QUBITFORGE_STORE_PATH = tempStorePath;

    const empty = await readStore();
    expect(empty.notes).toHaveLength(0);

    await mutateStore((store) => {
      store.notes.unshift({
        id: generateId(),
        title: "Test Note",
        content: "Verified QMS block 167030",
        tags: ["test"],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      return {
        result: true,
        activity: { action: "note_created", label: "Created Test Note" },
      };
    });

    const loaded = await readStore();
    expect(loaded.notes).toHaveLength(1);
    expect(loaded.notes[0].title).toBe("Test Note");
    expect(loaded.activities).toHaveLength(1);
    expect(loaded.activities[0].action).toBe("note_created");
  });
});
