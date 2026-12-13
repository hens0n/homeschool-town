import { describe, expect, it } from "vitest";
import {
  appendStudentParam,
  parseStudentFilter,
} from "@/domain/student-filter";

describe("parseStudentFilter", () => {
  it("treats missing and all as null", () => {
    expect(parseStudentFilter(undefined)).toBeNull();
    expect(parseStudentFilter("all")).toBeNull();
  });

  it("returns student id", () => {
    expect(parseStudentFilter("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")).toBe(
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    );
  });
});

describe("appendStudentParam", () => {
  it("leaves path alone when no student", () => {
    expect(appendStudentParam("/courses", null)).toBe("/courses");
  });

  it("appends student query", () => {
    expect(appendStudentParam("/courses", "abc")).toBe("/courses?student=abc");
    expect(appendStudentParam("/assignments?tab=skipped", "abc")).toBe(
      "/assignments?tab=skipped&student=abc",
    );
  });
});
