import {it,expect} from 'vitest';
import {createWorld} from '../src/simulation/world';
import {advance,audit,worldHash} from '../src/simulation/engine';
import {writeFileSync} from 'node:fs';
const stats:unknown[]=[];
for(const count of [50,500,2000,10000])it('population '+count+' over seven days',()=>{const t=performance.now(),w=createWorld(42,count);w.economy.growth=false;const init=performance.now();advance(w,10080);const end=performance.now();const errors=audit(w);const hash=worldHash(w);const detail={count,map:w.size,initMs:Math.round(init-t),elapsedMs:Math.round(end-init),relations:w.relations.length,errors,hash};stats.push(detail);if(process.env.KURASHI_BENCH_OUTPUT)writeFileSync(process.env.KURASHI_BENCH_OUTPUT,JSON.stringify(stats));console.log(detail);expect(w.residents.length).toBe(count);expect(errors).toEqual([])},240000);
