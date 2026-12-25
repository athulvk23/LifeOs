import { describe, expect, it } from "vitest";
import { mergeSnapshot } from "../src/auth/mergeSnapshot";

const base = { tasks: [{ id: "a", text: "A" }, { id: "b", text: "B" }], vitals: { steps: 1 } };

describe("mergeSnapshot", () => {
  it("keeps additions, edits and deletions from both devices", () => {
    const local = { ...base, tasks: [{ id: "a", text: "A2" }, { id: "mine", text: "M" }] };
    const remote = { ...base, tasks: [...base.tasks, { id: "theirs", text: "T" }], vitals: { steps: 9 } };
    expect(mergeSnapshot(base, local, remote)).toEqual({
      tasks: [{ id: "a", text: "A2" }, { id: "theirs", text: "T" }, { id: "mine", text: "M" }], vitals: { steps: 9 },
    });
  });

  it("takes the other device's data when nothing changed here", () => {
    expect(mergeSnapshot(base, base, { tasks: [], vitals: { steps: 2 } })).toEqual({ tasks: [], vitals: { steps: 2 } });
  });

  it("keeps this device's value for changed settings", () => {
    expect(mergeSnapshot(base, { ...base, vitals: { steps: 5 } }, { ...base, vitals: { steps: 2 } }).vitals).toEqual({ steps: 5 });
  });
});
