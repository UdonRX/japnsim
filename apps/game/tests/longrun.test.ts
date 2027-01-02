import {expect,it} from 'vitest';
import {createWorld} from '../src/simulation/world';
import {advance,audit} from '../src/simulation/engine';
it('365-day fixed-population run keeps accounting and needs valid',()=>{const w=createWorld(314159);w.economy.growth=false;for(let i=0;i<365;i++){advance(w,1440);if(i%30===0)expect(audit(w)).toEqual([])}expect(audit(w)).toEqual([]);expect(w.relations.some(q=>q.marriedSince!==undefined)).toBe(true);console.log('365-day balanced',w.tick,w.residents.length,w.economy.city,'marriages',w.relations.filter(q=>q.marriedSince!==undefined).length)},180000);
