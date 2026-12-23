import type { ComplexAttributeConverter } from "lit";

/** 값이 하나이거나 여럿인 속성의 변환기 — 속성으로는 문자열 하나 또는 JSON 배열(`value='["a","b"]'`)을 받는다. */
export const stringOrListConverter: ComplexAttributeConverter<string | string[] | undefined> = {
  fromAttribute: (value: string | null): string | string[] | undefined => {
    if (value == null) return undefined;
    if (value.trim().startsWith('[')) {
      try { return JSON.parse(value); } catch { return value; }
    }
    return value;
  },
};
