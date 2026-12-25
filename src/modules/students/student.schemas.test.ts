import { describe, expect, it } from "vitest";
import { mobileSchema } from "./student.schemas.js";
describe("mobile validation", () => { it("accepts Indian mobile numbers and rejects invalid values", () => { expect(mobileSchema.safeParse({ mobile: "9876543210" }).success).toBe(true); expect(mobileSchema.safeParse({ mobile: "1234567890" }).success).toBe(false); }); });
