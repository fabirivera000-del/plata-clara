import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {join} from "node:path";

test("el servidor local entrega la app y sus archivos principales",async t=>{
  const server=spawn(process.execPath,[fileURLToPath(new URL("../server.mjs",import.meta.url))],{
    env:{...process.env,PORT:"4174",OPENAI_API_KEY:""},stdio:"ignore"
  });
  t.after(()=>server.kill());
  let response;
  for(let attempt=0;attempt<30;attempt++){
    try{response=await fetch("http://127.0.0.1:4174/");break;}catch{await new Promise(resolve=>setTimeout(resolve,50));}
  }
  assert.ok(response,"el servidor inició y aceptó una conexión local");
  assert.equal(response.status,200);
  const html=await response.text();
  assert.match(html,/Plata Clara/);
  assert.match(html,/id="auth-form"/);
  assert.match(html,/name="name"/);
  assert.match(html,/name="email"/);
  assert.match(html,/id="welcome-name"/);
  assert.match(html,/no es una cuenta segura/i);
  assert.equal((html.match(/class="nav-icon"/g)||[]).length,4);
  assert.doesNotMatch(html,/aria-hidden="true">↕/);
  const css=await fetch("http://127.0.0.1:4174/styles.css");
  assert.equal(css.status,200);
  const styles=await css.text();
  assert.match(styles,/data-theme="dark"/);
  assert.match(styles,/\.bottom-nav\s*\{[^}]*position:fixed/s);
  assert.match(styles,/@keyframes entry-shell-arrive\s*\{ from \{ opacity:0; \} to \{ opacity:1; \} \}/);
  const js=await fetch("http://127.0.0.1:4174/app.js");
  assert.equal(js.status,200);
  const script=await js.text();
  assert.match(script,/purchase-dialog/);
  assert.match(script,/welcome-name/);
  assert.match(script,/plata-clara-local-user-v1/);
  assert.match(script,/emergencyFund/);
  const cachedApp=await fetch("http://127.0.0.1:4174/app.js?v=20");
  assert.equal(cachedApp.headers.get("cache-control"),"public, max-age=31536000, immutable");
  const freshHtml=await fetch("http://127.0.0.1:4174/");
  assert.equal(freshHtml.headers.get("cache-control"),"no-cache");
  const statuses=[];
  const demoInput={category:"Comida rápida",amount:28000,available:684000,essentialsBudget:1720000,savingsTarget:300000,alreadyRecorded:false};
  for(let i=0;i<6;i++){
    const api=await fetch("http://127.0.0.1:4174/api/financial-suggestion",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(demoInput)});
    statuses.push(api.status);
    if(i===0){const result=await api.json();assert.match(result.suggestion,/opción casera sencilla/i);assert.equal(result.mode,"demo");}
    else await api.text();
  }
  assert.deepEqual(statuses,[200,200,200,200,200,429]);
});
