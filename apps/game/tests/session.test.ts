import {it,expect} from 'vitest';
import {createSession} from '../src/simulation/session';
import {worldHash} from '../src/simulation/engine';
it('worker-compatible session can recover from last confirmed snapshot without changing simulation',()=>{const a=createSession(),b=createSession();const first=a({type:'new',seed:22});expect(first.type).toBe('snapshot');const mid=a({type:'advance',minutes:720});if(mid.type!=='snapshot')throw Error('bad snapshot');const old=structuredClone(mid.world);b({type:'load',world:old});const x=a({type:'advance',minutes:720}),y=b({type:'advance',minutes:720});if(x.type!=='snapshot'||y.type!=='snapshot')throw Error('bad result');expect(worldHash(x.world)).toBe(worldHash(y.world))});
