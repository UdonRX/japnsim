import {createSession} from './session';
import type {EngineMessage} from './session';
const run=createSession();
self.onmessage=(ev:MessageEvent<EngineMessage>)=>self.postMessage(run(ev.data));
