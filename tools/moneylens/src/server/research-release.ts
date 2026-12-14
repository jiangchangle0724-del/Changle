/** C59 disclosure control. Invented-data tests inject bits; production always uses WebCrypto. */
import { DIMENSIONS, MIN_PEOPLE, RELEASE_EPSILON, SPENDING, shiftMonth, type Dimension, type Figure, type ResearchRow } from "./research-schema";
export type RandomBits = (words: Uint32Array<ArrayBuffer>) => void;
const secureBits: RandomBits = words => { crypto.getRandomValues(words); };
/** 53 random bits, rejecting the endpoint: u is strictly between -1/2 and 1/2. */
export function laplace(scale: number, random: RandomBits = secureBits): number {
  const words = new Uint32Array(2);
  let bits: number;
  do { random(words); bits = (words[0]! & 0x1fffff) * 0x100000000 + words[1]!; } while (bits === 0);
  const u = bits / 0x20000000000000 - 0.5;
  return -scale * Math.sign(u) * Math.log1p(-2 * Math.abs(u));
}
export const GROUPINGS: Dimension[][] = [[], ...DIMENSIONS.map(d=>[d]), ...DIMENSIONS.flatMap((d,i)=>DIMENSIONS.slice(i+1).map(e=>[d,e].sort()))] as Dimension[][];
export type Release = {dimensions: Dimension[]; months: 3 | 12; figures: Figure[]}[];
type Person = Map<string, ResearchRow>;
const complete = (people: Map<string, Person>, window: string[]): Person[] => [...people.values()].filter(p=>window.every(m=>p.has(m)));

/** All tables are made together. No caps, ids, exact counts or person/month amounts enter the saved release. */
export function buildRelease(rows: (ResearchRow & {id:string})[], month: string, random?: RandomBits): Release {
  const currencies = new Map<string, Map<string,Person>>();
  for (const row of rows) {
    const people = currencies.get(row.currency) ?? new Map<string,Person>();
    const person = people.get(row.id) ?? new Map<string,ResearchRow>();
    person.set(row.month,row); people.set(row.id,person); currencies.set(row.currency,people);
  }
  const window12 = Array.from({length:12},(_,i)=>shiftMonth(month,i-12));
  const release: Release = [];
  for (const months of [3,12] as const) for (const dimensions of GROUPINGS) release.push({months,dimensions,figures:[]});
  for (const [currency,people] of currencies) {
    for (const months of [3,12] as const) {
      const window = window12.slice(-months), cohort = complete(people,window);
      // Each period's caps come from its own cohort's person-months (C59 review): a three-month cohort without twelve
      // complete months would otherwise be capped at the floor of 100 and give meaningless figures.
      const caps = Object.fromEntries(SPENDING.map(category=>{
        const values = cohort.flatMap(p=>window.map(m=>Math.max(0,p.get(m)!.totals[category]!))).sort((a,b)=>a-b);
        return [category,Math.max(100,values[Math.ceil(values.length*0.95)-1] ?? 100)];
      }));
      // Profile deliveries update all rows. If stored rows disagree, the latest month in this period wins.
      const persons = cohort.map(p=>({answers:p.get(window.at(-1)!)!.answers,values:Object.fromEntries(SPENDING.map(c=>[c,window.reduce((s,m)=>s+Math.min(caps[c]!,Math.max(0,p.get(m)!.totals[c]!)),0)/months]))}));
      for (const table of release.filter(t=>t.months===months)) {
        const groups = new Map<string,typeof persons>();
        for (const person of persons) {
          const key = JSON.stringify(table.dimensions.map(d=>person.answers[d] ?? null));
          const group = groups.get(key) ?? []; group.push(person); groups.set(key,group);
        }
        for (const [key,group] of groups) {
          if (group.length < MIN_PEOPLE) continue;
          const peopleRounded = Math.floor(group.length/5)*5;
          for (const category of SPENDING) {
            const scale = caps[category]!/(peopleRounded*RELEASE_EPSILON);
            const average = group.reduce((s,p)=>s+p.values[category]!,0)/group.length;
            table.figures.push({group:JSON.parse(key) as (string|null)[],currency,category,peopleRounded,average:Math.max(0,Math.round((average+laplace(scale,random))/100)*100),margin:Math.ceil(scale*Math.log(20)/100)*100});
          }
        }
      }
    }
  }
  return release;
}
