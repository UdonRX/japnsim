import {it,expect} from 'vitest';
import {createSession,applyDelta} from '../src/simulation/session';
import {worldHash} from '../src/simulation/engine';
it('worker-compatible session can recover from last confirmed snapshot without changing simulation',()=>{const a=createSession(),b=createSession();const first=a({type:'new',seed:22});expect(first.type).toBe('snapshot');const mid=a({type:'advance',minutes:720});if(mid.type!=='snapshot')throw Error('bad snapshot');const old=structuredClone(mid.world);b({type:'load',world:old});const x=a({type:'advance',minutes:720}),y=b({type:'advance',minutes:720});if(x.type!=='snapshot'||y.type!=='snapshot')throw Error('bad result');expect(worldHash(x.world)).toBe(worldHash(y.world))});

it('large view deltas reconstruct exactly and never expose full history of unselected residents',()=>{
 const run=createSession();const first=run({type:'new',population:500,seed:42,projection:true});
 if(first.type!=='view')throw Error('expected view');
 expect(first.world.residents.length).toBe(500);
 expect(first.world.relations).toEqual([]);
 expect(first.world.residents[0]).not.toHaveProperty('history');
 const id=first.world.residents[0].id;
 const result=run({type:'advance',minutes:15,selected:id,projection:true});
 if(result.type!=='delta')throw Error('expected delta');
 const patched=applyDelta(first.world,result.delta);
 const full=run({type:'snapshot',selected:id,projection:true,fullView:true});
 if(full.type!=='view')throw Error('expected full view');
 expect(patched).toEqual(full.world);expect(full.world.selectedResident?.id).toBe(id);expect(full.world.selectedResident).toHaveProperty('history');
});
