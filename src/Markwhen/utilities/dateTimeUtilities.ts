import { DateTime, type DurationUnits } from "luxon";
import {
  DateRangePart,
  Event,
  toDateRange,
  type DateRange,
} from "@markwhen/parser";
import type { Eventy } from "@markwhen/parser";
import { isEvent } from "@markwhen/parser";
import {
  ceilDateTime,
  dateRangeToString,
  dateTimeToString,
  floorDateTime,
  type DisplayScale,
} from "@markwhen/editor";

export { ceilDateTime, dateRangeToString, dateTimeToString, floorDateTime };
export type { DisplayScale };

export enum Weight {
  SECOND = 0,
  QUARTER_MINUTE = 1,
  MINUTE = 2,
  QUARTER_HOUR = 3,
  HOUR = 4,
  DAY = 5,
  MONTH = 6,
  YEAR = 7,
  DECADE = 8,
  CENT = 9,
}

export const scales: DisplayScale[] = [
  "second",
  "quarterminute",
  "minute",
  "quarterhour",
  "hour",
  "day",
  "month",
  "year",
  "decade",
  "cent",
];

export function dateScale(dateTime: DateTime) {
  if (dateTime.second === 0) {
    if (dateTime.minute === 0) {
      if (dateTime.hour === 0) {
        if (dateTime.day === 1) {
          if (dateTime.month === 1) {
            if (dateTime.year % 100 === 0) {
              return Weight.CENT;
            }
            if (dateTime.year % 10 === 0) {
              return Weight.DECADE;
            }
            return Weight.YEAR;
          }
          return Weight.MONTH;
        }
        return Weight.DAY;
      }
      return Weight.HOUR;
    } else if (dateTime.minute % 15 == 0) {
      return Weight.QUARTER_HOUR;
    }
    return Weight.MINUTE;
  } else if (dateTime.second % 15 === 0) {
    return Weight.QUARTER_MINUTE;
  }
  return Weight.SECOND;
}

export const viewportLeftMarginPixels = 64;
export const diffScale = "hours";

export interface DateInterval {
  from: DateTime;
  to: DateTime;
}

export function roundDateTime(dateTime: DateTime, toScale: DisplayScale) {
  const up = ceilDateTime(dateTime, toScale);
  const down = floorDateTime(dateTime, toScale);
  const upDiff = dateTime.diff(up);
  const downDiff = dateTime.diff(down);
  return Math.abs(+upDiff) < Math.abs(+downDiff) ? up : down;
}

export interface DateTimeAndOffset {
  dateTime: DateTime;
  left: number;
}

export type OffsetRange = [DateTimeAndOffset, DateTimeAndOffset];

export const humanDuration = (range: DateRange): string => {
  const units: DurationUnits = [
    "years",
    "months",
    "days",
    "hours",
    "minutes",
    "seconds",
  ];
  const diff = range.toDateTime.diff(range.fromDateTime, units);
  let adjustedUnits = units.filter((u) => diff.get(u) > 0);
  return adjustedUnits.length
    ? range.toDateTime.diff(range.fromDateTime, adjustedUnits).toHuman()
    : "instant";
};

export const eventHumanDuration = (e: Event): string =>
  humanDuration(toDateRange(e.dateRangeIso));

export const scaleForDuration = (dateRange: DateRangePart): DisplayScale => {
  const diff = dateRange.toDateTime.diff(dateRange.fromDateTime).as("seconds");
  if (diff < 60) {
    return "second";
  }
  if (diff < 60 * 60) {
    return "minute";
  }
  if (diff < 60 * 60 * 24) {
    return "hour";
  }
  if (diff < 60 * 60 * 24 * 30) {
    return "day";
  }
  if (diff < 60 * 60 * 24 * 30 * 12) {
    return "month";
  }
  return "year";
};

export const eventMidpoint = (node: Eventy): DateTime | undefined => {
  if (isEvent(node)) {
    return dateMidpoint(toDateRange(node.dateRangeIso));
  } else {
    if (!node.range || !node.range.fromDateTime || !node.range.toDateTime)
      return undefined;
  }
  return dateMidpoint(node.range);
};

export const dateMidpoint = (range: DateRange): DateTime => {
  return range.fromDateTime.plus({
    seconds: range.toDateTime.diff(range.fromDateTime).as("seconds") / 2,
  });
};

function asIso(dateTime: DateTime): string {
  return dateTime.toUTC().toISO({ includeOffset: false }) + "Z";
}
