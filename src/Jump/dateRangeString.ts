import { dateRangeToString } from "@markwhen/editor";
import type { ParseResult } from "./jump";

export const useDateRangeString = () => {
  return (parseResult: ParseResult) =>
    dateRangeToString(parseResult.dateRange, parseResult.scale || "day");
};
