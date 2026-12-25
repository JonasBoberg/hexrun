// ----- ability casts -----
function rangerCast(unit, th){
  let dir=-1;
  for(let d=0;d<6;d++){ if(lineFrom(unit.hex,d,unit.range).some(h=>h.q===th.q&&h.r===th.r)){ dir=d; break; } }
  if(dir<0) return;
  startLungeAnim(unit, th, HEX_SIZE*0.45);
  pushLog("p", unit.type+" fires along an axis.");
  for(const dd of [dir,(dir+3)%6]){
    for(const h of lineFrom(unit.hex,dd,unit.range)){
      addFlash(h.q,h.r,"#ff8b3a",0.4);
      const e=enemyAt(h); if(e) dealDamage(unit,e,unit.attack);
    }
  }
}
function medicCast(unit){
  const ally=otherPlayer(unit);
  startPulseAnim(unit,0.3);
  healUnit(unit, unit.heal);
  if(ally){ startPulseAnim(ally,0.3); healUnit(ally, unit.heal); }
  pushLog("p", "Medic heals +"+unit.heal+" to self"+(ally?" and "+ally.type:"")+".");
}
function elephantCast(unit){
  const hits=elephantEnemiesInRange(unit).map(({hex,enemy:e})=>{
    let dir=0, closest=Infinity;
    for(let d=0;d<6;d++){
      const distance=hexDistance(hexNeighbor(unit.hex,d),hex);
      if(distance<closest){ closest=distance; dir=d; }
    }
    return {e,dir};
  });
  startPulseAnim(unit,0.32);
  addFlash(unit.hex.q,unit.hex.r,"#ffd166",0.4);
  pushLog("p", "Elephant slams "+hits.length+" enemy unit(s).");
  for(const {e,dir} of hits){
    addFlash(e.hex.q,e.hex.r,"#ff8b3a",0.4);
    dealDamage(unit,e,unit.attack);
    knockbackAnim(e, dir, unit.knockback);
  }
}
function runnerCast(unit){
  startPulseAnim(unit,0.3);
  const cells=hexesInRange(unit.hex,unit.aoeRange);
  const hits=[];
  for(const h of cells){
    if(!canAttackHex(unit.hex,h,unit.aoeRange)) continue;
    addFlash(h.q,h.r,"#ff8b3a",0.4);
    const e=enemyAt(h); if(e) hits.push(e);
  }
  pushLog("p", "Runner blasts "+hits.length+" enemy unit(s).");
  for(const e of hits) dealDamage(unit,e,unit.attack);
}
function mageCast(unit){
  const ally=otherPlayer(unit); if(!ally) return;
  const a={...unit.hex}, b={...ally.hex};
  if(isWater(b.q,b.r)&&!canStandOnWater(unit)) return;
  slideUnitTo(unit, b, ANIM_MOVE);
  slideUnitTo(ally, a, ANIM_MOVE);
  collectCoinDropsAt(unit.hex);
  collectCoinDropsAt(ally.hex);
  if(unit.swapHeal){ healUnit(unit,1); healUnit(ally,1); }
  pushLog("p", "Magician swaps with "+ally.type+".");
}

function assassinCast(unit, target){
  const strike=assassinStrikeOptions(unit).get(key(target));
  if(!strike) return;
  const from={...unit.hex};
  unit.hex={...strike.landing};
  startMoveAnim(unit,from,unit.hex,ANIM_MOVE);
  collectCoinDropsAt(unit.hex);
  triggerFireDamage(unit);
  addFlash(strike.enemy.hex.q,strike.enemy.hex.r,unit.color,0.4);
  pushLog("p","Assassin strikes through "+ENEMY_DEFS[strike.enemy.type].name+".");
  dealDamage(unit,strike.enemy,unit.attack);
}

function riftlingCast(unit, target){
  const ally=otherPlayer(unit);
  if(!ally||key(ally.hex)!==key(target)) return;
  const line=hexLineBetween(unit.hex,ally.hex);
  const hits=line.map(h=>enemyAt(h)).filter(Boolean);
  startPulseAnim(unit,0.35);
  startPulseAnim(ally,0.35);
  for(const h of line) addFlash(h.q,h.r,"#e4aaff",0.45);
  pushLog("p","Riftling opens a void-line, striking "+hits.length+" enemy unit(s).");
  for(const enemy of hits) dealDamage(unit,enemy,unit.attack);
}

function waterGuardianCast(unit, target){
  const validTarget=MAGICIAN_MOVE_DIRS.some(([dq,dr])=>unit.hex.q+dq===target.q&&unit.hex.r+dr===target.r);
  if(!validTarget||!inMap(target.q,target.r)||terrainAt(target.q,target.r)==='mountain'||!canAttackHex(unit.hex,target,unit.range)) return;
  const standingOnWater=isWater(unit.hex.q,unit.hex.r);
  const impact=standingOnWater?[target,...HEX_DIRS.map((_,d)=>hexNeighbor(target,d))]:[target];
  startLungeAnim(unit,target,HEX_SIZE*0.45);
  pushLog("p", unit.type+" strikes "+(standingOnWater?"with a water splash.":"for "+unit.attack+" damage."));
  for(const h of impact){
    if(!inMap(h.q,h.r)) continue;
    addFlash(h.q,h.r,"#55d8f2",0.4);
    const enemy=enemyAt(h);
    if(enemy) dealDamage(unit,enemy,unit.attack);
  }
}

function foxCast(unit, target){
  const range=3+(run.buffs.Fox.fireRange||0);
  const k=key(target);
  if(!inMap(target.q,target.r)||terrainAt(target.q,target.r)!=='land'||isOccupied(target.q,target.r)
    ||game.fireHexes.has(k)||!canAttackHex(unit.hex,target,range)) return;
  game.fireHexes.add(k);
  startPulseAnim(unit,0.3);
  addFlash(target.q,target.r,'#ff642e',0.55);
  pushLog('p','Fox ignites an empty hex.');
}

function knockbackAnim(enemy, dir, distance){
  let cur={...enemy.hex}, lastLand={...enemy.hex};
  for(let i=0;i<distance;i++){
    const next=hexNeighbor(cur,dir);
    if(!inMap(next.q,next.r)||isObstacle(next.q,next.r)||isOccupied(next.q,next.r)) break;
    if(isWater(next.q,next.r)){
      if(!canCrossWater(enemy)) break;
      cur=next;
      continue;
    }
    cur=next;
    lastLand={...next};
  }
  if(lastLand.q!==enemy.hex.q||lastLand.r!==enemy.hex.r){
    slideUnitTo(enemy, lastLand, ANIM_KB);
    triggerFireDamage(enemy);
  }
}

function healUnit(u, amt){
  if(u.dead||u.hp<=0) return;
  const before=u.hp; u.hp=Math.min(u.maxHp,u.hp+amt);
  const real=u.hp-before;
  if(real>0){ addFloater(u.hex.q,u.hex.r,"+"+real,"#7ee787"); addFlash(u.hex.q,u.hex.r,"#7ee787",0.4); }
  if(u.runRef){u.runRef.hp=u.hp;u.runRef.maxHp=u.maxHp;}
}
function dealDamage(attacker, target, amt){
  if(target.shield>0){ target.shield--; addFloater(target.hex.q,target.hex.r,"blocked","#9aa3ff"); addFlash(target.hex.q,target.hex.r,"#9aa3ff",0.4); pushLog(target.owner==='player'?'p':'e', target.type+" shield absorbs a hit."); return; }
  let defeated=false;
  target.hp-=amt;
  addFloater(target.hex.q,target.hex.r,"-"+amt,"#ff6b6b");
  addFlash(target.hex.q,target.hex.r,"#ff5050",0.45);
  pushLog(attacker.owner==='player'?'p':'e', attacker.type+" → "+target.type+" for "+amt+" dmg.");
  if(target.hp<=0){
    target.hp=0; target.dead=true;
    defeated=true;
    if(target.owner==='enemy' && attacker.owner==='player'){
      run.kills++;
      const bounty=5+(run.level>=5?3:run.level>=3?2:1);
      const coinKey=key(target.hex);
      game.coinDrops.set(coinKey,(game.coinDrops.get(coinKey)||0)+bounty);
      addFloater(target.hex.q,target.hex.r,"coin dropped","#ffd166");
      pushLog("p","Enemy defeated — "+bounty+" coin"+(bounty===1?'':'s')+" dropped.");
    }
    addFloater(target.hex.q,target.hex.r,"DOWN","#ff6b6b");
    pushLog("e", target.type+" is down.");
    if(target.runRef){ target.runRef.wasDead=true; }
  }
  if(attacker.owner==='player'&&target.owner==='enemy'){
    if(run.global.lifesteal) healUnit(attacker,1);
    if(attacker.type==='Water Guardian'&&isWater(attacker.hex.q,attacker.hex.r)) healUnit(attacker,1);
  }
  if(defeated&&attacker.owner==='player'&&target.owner==='enemy'&&aliveEnemies().length===0) checkLevelEnd();
}

function triggerFireDamage(unit){
  if(unit.dead||!game.fireHexes.has(key(unit.hex))) return;
  dealDamage({owner:'environment',type:'Fire'},unit,2+(run.buffs.Fox.fireDamage||0));
}
