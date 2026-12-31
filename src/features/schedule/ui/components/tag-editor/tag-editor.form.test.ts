import { describe, expect, it } from "vitest";
import { tagCommand, tagFormSchema, tagFormValues } from "./tag-editor.form";

const schema = tagFormSchema({ required: "required", tooLong: "too long" });
const problems = (values: object) =>
  schema.safeParse({ ...tagFormValues(), ...values }).error?.issues.map((issue) => issue.message);

describe("tag form", () => {
  it("has a default value for every field of the schema", () => {
    expect(Object.keys(tagFormValues())).toEqual(Object.keys(schema.shape));
  });

  it("refuses an empty name and one longer than the server accepts", () => {
    expect(problems({ name: "  " })).toEqual(["required"]);
    expect(problems({ name: "a".repeat(201) })).toEqual(["too long"]);
    expect(problems({ name: "a".repeat(200) })).toBeUndefined();
  });

  it("sends the trimmed name, with the revision when the tag exists", () => {
    const values = schema.parse({ name: " Hobby ", colorKey: "green" });
    expect(tagCommand(values)).toEqual({ kind: "create_tag", name: "Hobby", colorKey: "green" });
    const tag = { id: "study", name: "Study", colorKey: "blue", revision: 2, systemKey: null };
    expect(tagCommand(values, tag)).toEqual({
      kind: "update_tag",
      tagId: "study",
      expectedRevision: 2,
      name: "Hobby",
      colorKey: "green",
    });
  });
});
