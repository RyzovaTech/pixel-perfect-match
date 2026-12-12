import {describe,it,expect} from "vitest";
import {ACADEMY} from "./academy";
import {SALES_RESOURCES} from "./sales-resources";
describe("ST2.6 academy coverage",()=>{
 it("contains at least 100 unique actionable questions",()=>{
  const entries=ACADEMY.flatMap<{q:string;a:string}>(topic=>[...topic.entries]);
  expect(entries.length).toBeGreaterThanOrEqual(100);
  expect(new Set(entries.map(v=>v.q)).size).toBe(entries.length);
  expect(entries.every(v=>v.a.length>20)).toBe(true);
 });
 it("provides eight unique practical sales templates",()=>{
  expect(SALES_RESOURCES).toHaveLength(8);
  expect(new Set(SALES_RESOURCES.map(v=>v.title)).size).toBe(8);
 });
});
