import type {TerrainId} from './terrain';
export type BuildingKind='home'|'work'|'shop'|'park'|'civic';
export type Action='sleep'|'eat'|'work'|'shop'|'relax'|'social'|'hygiene'|'seek'|'home'|'wait';
export type Mode='idle'|'walking'|'acting';
export type Trait={social:number;diligence:number;curiosity:number;calm:number;frugal:number};
export type Needs={hunger:number;rest:number;social:number;fun:number;hygiene:number;money:number};
export type Point={x:number;y:number};
export type Building={id:number;kind:BuildingKind;name:string;x:number;y:number;node:number;capacity:number;occupants:number[];balance:number;sales:number;dailySales:number;dailyCost:number;stock:number;stockLimit?:number;price:number;lowDays:number;highDays:number;level:number;active:boolean};
export type Trace={tick:number;action:Action;target:number;reasons:string[];score:number;alternatives:{action:Action;target:number;score:number;reason:string}[];result?:string};
export type Resident={id:number;name:string;age:number;home:number;work:number|null;household:number;money:number;node:number;traits:Trait;needs:Needs;wake:number;sleepAt:number;hobby:string;value:string;goal:string;relationshipGoal?:'家族を持ちたい'|'良い相手がいれば'|'一人の暮らしを大切にしたい';goalTarget:number;favorite:number;dislike:number;affinity:Record<number,number>;adaptation:number;happy:number;cityRating:number;action:Action;mode:Mode;target:number;remaining:number;path:number[];pathIndex:number;moveWait:number;lastProgress:number;trace:Trace;history:Trace[];memories:{tick:number;text:string}[];worked:number;returned:number;lastWorkedDay?:number;lastReturnedDay?:number;workDays?:number;returnDays?:number;unhappyDays:number;active:boolean};
export type Relation={a:number;b:number;family:boolean;friend:boolean;friendSince?:number;romanceSince?:number;marriedSince?:number;endedTick?:number;coworker:boolean;neighbor:boolean;closeness:number;trust:number;compat:number;closenessA?:number;closenessB?:number;trustA?:number;trustB?:number;last:number;count:number;history:{tick:number;text:string}[]};
export type Household={id:number;home:number;members:number[]};
export type Event={tick:number;type:'life'|'growth'|'economy'|'warning';text:string};
export type Economy={city:number;external:number;initial:number;income:number;expense:number;land:number;housing:number;commerce:number;jobs:number;public:number;unsatisfied:number;housingWait:number;commerceWait:number;housingDays:number;commerceDays:number;publicDays:number;lastDelta:number;growth:boolean;lastHousingReason?:string;lastCommerceReason?:string;lastPublicReason?:string;lastJobReason?:string;}
export type Construction={id:number;kind:BuildingKind;x:number;y:number;node:number;startedTick:number;completeTick:number;cost:number;automatic:boolean};
export type World={version:1;seed:number;tick:number;size:number;terrainId?:TerrainId;residents:Resident[];buildings:Building[];households:Household[];relations:Relation[];economy:Economy;events:Event[];nextId:number;warnings:number;roadVersion:number;roadEdits?:Record<number,boolean>;projects?:Construction[];commands:{tick:number;type:string;kind?:BuildingKind;x?:number;y?:number;id?:number}[]};
