import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/balance.ts',import.meta.url),'utf8')
.replaceAll(/export type[^;]+;/g,'').replaceAll(/:\s*(?:number|boolean|EnemyKind|readonly number\[\])/g,'')
.replaceAll(/export /g,'').replaceAll(/\s+as\s+\w+/g,'');
const {waveSize,spawnInterval,movementSpeed,hitPoints,pickEnemy,afterDamage,rageGain,isPassable} =
 new Function(source+';return {waveSize,spawnInterval,movementSpeed,hitPoints,pickEnemy,afterDamage,rageGain,isPassable}')();
assert.equal(waveSize(0),3); assert.equal(waveSize(600),18);
assert(spawnInterval(100)<spawnInterval(0));
assert(movementSpeed(150)>movementSpeed(0));
assert.equal(hitPoints('brute'),4);
assert.equal(pickEnemy(0,.01),'walker');
assert.equal(afterDamage(20),0); assert.equal(afterDamage(70),28);
assert(rageGain('walker',5)>rageGain('walker',4));
assert(isPassable([-.8,-.4,0,.4])===true);
assert(isPassable([-.8,-.4,0,.4,.8])===false);
console.log('balance: 10 checks passed');
