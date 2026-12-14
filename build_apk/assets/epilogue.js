/* A self-contained, skippable TV sign-off. The campaign result is already committed
   by the time this is displayed. The room uses the existing chapter art, no second GL context. */
(function(host){
 'use strict';
 let current=null;
 function close(){
  if(!current)return false;
  const {root,timeout,focus}=current;
  current=null;
  clearTimeout(timeout);
  root.remove();
  if(focus?.isConnected)focus.focus({preventScroll:true});
  return true;
 }
 function play({score=0,record=0,coop=false}={}){
  close();
  const root=document.createElement('section');
  root.id='turnoEnding';
  root.setAttribute('aria-label','Epilogo · Ritorno in salotto');
  root.setAttribute('role','dialog');
  root.setAttribute('aria-modal','true');
  root.innerHTML=`
    <div class="endingRoom">
     <div class="endingTV">
      <div class="endingScreen">
       <div class="endingChannel"><span>TV 7</span> TIRANË</div>
       <div class="endingLower">
        <span>ULTIMA ORA</span>
        <strong>Il Parlamento è libero</strong>
        <p>«Come promesso, la seduta è stata brevissima.»</p>
       </div>
      </div>
     </div>
     <div class="endingCabinet" aria-hidden="true"></div>
    </div>
    <div class="endingFoot" role="status"></div>
    <button class="endingSkip" type="button">Salta</button>`;
  const format=n=>Math.max(0,Number(n)||0).toLocaleString('it-IT');
  const footer=root.querySelector('.endingFoot');
  footer.textContent=coop?'Campagna in due completata':'Campagna completata';
  if(score>0||record>0){
   const stats=document.createElement('span');
   stats.textContent=(score>0?'Punteggio '+format(score)+'   ·   ':'')+'Record '+format(record);
   footer.append(stats);
  }
  const action=root.querySelector('button');
  action.onclick=close;
  root.onkeydown=e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
   if(e.key==='Tab'){e.preventDefault();action.focus()}
  };
  current={root,timeout:setTimeout(close,coop?5600:7600),focus:document.activeElement};
  document.body.append(root);
  action.focus({preventScroll:true});
 }
 host.UTEpilogue={play,close};
})(typeof window==='undefined'?globalThis:window);
