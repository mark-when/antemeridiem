import { DateTime } from "luxon";

export const draftKey = "__draft";
export interface Draft {
  key: string;
  dateTime?: DateTime;
  rawString: string;
  name?: string;
}

export const getNamedDrafts = () => {
  const map: { [name: string]: Draft[] } = {};

  const draftKeys = Object.keys(localStorage);
  for (const d of draftKeys) {
    let date: DateTime, name: string;
    if (d.startsWith("__draft_")) {
      const timestampSecondsString = d.substring("__draft_".length);
      date = DateTime.fromSeconds(parseInt(timestampSecondsString));
      name = draftKey;
    } else if (d.startsWith("__nmw__")) {
      // __nmw__1666351338__timeline name of arbitrary characters
      const timestampSecondsString = d.substring(
        "__nmw__".length,
        d.indexOf("__", "__nmw__".length)
      );
      date = DateTime.fromSeconds(parseInt(timestampSecondsString));
      name = d.substring(`__nwm__${timestampSecondsString}__`.length);
    } else {
      continue;
    }

    const item = localStorage.getItem(d)!;
    let destructured: any, rawString: string;
    try {
      destructured = JSON.parse(item);
      rawString = destructured.rawString;
    } catch {
      rawString = item;
    }
    const draftObj = {
      key: d,
      rawString,
      ...(destructured ? destructured : {}),
      name,
    };
    if (date.isValid) {
      draftObj.dateTime = date;
    }
    if (map[name]) {
      map[name].push(draftObj);
    } else {
      map[name] = [draftObj];
    }
  }

  let all = [];
  for (const draftName of Object.keys(map)) {
    const sorted = map[draftName].sort(
      (a, b) => +(b.dateTime || 0) - +(a.dateTime || 0)
    );
    const grouped = [];
    let group: Draft[] = [];
    for (const draft of sorted) {
      if (group.length === 0) {
        group.push(draft);
      } else if (!draft.dateTime) {
        grouped.push(group);
        group = [draft];
      } else if (
        group[0].dateTime &&
        group[0].dateTime.hasSame(draft.dateTime, "day")
      ) {
        group.push(draft);
      } else {
        grouped.push(group);
        group = [draft];
      }
    }
    if (group.length) {
      grouped.push(group);
    }
    all.push(grouped);
  }

  all = all.sort((a, b) => +(b[0][0].dateTime || 0) - +(a[0][0].dateTime || 0));
  return all;
};

export const clearOldLocalStorage = (hard: boolean = false): boolean => {
  const d = getNamedDrafts();
  if (d && d.length) {
    for (let i = d.length - 1; i >= 0; i--) {
      for (let j = d[i].length - 1; j >= 0; j--) {
        const dday = d[i][j];
        if (dday.length > 1) {
          dday.forEach((day) => {
            localStorage.removeItem(day.key);
          });
          return true;
        } else if (hard && dday.length !== 0) {
          dday.forEach((day) => {
            localStorage.removeItem(day.key);
          });
          return true;
        }
      }
    }
  }
  if (!hard) {
    return clearOldLocalStorage(true);
  }
  return false;
};
