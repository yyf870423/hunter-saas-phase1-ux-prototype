import { workPeople } from "./publication-scope.js";

export const signedUnits = (work, person) =>
  work.kind === "patents" ? [work.applicant].filter(Boolean) : work.authorships.find(([name]) => name === person)?.[1] || [];

const count = (values) => {
  const seen = new Map();
  for (const value of values) seen.set(value, (seen.get(value) || 0) + 1);
  return [...seen].sort((a, b) => b[1] - a[1]).map(([value]) => value);
};
const coSigners = ({ work, person }) => workPeople(work).filter((name) => name !== person);

/**
 * “可能是本人”很多时，一次判断一组：同一单位、有共同署名人的归成一组，隔一个人也能连起来。
 * 正式产品里，本身就是常见姓名的共同署名人不用来归组。
 */
export function groupPossible(links) {
  const parent = links.map((_, index) => index);
  const root = (index) => {
    while (parent[index] !== index) index = parent[index] = parent[parent[index]];
    return index;
  };
  const first = new Map();
  links.forEach((item, index) => {
    const units = signedUnits(item.work, item.person);
    for (const unit of units.length ? units : [""])
      for (const name of coSigners(item)) {
        const key = `${item.work.kind}|${unit}|${name}`;
        if (first.has(key)) parent[root(index)] = root(first.get(key));
        else first.set(key, index);
      }
  });
  const buckets = new Map();
  links.forEach((item, index) => buckets.set(root(index), [...(buckets.get(root(index)) || []), item]));
  const all = [...buckets.values()];
  const groups = all.filter((items) => items.length > 1).map((items) => {
    const years = items.map(({ work }) => work.year).filter(Boolean);
    return {
      id: items[0].workId, items,
      people: count(items.flatMap(coSigners)),
      unit: count(items.flatMap(({ work, person }) => signedUnits(work, person)))[0] || "",
      from: years.length ? Math.min(...years) : null, to: years.length ? Math.max(...years) : null,
      directions: count(items.flatMap(({ work }) => work.directions)),
    };
  }).sort((a, b) => b.items.length - a.items.length);
  return { groups, rest: all.filter((items) => items.length === 1).flat() };
}
