import {createSession,processEngineMessage} from './session';
import type {EngineMessage} from './session';
const run=createSession();
let queue=Promise.resolve();
self.onmessage=(ev:MessageEvent<EngineMessage>)=>{
 const m=ev.data;queue=queue.then(async()=>{self.postMessage(await processEngineMessage(run,m))});
};
