// ================= UPGRADES =================
const UPGRADES = [
  { id:'hp_all', icon:'❤️', name:'Hardened', desc:'All your units +1 max HP (and heal that 1).', apply:r=>{ r.global.hpAllBonus+=1; for(const u of r.units){ u.maxHp+=1; u.hp+=1; } } },
  { id:'shield', icon:'🛡️', name:'Preparation', desc:'Each unit starts every level with a shield that absorbs one hit.', once:true, apply:r=>{ r.global.shieldStart=true; } },
  { id:'regen', tier:'silver', icon:'✨', name:'Regeneration', desc:'Your units heal 1 HP at the start of each of your turns.', apply:r=>{ r.global.regenPerTurn+=1; } },
  { id:'lifesteal', icon:'🩸', name:'Lifesteal', desc:'Whenever one of your units deals damage, it heals 1 HP.', once:true, apply:r=>{ r.global.lifesteal=true; } },
  { id:'chill', tier:'silver', icon:'❄️', name:'Chill Aura', desc:'Enemies have -1 speed (minimum 1).', apply:r=>{ r.global.enemySpeedMalus+=1; } },
  { id:'rations', icon:'🥖', name:'Trail Rations', desc:'Restore 2 HP to each unit now.', once:true, apply:r=>{ for(const u of r.units) u.hp=Math.min(u.maxHp,u.hp+2); } },
  { id:'smoke', tier:'silver', icon:'🌫️', name:'Smoke Bombs', desc:'Enemies deal 1 less damage (minimum 1).', once:true, apply:r=>{ r.global.enemyAttackMalus+=1; } },
  { id:'fullheal', icon:'🌟', name:'Field Clinic', desc:'All your units start every level at full HP.', once:true, apply:r=>{ r.global.fullHealStart=true; } },
  { type:'Ranger', id:'rng_range', icon:'🎯', name:'Eagle Eye', desc:'Ranger +1 attack range.', apply:r=>{ r.buffs.Ranger.range+=1; } },
  { type:'Ranger', id:'rng_dmg', icon:'⚔️', name:'Sharpshooter', desc:'Ranger +1 attack damage.', apply:r=>{ r.buffs.Ranger.attack+=1; } },
  { type:'Ranger', id:'rng_speed', tier:'silver', icon:'🏃', name:'Swift Quiver', desc:'Ranger +1 movement speed.', apply:r=>{ r.buffs.Ranger.speedBonus+=1; } },
  { type:'Ranger', id:'rng_hp', icon:'❤️', name:'Survivor (Ranger)', desc:'Ranger +2 max HP.', apply:r=>{ r.buffs.Ranger.hpBonus+=2; } },
  { type:'Medic', id:'med_heal', icon:'➕', name:'Surgeon', desc:'Medic heals +1 HP.', apply:r=>{ r.buffs.Medic.healBonus+=1; } },
  { type:'Medic', id:'med_speed', tier:'silver', icon:'🏃', name:'Quickstep', desc:'Medic +1 movement speed.', apply:r=>{ r.buffs.Medic.speedBonus+=1; } },
  { type:'Medic', id:'med_hp', icon:'❤️', name:'Field Bandages', desc:'Medic +2 max HP.', apply:r=>{ r.buffs.Medic.hpBonus+=2; } },
  { type:'Elephant', id:'tk_kb', icon:'💥', name:'Earthshaker', desc:'Elephant knockback +1 hex and +1 damage.', apply:r=>{ r.buffs.Elephant.knockback+=1; r.buffs.Elephant.attack+=1; } },
  { type:'Elephant', id:'tk_jug', icon:'🏃', name:'Juggernaut', desc:"Elephant gets +1 movement speed on its first move each level.", once:true, apply:r=>{ r.buffs.Elephant.firstMoveBonus=true; } },
  { type:'Elephant', id:'tk_range', tier:'silver', icon:'💥', name:'Seismic Slam', desc:'Elephant attacks all enemies within 2 hexes with its ability.', once:true, apply:r=>{ r.buffs.Elephant.range+=1; } },
  { type:'Elephant', id:'tk_speed', tier:'silver', icon:'🏃', name:'Iron Stride', desc:'Elephant +1 movement speed.', once:true, apply:r=>{ r.buffs.Elephant.speedBonus+=1; } },
  { type:'Elephant', id:'tk_hp', icon:'❤️', name:'Bulwark', desc:'Elephant +2 max HP.', apply:r=>{ r.buffs.Elephant.hpBonus+=2; } },
  { type:'Runner', id:'rn_dmg', icon:'⚡', name:'Adrenaline', desc:'Runner +1 attack damage.', apply:r=>{ r.buffs.Runner.attack+=1; } },
  { type:'Runner', id:'rn_hp', icon:'❤️', name:'Tough Runner', desc:'Runner +1 max HP.', apply:r=>{ r.buffs.Runner.hpBonus+=1; } },
  { type:'Runner', id:'rn_spd', icon:'🏃', name:'Sprinter', desc:'Runner +1 speed.', apply:r=>{ r.buffs.Runner.speedBonus+=1; } },
  { type:'Magician', id:'mg_swap', icon:'💞', name:'Soul Link', desc:'After Magician swaps, both units heal 1 HP.', once:true, apply:r=>{ r.buffs.Magician.swapHeal=true; } },
  { type:'Magician', id:'mg_hp', icon:'❤️', name:'Warded', desc:'Magician +2 max HP.', apply:r=>{ r.buffs.Magician.hpBonus+=2; } },
  { type:'Riftling', id:'rf_hp', icon:'💜', name:'Veilbound', desc:'Riftling +2 max HP.', apply:r=>{ r.buffs.Riftling.hpBonus+=2; } },
  { type:'Assassin', id:'as_dmg', icon:'🗡️', name:'Keen Edge', desc:'Assassin +1 strike damage.', apply:r=>{ r.buffs.Assassin.attack+=1; } },
  { type:'Assassin', id:'as_hp', icon:'❤️', name:'Smoke Veil', desc:'Assassin +2 max HP.', apply:r=>{ r.buffs.Assassin.hpBonus+=2; } },
  { type:'Assassin', id:'as_speed', tier:'silver', icon:'🏃', name:'Fleet Step', desc:'Assassin +1 movement speed.', apply:r=>{ r.buffs.Assassin.speedBonus+=1; } },
  { type:'Water Guardian', id:'wg_dmg', icon:'🌊', name:'Tidal Force', desc:'Water Guardian +1 attack damage.', apply:r=>{ r.buffs['Water Guardian'].attack+=1; } },
  { type:'Water Guardian', id:'wg_hp', icon:'❤️', name:'Deep Reserves', desc:'Water Guardian +2 max HP.', apply:r=>{ r.buffs['Water Guardian'].hpBonus+=2; } },
  { type:'Water Guardian', id:'wg_speed', tier:'silver', icon:'🏃', name:'Swift Current', desc:'Water Guardian +1 movement speed.', apply:r=>{ r.buffs['Water Guardian'].speedBonus+=1; } },
  { type:'Fox', id:'fox_fire_damage', tier:'silver', icon:'🔥', name:'Foxfire', desc:'Fox’s fire deals +1 damage when a unit enters it.', apply:r=>{ r.buffs.Fox.fireDamage+=1; } },
  { type:'Fox', id:'fox_fire_range', tier:'silver', icon:'🦊', name:'Wildfire', desc:'Fox can ignite hexes 1 hex farther away.', apply:r=>{ r.buffs.Fox.fireRange+=1; } },
  { type:'Fox', id:'fox_speed', tier:'silver', icon:'🏃', name:'Swiftstep', desc:'Fox +1 movement speed.', apply:r=>{ r.buffs.Fox.speedBonus+=1; } },
  { type:'Fox', id:'fox_hp', icon:'❤️', name:'Emberheart', desc:'Fox +2 max HP.', apply:r=>{ r.buffs.Fox.hpBonus+=2; } },
  { id:'opening_tempo', tier:'silver', icon:'⏱️', name:'Opening Tempo', desc:'During the first 2 turns of each level, you may use Walk or Ability twice in a turn.', once:true, apply:r=>{ r.global.repeatActionsFirstTurns=true; } },
];

function upgradeTier(upgrade){ return upgrade.tier||'bronze'; }

function upgradeCost(upgrade){
  return upgradeTier(upgrade)==='silver'?18:12;
}

function availableRouteNodes(node){
  if(!node) return [];
  if(node.row===0) return [getRouteNode('r1-c1')].filter(Boolean);
  if(node.row===1) return [getRouteNode('r2-c0'),getRouteNode('r2-c1'),getRouteNode('r2-c2')].filter(Boolean);
  if(node.row===2) return [getRouteNode('r3-c1')].filter(Boolean);
  if(node.row===3) return [getRouteNode('r4-c0'),getRouteNode('r4-c1'),getRouteNode('r4-c2')].filter(Boolean);
  if(node.row===4) return [getRouteNode('r5-c1')].filter(Boolean);
  return [];
}

function routeEdges(){
  const edges=[];
  for(const row of run.route.nodes){
    for(const node of row){
      if(!node) continue;
      for(const next of availableRouteNodes(node)) edges.push([node,next]);
    }
  }
  return edges;
}

function renderShop(){
  if(!run) return;
  document.getElementById('shopCoins').textContent=run.coins;
  const grid=document.getElementById('shopGrid');
  grid.innerHTML='';
  const eligible=UPGRADES.filter(u=>
    (!u.type||run.chosen.includes(u.type))&&
    (!u.once||!run.upgradesTaken.includes(u.id))
  );
  for(const up of eligible){
    const cost=upgradeCost(up);
    const el=document.createElement('button');
    el.type='button';
    el.className='upCard '+upgradeTier(up);
    el.disabled=run.coins<cost;
    el.setAttribute('aria-label',up.name+'. '+up.desc+'. '+cost+' coins.');
    el.innerHTML='<div class="tierBadge">'+cost+' coins</div><div class="icon">'+up.icon+'</div><div class="tt">'+up.name+'</div><div class="dd">'+up.desc+'</div>';
    el.onclick=()=>{
      if(run.coins<cost||run.upgradesTaken.includes(up.id)) return;
      run.coins-=cost;
      up.apply(run);
      run.upgradesTaken.push(up.id);
      syncLiveUnitsFromRun();
      renderShop();
      renderHud();
    };
    grid.appendChild(el);
  }
}

function openShop(){
  if(!run) return;
  renderShop();
  document.getElementById('shopModal').classList.add('active');
  document.getElementById('shopClose').focus();
}

function closeShop(){
  document.getElementById('shopModal').classList.remove('active');
  document.getElementById('shopBtn')?.focus();
}

function openRouteMap(){
  if(!run) return;
  renderRouteOverview();
  document.getElementById('routeMapModal').classList.add('active');
  document.getElementById('routeMapClose').focus();
}

function closeRouteMap(){
  document.getElementById('routeMapModal').classList.remove('active');
  document.getElementById('mapBtn')?.focus();
}

function renderRouteOverview(){
  const grid=document.getElementById('routeMapGrid');
  grid.innerHTML='';
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','routeConnections');
  svg.setAttribute('viewBox','0 0 300 472');
  svg.setAttribute('aria-hidden','true');
  for(const [from,to] of routeEdges()){
    const line=document.createElementNS('http://www.w3.org/2000/svg','line');
    const yFrom=(run.route.nodes.length-1-from.row)*80+36;
    const yTo=(run.route.nodes.length-1-to.row)*80+36;
    line.setAttribute('x1',String(50+from.col*100));
    line.setAttribute('y1',String(yFrom));
    line.setAttribute('x2',String(50+to.col*100));
    line.setAttribute('y2',String(yTo));
    const traversed=(from.status==='completed'||from.id===run.routeCurrent)
      &&(to.status==='completed'||to.id===run.routeCurrent);
    line.setAttribute('class',traversed?'routeConnection traversed':'routeConnection');
    svg.appendChild(line);
  }
  grid.appendChild(svg);
  for(let row=run.route.nodes.length-1;row>=0;row--){
    const rowEl=document.createElement('div');
    rowEl.className='routeOverviewRow';
    for(let col=0;col<3;col++){
      const node=run.route.nodes[row][col];
      const el=document.createElement('div');
      if(!node){ el.className='routeOverviewNode empty'; rowEl.appendChild(el); continue; }
      const isCurrent=node.id===run.routeCurrent;
      el.className='routeOverviewNode '+(isCurrent?'current':node.status)+(node.checkpoint?' checkpoint':'');
      el.innerHTML='<span>'+((node.checkpoint?'✦':'●'))+'</span><b>Level '+node.level+'</b><small>'+((isCurrent?'You are here':node.status==='completed'?'Completed':node.status==='open'?'Unlocked':'Unexplored'))+'</small>';
      rowEl.appendChild(el);
    }
    grid.appendChild(rowEl);
  }
}

function syncLiveUnitsFromRun(){
  if(!game) return;
  game.units.forEach((u,i)=>{
    if(u.dead) return;
    const d=UNIT_DEFS[u.type];
    const b=run.buffs[u.type];
    const maxHp=d.hp+(b.hpBonus||0)+run.global.hpAllBonus;
    const hpGain=Math.max(0,maxHp-u.maxHp);
    u.maxHp=maxHp;
    u.hp=Math.min(u.maxHp,Math.max(u.hp+hpGain,u.runRef?u.runRef.hp:u.hp));
    u.speed=d.speed+(b.speedBonus||0);
    u.attack=(d.attack||0)+(b.attack||0);
    u.range=(d.range||0)+(b.range||0);
    u.heal=(d.heal||0)+(b.healBonus||0);
    u.knockback=(d.knockback||0)+(b.knockback||0);
    u.shield=run.global.shieldStart?Math.max(u.shield,1):u.shield;
  });
  if(game.units[0]?.runRef){
    game.units.forEach(u=>{ if(u.runRef){u.runRef.maxHp=u.maxHp;u.runRef.hp=u.hp;} });
  }
}

function chooseRouteNode(node){
  const previous=getRouteNode(run.routeCurrent);
  if(previous&&previous.status==='current') previous.status='open';
  run.routePrevious=previous?.id||null;
  run.routeCurrent=node.id;
  if(node.status==='closed') node.status='open';
  run.level=node.level;
  setScreen('gameScreen');
  startLevel(node.level);
}

function showGameOver(){
  setScreen('gameOverScreen');
  document.getElementById('goTitle').textContent="Run Over";
  document.getElementById('goText').innerHTML="You cleared <b>"+run.depth+"</b> level"+(run.depth===1?'':'s')+"."
    +"<br>Squad: "+run.chosen.join(" + ")
    +"<br>Enemies defeated: "+run.kills+" · Turns survived: "+run.turns
    +"<br>Upgrades earned: "+run.upgradesTaken.length+".";
}
