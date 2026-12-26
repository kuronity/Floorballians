/* Weeks as used in Sweden (ISO 8601): they start on Monday, and week 1 is the one with the year's first Thursday.
   A week is named like 2026-W53. Dates are kept as midnight UTC so that clock changes can't shift them. */
{
const DAY=864e5,two=n=>String(n).padStart(2,'0');
const monday=t=>t-(new Date(t).getUTCDay()+6)%7*DAY;
const Week=window.Week={
  today(){const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())},
  of(t){const thu=monday(t)+3*DAY,y=new Date(thu).getUTCFullYear();return`${y}-W${two(1+Math.floor((thu-Date.UTC(y,0,1))/DAY/7))}`},
  /* Seven days from Monday, or null if there is no such week. */
  days(name){const m=/^(\d{4})-W(\d\d)$/.exec(name);if(!m)return null;const start=monday(Date.UTC(+m[1],0,4))+(m[2]-1)*7*DAY;return Week.of(start)===name?Array.from({length:7},(_,i)=>start+i*DAY):null},
  move:(name,by)=>Week.of(Week.days(name)[0]+by*7*DAY),
  number:name=>+name.slice(6),year:name=>name.slice(0,4),
  date(t){const d=new Date(t);return`${d.getUTCDate()}/${d.getUTCMonth()+1}`}};
}
