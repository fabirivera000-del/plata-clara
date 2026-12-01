import {INITIAL_STATE,MAX_MONEY,addExpense,currentBudgetPeriod,evaluatePurchase,formatCOP,sanitizeState,summarize} from "./finance.js?v=20";
const KEY="plata-clara-data-v1", PROFILE_KEY="plata-clara-profiles-v1", THEME="plata-clara-theme-v1";
const USER_KEY="plata-clara-local-user-v1";
const PROFILE_TYPES=[
  {id:"personal",name:"Personal",initial:"P",description:"Tu día a día"},
  {id:"academic",name:"Académico",initial:"A",description:"Estudio y vida universitaria"},
  {id:"business",name:"Empresarial",initial:"E",description:"Tu actividad de negocio"}
];
function emptyProfile(){return sanitizeState({income:0,essentialsBudget:0,savingsTarget:0,emergencyFund:0,emergencyGoalMonths:3,expenses:[]});}
function readLocalUser(){
  try{const user=JSON.parse(localStorage.getItem(USER_KEY));return user&&typeof user.name==="string"&&typeof user.email==="string"?user:null;}catch{return null;}
}
function dataKeyForUser(user){return PROFILE_KEY+"::"+encodeURIComponent(String(user.email).trim().toLowerCase());}
let activeDataKey=readLocalUser()?dataKeyForUser(readLocalUser()):PROFILE_KEY;
const SEEDED_EXPENSE_IDS=new Set(["rent","utilities","groceries","transport","fast-food","coffee"]);
function cleanStoredProfile(raw){
  const data=sanitizeState(raw);
  const hasStarterBudget=data.income===2850000&&data.essentialsBudget===1720000&&data.savingsTarget===300000&&data.emergencyFund===900000;
  return {...data,...(hasStarterBudget?{income:0,essentialsBudget:0,savingsTarget:0,emergencyFund:0}:{}),expenses:data.expenses.filter(x=>!SEEDED_EXPENSE_IDS.has(x.id))};
}
function loadProfiles(){
  try{
    const saved=JSON.parse(localStorage.getItem(activeDataKey));
    if(saved&&saved.profiles&&typeof saved.profiles==="object"){
      const profiles=Object.fromEntries(PROFILE_TYPES.map(p=>[p.id,saved.profiles[p.id]?cleanStoredProfile(saved.profiles[p.id]):emptyProfile()]));
      const activeId=PROFILE_TYPES.some(p=>p.id===saved.activeId)?saved.activeId:"personal";
      try{localStorage.setItem(activeDataKey,JSON.stringify({activeId,profiles}));}catch{}
      return {activeId,profiles};
    }
  }catch{}
  let personal;
  try{const legacy=activeDataKey===PROFILE_KEY?JSON.parse(localStorage.getItem(KEY)):null;personal=legacy?cleanStoredProfile(legacy):structuredClone(INITIAL_STATE);}catch{personal=structuredClone(INITIAL_STATE);}
  return {activeId:"personal",profiles:{personal,academic:emptyProfile(),business:emptyProfile()}};
}
let profileStore=loadProfiles(), activeProfileId=profileStore.activeId, profileData=profileStore.profiles;
let state=profileData[activeProfileId], view="home";
let navigationToken=0;
let aiContext={category:"",amount:0,alreadyRecorded:false};
const $=id=>document.getElementById(id);
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function save(){
  profileData[activeProfileId]=state;
  try{localStorage.setItem(activeDataKey,JSON.stringify({activeId:activeProfileId,profiles:profileData}));}
  catch{alert("No se pudo guardar. Revisa el espacio disponible en el dispositivo.");}
}
function renderProfiles(){
  const selected=PROFILE_TYPES.find(p=>p.id===activeProfileId)||PROFILE_TYPES[0];
  $("profile-label").textContent=selected.name;
  $("profile-initial").textContent=selected.initial;
  $("profile-switcher").setAttribute("aria-label","Perfil "+selected.name+". Cambiar perfil");
  $("profile-options").innerHTML=PROFILE_TYPES.map(p=>{
    const data=profileData[p.id], summary=summarize(data), hasData=data.income>0||data.expenses.length>0;
    return '<button type="button" class="profile-option glass '+(p.id===activeProfileId?"selected":"")+'" data-profile="'+p.id+'" aria-pressed="'+(p.id===activeProfileId)+'"><span class="profile-avatar">'+p.initial+'</span><span class="profile-copy"><strong>'+p.name+'</strong><small>'+p.description+'</small></span><span class="profile-detail">'+(hasData?formatCOP(summary.available)+" disponibles":"Configura este perfil en Ajustes")+'</span><span class="profile-status">'+(p.id===activeProfileId?"Activo":"Elegir")+'</span></button>';
  }).join("");
  document.querySelectorAll("[data-profile]").forEach(button=>button.addEventListener("click",()=>switchProfile(button.dataset.profile)));
}
function switchProfile(id){
  if(!PROFILE_TYPES.some(p=>p.id===id)||id===activeProfileId){$("profile-dialog").close();return;}
  profileData[activeProfileId]=state;
  activeProfileId=id;state=profileData[id];view="home";save();$("profile-dialog").close();render();window.scrollTo({top:0,behavior:"smooth"});
  const main=$("main-content");if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&main.animate)main.animate([{opacity:.55,transform:"translateY(12px) scale(.99)"},{opacity:1,transform:"translateY(0) scale(1)"}],{duration:360,easing:"cubic-bezier(.16,1,.3,1)"});
}
function theme(t){
  const value=t==="dark"?"dark":"light";
  document.documentElement.dataset.theme=value;
  $("theme-icon").textContent=value==="dark"?"☀":"☾";
  $("theme-toggle").setAttribute("aria-label",value==="dark"?"Activar modo claro":"Activar modo oscuro");
  document.querySelector('meta[name="theme-color"]').content=value==="dark"?"#111719":"#edf1f1";
  try{localStorage.setItem(THEME,value);}catch{}
}
function firstName(name){return String(name||"").trim().split(/\s+/)[0]||"";}
function enterApp(user){
  const safeName=String(user.name||"").trim().slice(0,60), safeEmail=String(user.email||"").trim().slice(0,120);
  if(!safeName||!safeEmail)return;
  const previousUser=readLocalUser(), nextUser={name:safeName,email:safeEmail}, nextDataKey=dataKeyForUser(nextUser);
  let migrationComplete=true;try{migrationComplete=localStorage.getItem("plata-clara-user-data-migrated")==="true";}catch{}
  if(!previousUser&&!migrationComplete){
    activeDataKey=nextDataKey;
    try{localStorage.setItem(activeDataKey,JSON.stringify({activeId:activeProfileId,profiles:profileData}));localStorage.setItem("plata-clara-user-data-migrated","true");}catch{}
  }else if(activeDataKey!==nextDataKey){
    activeDataKey=nextDataKey;profileStore=loadProfiles();activeProfileId=profileStore.activeId;profileData=profileStore.profiles;state=profileData[activeProfileId];
  }
  try{localStorage.setItem(USER_KEY,JSON.stringify(nextUser));}catch{}
  $("auth-screen").hidden=true;
  $("app-shell").hidden=false;
  $("welcome-name").textContent=firstName(safeName);
  const welcome=$("welcome-screen");welcome.hidden=false;welcome.classList.remove("welcome-out");
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){setTimeout(()=>welcome.hidden=true,900);return;}
  setTimeout(()=>{welcome.classList.add("welcome-out");setTimeout(()=>{welcome.hidden=true;welcome.classList.remove("welcome-out");},520);},1850);
}
function row(x){
  const essential=x.priority==="essential";
  return '<div class="expense-row"><span class="dot '+(essential?"":"flexible")+'" aria-hidden="true"></span><span class="expense-name">'+esc(x.name)+'<span class="expense-sub">'+esc(x.date)+" · "+esc(x.category)+'</span></span><span class="amount">'+formatCOP(x.amount)+'</span><span class="badge">'+(essential?"Esencial":"Flexible")+"</span></div>";
}
function home(){
  const s=summarize(state), pct=state.essentialsBudget?Math.min(100,Math.round(s.essentialSpent/state.essentialsBudget*100)):0;
  const emergencyPct=Math.min(100,Math.round(state.emergencyFund/Math.max(s.emergencyTarget,1)*100));
  const essentialsMessage=state.essentialsBudget>0?(s.pendingEssentials?"Apartamos "+formatCOP(s.pendingEssentials)+" para lo que falta del mes.":"Tus gastos esenciales del mes están cubiertos."):"Añade tus ingresos y gastos esenciales en Ajustes para calcular tus prioridades.";
  const emergencyGoal=s.emergencyTarget?"Meta: "+formatCOP(s.emergencyTarget):"Configura esenciales para calcular la meta";
  return '<h1 class="page-heading">Tu dinero, más claro.</h1><p class="page-intro">Protegemos primero lo importante. Tú decides el resto.</p><div class="dashboard"><div class="main-column">'+
    '<section class="hero" aria-label="Resumen de dinero disponible"><div class="hero-label">Disponible después de lo esencial y tu ahorro</div><div class="hero-amount">'+formatCOP(s.available)+'</div><div class="hero-sub">De '+formatCOP(state.income)+' de ingresos este mes</div><div class="hero-pills"><span class="hero-pill">Esenciales · '+formatCOP(state.essentialsBudget)+'</span><span class="hero-pill">Meta del mes · '+formatCOP(state.savingsTarget)+'</span></div></section>'+
    '<section class="section glass"><div class="section-head"><h2 class="section-title">Gastos esenciales</h2><span class="muted">'+formatCOP(s.essentialSpent)+' de '+formatCOP(state.essentialsBudget)+'</span></div><div class="meter" role="progressbar" aria-label="Presupuesto esencial utilizado" aria-valuenow="'+pct+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+pct+'%"></span></div><p class="muted">'+essentialsMessage+'</p><div class="section-head" style="margin:18px 0 10px"><h2 class="section-title">Movimientos recientes</h2><button class="inline-action" data-view="movements">Ver todos</button></div><div class="list">'+(state.expenses.length?state.expenses.slice(0,4).map(row).join(""):'<p class="empty-state">Aún no hay gastos. Registra el primero cuando quieras.</p>')+'</div><button class="button secondary full" data-open="expense-dialog" style="margin-top:13px">+ Registrar gasto</button></section></div>'+
    '<aside class="side-column"><section class="coach glass"><span class="eyebrow">UNA PAUSA AMABLE</span><h2>¿Una compra en mente?</h2><p>Escribe el valor y revisa cómo afectaría tu presupuesto antes de decidir.</p><div class="actions"><button class="button primary" id="open-purchase">Evaluar una compra</button><button class="button secondary" data-open="expense-dialog">Registrar gasto</button></div></section>'+
    '<section class="goal-card glass"><span class="eyebrow">COLCHÓN DE TRANQUILIDAD</span><h2>Fondo para imprevistos</h2><p>Una reserva gradual puede ayudarte a enfrentar gastos inesperados.</p><div class="meter" role="progressbar" aria-label="Avance del fondo para imprevistos" aria-valuenow="'+emergencyPct+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+emergencyPct+'%"></span></div><div class="goal-line"><span>'+formatCOP(state.emergencyFund)+' ahorrados</span><span>'+emergencyGoal+'</span></div><p class="safe-note">Saldo libre estimado: '+formatCOP(s.available)+'. Revisa primero tus cuentas y necesidades próximas.</p><button class="inline-action" data-open="plan-dialog">Cómo pensar en ahorro e inversión →</button></section></aside></div>';
}
function movements(){
  const period=currentBudgetPeriod(),total=state.expenses.filter(x=>!x.period||x.period===period).reduce((sum,x)=>sum+x.amount,0);
  return '<h1 class="page-heading">Movimientos</h1><p class="page-intro">Historial de gastos de este perfil.</p><section class="page-panel glass"><div class="section-head"><h2 class="section-title">Gastos del mes actual</h2><strong>'+formatCOP(total)+'</strong></div><p class="muted">El saldo de Inicio solo descuenta movimientos del mes actual; aquí conservamos el historial completo.</p><div class="list page-list" style="margin-top:12px">'+(state.expenses.length?state.expenses.map(row).join(""):'<p class="empty-state">Aún no registras movimientos.</p>')+'</div><button class="button primary full" data-open="expense-dialog" style="margin-top:16px">+ Registrar gasto</button></section><p class="muted" style="margin:12px 3px">Estos datos no están conectados a tu banco.</p>';
}
function goals(){
  const s=summarize(state);
  const targetLabel=s.emergencyTarget?s.emergencyProgress+'% · '+formatCOP(s.emergencyTarget):'Configura gastos esenciales para definir tu meta';
  return '<h1 class="page-heading">Metas</h1><p class="page-intro">Avanza a tu ritmo, sin comprometer gastos esenciales.</p><section class="page-panel glass"><span class="eyebrow">FONDO PARA IMPREVISTOS</span><h2 class="section-title" style="margin:8px 0">Tu tranquilidad toma tiempo</h2><p class="muted">Como referencia, puedes planear una reserva para varios meses de gastos esenciales. Ajusta la meta a tu realidad.</p><div class="meter" role="progressbar" aria-label="Avance del fondo" aria-valuenow="'+s.emergencyProgress+'" aria-valuemin="0" aria-valuemax="100" style="margin-top:16px"><span style="width:'+s.emergencyProgress+'%"></span></div><div class="goal-line"><span>'+formatCOP(state.emergencyFund)+' ahorrados</span><span>'+targetLabel+'</span></div><p class="safe-note">Ahorro mensual planeado: '+formatCOP(state.savingsTarget)+'. La app no mueve dinero.</p></section><section class="page-panel glass"><span class="eyebrow">SI TE QUEDA DINERO LIBRE</span><h2 class="section-title" style="margin:8px 0">Primero, tus prioridades</h2><p class="muted">Confirma que no necesitas ese dinero para cuentas o gastos próximos. Luego compara alternativas según plazo, liquidez, costos y riesgo.</p><button class="inline-action" data-open="plan-dialog">Ver criterios para comparar opciones →</button></section>';
}
function settings(){
  return '<h1 class="page-heading">Ajustes</h1><p class="page-intro">Adapta el plan a tu situación.</p><section class="page-panel glass"><h2 class="section-title">Presupuesto mensual</h2><form id="settings-form"><label class="settings-row"><span>Ingreso mensual estimado</span><input name="income" type="number" min="0" max="'+MAX_MONEY+'" step="1" inputmode="numeric" value="'+(state.income||'')+'" placeholder="Escribe tu ingreso" aria-label="Ingreso mensual estimado"></label><label class="settings-row"><span>Gastos esenciales planeados</span><input name="essential" type="number" min="0" max="'+MAX_MONEY+'" step="1" inputmode="numeric" value="'+(state.essentialsBudget||'')+'" placeholder="Escribe tus gastos esenciales" aria-label="Gastos esenciales planeados"></label><label class="settings-row"><span>Ahorro mensual planeado</span><input name="savings" type="number" min="0" max="'+MAX_MONEY+'" step="1" inputmode="numeric" value="'+(state.savingsTarget||'')+'" placeholder="Escribe tu ahorro planeado" aria-label="Ahorro mensual planeado"></label><label class="settings-row"><span>Fondo de emergencia actual</span><input name="emergencyFund" type="number" min="0" max="'+MAX_MONEY+'" step="1" inputmode="numeric" value="'+(state.emergencyFund||'')+'" placeholder="Escribe lo que ya ahorraste" aria-label="Fondo de emergencia actual"></label><button class="button primary full" type="submit">Guardar presupuesto</button><div id="settings-feedback" class="feedback" aria-live="polite"></div></form></section><section class="page-panel glass"><h2 class="section-title">Datos y conexiones</h2><p class="muted" style="margin-top:8px;line-height:1.5">La información se guarda localmente en este navegador. No pide claves ni se conecta a cuentas financieras.</p><button class="button secondary full" id="reset-demo" style="margin-top:13px">Borrar mis datos de este perfil</button></section>';
}
function open(id){const d=$(id);if(!d.open)d.showModal();}
async function navigate(nextView){
  if(nextView===view)return;
  const main=$("main-content"), token=++navigationToken;
  const from=["home","movements","goals","settings"].indexOf(view);
  const to=["home","movements","goals","settings"].indexOf(nextView);
  const direction=to>=from?1:-1;
  main.getAnimations({subtree:true}).forEach(animation=>animation.cancel());
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&main.animate){
    await main.animate(
      [{opacity:1,transform:"translate3d(0,0,0) scale(1)"},{opacity:0,transform:`translate3d(${-direction*48}px,0,0) scale(.965)`}],
      {duration:210,easing:"cubic-bezier(.55,0,1,.45)",fill:"forwards"}
    ).finished.catch(()=>{});
  }
  if(token!==navigationToken)return;
  view=nextView;render();main.getAnimations().forEach(animation=>animation.cancel());window.scrollTo({top:0,behavior:"smooth"});
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&main.animate){
    main.animate(
      [{opacity:0,transform:`translate3d(${direction*54}px,0,0) scale(.955)`},{opacity:1,transform:"translate3d(0,0,0) scale(1)"}],
      {duration:680,easing:"cubic-bezier(.16,1,.3,1)"}
    );
    main.querySelectorAll(".page-heading,.page-intro,.hero,.section,.coach,.goal-card,.page-panel,.expense-row").forEach((element,index)=>{
      element.animate(
        [{opacity:0,transform:"translate3d(0,26px,0) scale(.97)"},{opacity:1,transform:"translate3d(0,0,0) scale(1)"}],
        {duration:620,delay:Math.min(index,10)*38,easing:"cubic-bezier(.16,1,.3,1)"}
      );
    });
  }
}
function render(){
  $("main-content").innerHTML=view==="home"?home():view==="movements"?movements():view==="goals"?goals():settings();
  renderProfiles();
  const navOrder=["home","movements","goals","settings"];
  document.querySelector(".bottom-nav").dataset.index=String(navOrder.indexOf(view));
  document.querySelectorAll("[data-nav]").forEach(b=>{const active=b.dataset.nav===view;b.classList.toggle("active",active);if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>open(b.dataset.open)));
  document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.view)));
  const purchase=$("open-purchase");if(purchase)purchase.addEventListener("click",showPurchase);
  const form=$("settings-form");
  if(form)form.addEventListener("submit",e=>{e.preventDefault();if(!form.reportValidity())return;const d=new FormData(form);state=sanitizeState({...state,income:Number(d.get("income")),essentialsBudget:Number(d.get("essential")),savingsTarget:Number(d.get("savings")),emergencyFund:Number(d.get("emergencyFund"))});save();render();$("settings-feedback").textContent="Presupuesto actualizado.";});
  const reset=$("reset-demo");if(reset)reset.addEventListener("click",()=>{if(!confirm("Se borrarán el presupuesto y los movimientos guardados solo en este perfil. ¿Quieres continuar?"))return;state=emptyProfile();save();render();});
}
function updatePurchasePreview(alreadyRecorded=false){
  const raw=$("purchase-amount").value,amount=Number(raw),category=$("purchase-category").value,valid=Number.isSafeInteger(amount)&&amount>0&&amount<=MAX_MONEY;
  $("confirm-purchase").disabled=!valid;$("ask-chatgpt").disabled=!(valid&&category);
  aiContext={category:category||"Gustos",amount:valid?amount:0,alreadyRecorded};
  if(!valid){$("purchase-context").textContent=raw?"Escribe un monto entero entre $1 y $10.000.000.000.000.":"Escribe el valor de la compra para calcular su impacto.";$("purchase-alternative").textContent="Después podrás comparar una alternativa que se ajuste mejor a tus prioridades.";return;}
  const impact=evaluatePurchase(state,amount,0);
  $("purchase-context").textContent=impact.canAfford?"Si haces esta compra por "+formatCOP(amount)+", tu saldo libre pasaría a "+formatCOP(impact.remaining)+". Los gastos esenciales siguen reservados.":"Esta compra supera tu saldo libre por "+formatCOP(impact.exceedsBy)+". Revisa tus próximos pagos antes de decidir.";
  $("purchase-alternative").textContent="Compara con una opción que cubra la misma necesidad por menos. El ahorro dependerá del precio que encuentres.";
}
function showPurchase(){
  $("purchase-amount").value="";$("purchase-category").value="";$("purchase-amount").disabled=false;$("purchase-category").disabled=false;
  $("ai-answer").hidden=true;$("ai-suggestion-text").textContent="";
  $("confirm-purchase").dataset.recorded="false";$("confirm-purchase").textContent="Registrar compra";updatePurchasePreview();open("purchase-dialog");
}
$("purchase-amount").addEventListener("input",()=>updatePurchasePreview());
$("purchase-category").addEventListener("change",()=>updatePurchasePreview());
document.querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.nav)));
$("profile-switcher").addEventListener("click",()=>open("profile-dialog"));
$("profile-dialog").querySelector("[data-close]").addEventListener("click",()=>$("profile-dialog").close());
$("theme-toggle").addEventListener("click",()=>theme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
$("expense-form").addEventListener("submit",e=>{
  e.preventDefault();const f=new FormData(e.currentTarget);
  try{
    state=addExpense(state,{name:f.get("name"),amount:f.get("amount"),priority:f.get("priority"),health:f.get("fastFood")?"fast-food":null});
    save();$("expense-dialog").close();e.currentTarget.reset();$("expense-error").textContent="";view="home";render();
    const x=state.expenses[0];
    if(x.health==="fast-food"&&x.priority==="flexible"){
      aiContext={category:"Comida rápida",amount:x.amount,alreadyRecorded:true};
      $("purchase-category").value="Comida rápida";$("purchase-amount").value=String(x.amount);$("purchase-category").disabled=true;$("purchase-amount").disabled=true;
      $("confirm-purchase").disabled=false;$("ask-chatgpt").disabled=false;
      $("purchase-context").textContent="Registraste "+formatCOP(x.amount)+" en "+esc(x.name)+". Tu saldo libre estimado queda en "+formatCOP(summarize(state).available)+".";
      $("purchase-alternative").textContent="Para otra ocasión, podrías comparar con una opción más económica que cubra la misma necesidad.";
      $("ai-answer").hidden=true;$("ai-suggestion-text").textContent="";
      $("confirm-purchase").dataset.recorded="true";$("confirm-purchase").textContent="Entendido";open("purchase-dialog");
    }
  }catch(err){$("expense-error").textContent=err.message;}
});
$("ask-chatgpt").addEventListener("click",()=>{
  if(!aiContext.amount||!aiContext.category)return;
  $("purchase-dialog").close();$("ai-error").textContent="";open("ai-consent-dialog");
});
function cancelAI(){ $("ai-consent-dialog").close();open("purchase-dialog"); }
$("cancel-ai").addEventListener("click",cancelAI);
$("cancel-ai-action").addEventListener("click",cancelAI);
$("confirm-ai").addEventListener("click",async()=>{
  $("ai-consent-dialog").close();open("purchase-dialog");
  const button=$("ask-chatgpt"), answer=$("ai-answer"), text=$("ai-suggestion-text");
  button.disabled=true;answer.hidden=false;text.textContent="Consultando a ChatGPT…";
  try{
    const summary=summarize(state);
    const response=await fetch("./api/financial-suggestion",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        category:aiContext.category,amount:aiContext.amount,alreadyRecorded:aiContext.alreadyRecorded,
        available:summary.available,essentialsBudget:state.essentialsBudget,savingsTarget:state.savingsTarget
      })
    });
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"No fue posible obtener la sugerencia.");
    $("ai-answer-title").textContent=data.mode==="demo"?"Sugerencia de prueba":"Idea de ChatGPT";
    text.textContent=data.suggestion;
  }catch(error){
    text.textContent=error.message||"No se pudo conectar con ChatGPT. Revisa tu conexión e intenta de nuevo.";
  }finally{button.disabled=false;}
});
$("confirm-purchase").addEventListener("click",()=>{
  if($("confirm-purchase").dataset.recorded==="true"){$("purchase-dialog").close();return;}
  if(!aiContext.amount)return;
  const name=aiContext.category==="Comida rápida"?"Comida rápida":aiContext.category==="Gustos"?"Gusto":"Compra opcional";
  state=addExpense(state,{name,amount:aiContext.amount,priority:"flexible"});save();$("purchase-dialog").close();render();
});
$("expense-dialog").querySelector("[data-close]").addEventListener("click",()=>$("expense-dialog").close());
let savedTheme="";try{savedTheme=localStorage.getItem(THEME)||"";}catch{}
theme(savedTheme==="dark"||savedTheme==="light"?savedTheme:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
const currentMonth=new Intl.DateTimeFormat("es-CO",{month:"long",timeZone:"America/Bogota"}).format(new Date());
$(".month-label").textContent=currentMonth.charAt(0).toLocaleUpperCase("es-CO")+currentMonth.slice(1)+" · Colombia";
render();
$("auth-form").addEventListener("submit",event=>{
  event.preventDefault();
  const form=event.currentTarget,data=new FormData(form),name=String(data.get("name")||"").trim(),email=String(data.get("email")||"").trim();
  if(!form.reportValidity()||!name||!email)return;
  enterApp({name,email});
});
const savedUser=readLocalUser();
if(savedUser){$("auth-screen").hidden=true;setTimeout(()=>enterApp(savedUser),matchMedia("(prefers-reduced-motion: reduce)").matches?0:1800);}
else{$("auth-screen").hidden=false;$("app-shell").hidden=true;}
$("account-switch").addEventListener("click",()=>{
  if(!confirm("Tu información financiera seguirá guardada en este navegador. ¿Quieres cambiar de usuario?"))return;
  try{localStorage.removeItem(USER_KEY);}catch{}$("app-shell").hidden=true;$("auth-screen").hidden=false;$("auth-form").reset();$("auth-form").elements.name.focus();
});
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./service-worker.js").catch(()=>{});
