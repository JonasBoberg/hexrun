// ================= TURN FLOW =================
function beginPlayerTurn(firstLevel){
  if(!firstLevel) game.turnNumber++;
  game.turn='player'; game.turnActionsUsed=0;
  for(const u of game.units){ u.usedActions=new Set(); } // firstMoveUsed resets only at level start (Juggernaut = once per level)
  // start-of-turn regen
  if(run.global.regenPerTurn>0){ for(const u of alivePlayers()) healUnit(u, run.global.regenPerTurn); }
  clearPreview(); selectedUnit=null; busy=false;
  renderHud(); renderUnitCards();
}

function actionsRemaining(){ return game.levelCleared ? 99 : Math.max(0, 2 - game.turnActionsUsed); }

function afterPlayerAction(){
  // carry hp to run state
  for(const u of game.units){ if(u.runRef){u.runRef.hp=u.hp; u.runRef.wasDead=u.dead;} }
  renderUnitCards(); renderHud();
  if(game.levelCleared){
    busy=false;
    game.turn='player';
    selectedUnit=null;
    for(const unit of alivePlayers()) unit.usedActions=new Set();
    for(const unit of alivePlayers()){
      const door=game.doors.find(d=>d.hex.q===unit.hex.q&&d.hex.r===unit.hex.r);
      if(door){ enterDoor(door); return; }
    }
    renderUnitCards(); renderHud();
    return;
  }
  if(game.doorsUnlocked||game.doors?.some(d=>d.kind==='back')){
    for(const unit of alivePlayers()){
      const door=game.doors.find(d=>d.hex.q===unit.hex.q&&d.hex.r===unit.hex.r);
      if(door){ enterDoor(door); return; }
    }
  }
  if(checkLevelEnd()) return;             // win/lose -> busy stays true
  if(actionsRemaining()===0){ busy=false; endPlayerTurn(); return; }
  busy=false;                             // turn continues -> re-enable input
  renderUnitCards(); renderHud();
}

function consumeAction(unit, type){
  unit.usedActions.add(type);
  if(!game.levelCleared) game.turnActionsUsed = Math.min(2, game.turnActionsUsed+1);
}
async function performMove(unit, hex){
  busy=true;
  const from={...unit.hex};
  unit.hex={...hex};
  collectCoinDropsAt(unit.hex);
  triggerFireDamage(unit);
  if(unit.firstMoveBonus && !unit.firstMoveUsed) unit.firstMoveUsed=true;
  consumeAction(unit,'walk');
  if(unit.type==='Riftling') startTeleportAnim(unit,from,hex);
  else startMoveAnim(unit, from, hex);
  pushLog("p", unit.type+" moves.");
  renderHud(); renderUnitCards();
  await sleep(ANIM_MOVE+10);
  afterPlayerAction();
}
async function performAbility(unit, th){
  busy=true;
  consumeAction(unit,'ability');
  const ab=computeAbility(unit); ab.cast(th);
  renderHud(); renderUnitCards();
  await sleep(ABILITY_DUR);
  afterPlayerAction();
}
async function performWait(unit){
  busy=true;
  consumeAction(unit,'wait');
  pushLog("p", unit.type+" waits.");
  renderHud(); renderUnitCards();
  await sleep(140);
  afterPlayerAction();
}
async function performRetreat(unit){
  busy=true;
  let target={...unit.spawn};
  if(isOccupied(target.q,target.r) || isObstacle(target.q,target.r) || (isWater(target.q,target.r)&&!canStandOnWater(unit))){
    // nearest empty hex to spawn
    let best=null,bd=1e9;
    for(const h of MAP.values()){ if(isObstacle(h.q,h.r)||(isWater(h.q,h.r)&&!canStandOnWater(unit))||isOccupied(h.q,h.r)) continue;
      const dd=hexDistance(unit.spawn,h); if(dd<bd){bd=dd;best=h;} }
    if(best) target=best;
  }
  const from={...unit.hex};
  unit.hex=target;
  collectCoinDropsAt(unit.hex);
  consumeAction(unit,'retreat');
  startMoveAnim(unit, from, target);
  pushLog("p", unit.type+" retreats to spawn.");
  renderHud(); renderUnitCards();
  await sleep(ANIM_MOVE+10);
  afterPlayerAction();
}

function endPlayerTurn(){
  if(busy) return;
  if(game.over) return;
  if(game.levelCleared) return;
  if(actionsRemaining()>0){ /* allow early end */ }
  enemyTurn();
}

async function enemyTurn(){
  run.turns++;
  busy=true; game.turn='enemy'; selectedUnit=null; hoveredUnit=null; hoveredEnemy=null; clearPreview(); renderHud(); renderUnitCards();
  for(const e of aliveEnemies().slice()){
    await sleep(300);
    if(game.over) break;
    await enemyAct(e);
    renderUnitCards(); renderHud();
    if(checkLevelEnd()) { busy=false; return; }
  }
  await sleep(180);
  if(game.over) return;
  beginPlayerTurn(false);
}

async function enemyAct(e){
  const target=nearestPlayer(e.hex); if(!target) return;
  const dist=hexDistance(e.hex,target.hex);
  // in range: lunge + strike
  if(dist<=e.range&&canAttackHex(e.hex,target.hex,e.range)){
    startLungeAnim(e, target.hex, HEX_SIZE*0.5);
    await sleep(ANIM_LUNGE);
    dealDamage(e,target,e.attack);
    renderUnitCards(); renderHud();
    await sleep(ANIM_HIT);
    return;
  }
  // move toward target, one animated step at a time
  const path=bfsPath(e.hex,target.hex,e);
  const movePath=path.slice(0,effectiveSpeed(e));
  for(const step of movePath){
    if(isOccupied(step.q,step.r)||isObstacle(step.q,step.r)||isWater(step.q,step.r)) break;
    slideUnitTo(e, step, ANIM_ENEMY_STEP);
    triggerFireDamage(e);
    await sleep(ANIM_ENEMY_STEP+10);
    if(e.dead) break;
    const nd=hexDistance(e.hex,target.hex);
    if(nd<=e.range&&canAttackHex(e.hex,target.hex,e.range)){
      startLungeAnim(e, target.hex, HEX_SIZE*0.5);
      await sleep(ANIM_LUNGE);
      dealDamage(e,target,e.attack);
      renderUnitCards(); renderHud();
      await sleep(ANIM_HIT);
      break;
    }
  }
  pushLog("e", (ENEMY_DEFS[e.type]?.name||e.type)+" advances.");
}

function bfsPath(start, goal, unit){
  const sk=key(start);
  const prev=new Map(); const visited=new Set([sk]); const queue=[start];
  let bestHex=start, bestDistance=hexDistance(start,goal);
  for(let i=0;i<queue.length;i++){
    const cur=queue[i];
    const distance=hexDistance(cur,goal);
    if(distance<bestDistance){ bestHex=cur; bestDistance=distance; }
    for(let d=0;d<6;d++){
      const n=hexNeighbor(cur,d); const k=key(n);
      if(visited.has(k)||!inMap(n.q,n.r)||isObstacle(n.q,n.r)) continue;
      if(isWater(n.q,n.r)&&(unit.owner==='enemy'||!canCrossWater(unit))) continue;
      if(isOccupied(n.q,n.r)) continue;
      visited.add(k); prev.set(k,cur); queue.push(n);
    }
  }
  if(bestHex===start) return [];
  const path=[]; let cur=bestHex;
  while(key(cur)!==sk){ path.unshift(cur); cur=prev.get(key(cur)); }
  return path;
}

function checkLevelEnd(){
  if(game.over) return true;
  if(aliveEnemies().length===0){
    winLevel("All enemies defeated — the doors are unlocked."); return true;
  }
  // lose: no alive players
  if(alivePlayers().length===0){ loseRun(); return true; }
  return false;
}

function winLevel(message="All enemies defeated — level cleared!"){
  if(game.levelCleared) return;
  game.levelCleared=true;
  game.doorsUnlocked=true;
  busy=false;
  game.turn='player';
  game.turnActionsUsed=0;
  for(const unit of game.units) unit.usedActions=new Set();
  const current=getRouteNode(run.routeCurrent);
  if(current) current.status='completed';
  for(const node of (typeof availableRouteNodes==='function'?availableRouteNodes(current):[])) node.status='open';
  setupDoors();
  run.depth=Math.max(run.depth,game.level);
  pushLog("p",message);
  clearPreview();
  renderHud(); renderUnitCards();
  selectedUnit=null;
}

function enterDoor(door){
  if(!game||busy) return;
  if(door.kind==='back'){
    busy=true;
    chooseRouteNode(getRouteNode(door.nodeId));
    return;
  }
  if(!game.levelCleared||!game.doorsUnlocked) return;
  busy=true;
  if(!door.nodeId){
    setScreen('gameOverScreen');
    document.getElementById('goTitle').textContent='Run Complete';
    document.getElementById('goText').innerHTML='You reached the final exit with <b>'+run.coins+'</b> coins.'
      +' Squad: '+run.chosen.join(' + ')
      +' · Enemies defeated: '+run.kills;
    game.over=true;
    return;
  }
  chooseRouteNode(getRouteNode(door.nodeId));
}
function loseRun(){
  game.over=true; busy=true;
  const cp=run.checkpoint;
  pushLog("e","Squad defeated. Returning to checkpoint level "+cp.level+".");
  setTimeout(()=>{
    run.routeCurrent=cp.nodeId;
    for(const u of run.units){
      u.wasDead=false;
      u.hp=u.maxHp;
    }
    setScreen('gameScreen');
    startLevel(cp.level);
  },700);
}
