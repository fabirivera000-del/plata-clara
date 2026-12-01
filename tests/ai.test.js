import {test} from "node:test";
import assert from "node:assert/strict";
import {createSuggestionService,SuggestionError,validateSuggestionInput} from "../ai.js";

const input={category:"Comida rápida",amount:28000,available:684000,essentialsBudget:1720000,savingsTarget:300000,alreadyRecorded:false};

test("valida y limita los datos que se enviarán a OpenAI",()=>{
  assert.equal(validateSuggestionInput(input).amount,28000);
  assert.throws(()=>validateSuggestionInput({...input,category:"otro texto"}),SuggestionError);
  assert.throws(()=>validateSuggestionInput({...input,amount:10_000_000_000_001}),SuggestionError);
});
test("acepta enteros hasta diez billones y rechaza decimales",()=>{
  const large={...input,amount:10_000_000_000_000,available:10_000_000_000_000,essentialsBudget:10_000_000_000_000,savingsTarget:9_999_999_999_999};
  assert.equal(validateSuggestionInput(large).amount,10_000_000_000_000);
  assert.throws(()=>validateSuggestionInput({...input,available:1.25}),SuggestionError);
  assert.throws(()=>validateSuggestionInput({...input,savingsTarget:10_000_000_000_001}),SuggestionError);
});
test("envía solo el contexto financiero mínimo y extrae la respuesta",async()=>{
  let request;
  const service=createSuggestionService({
    apiKey:"test-secret",
    fetchImpl:async(url,options)=>{
      request={url,options};
      return new Response(JSON.stringify({output:[{type:"message",content:[{type:"output_text",text:"Prueba una opción casera."}]}]}),{status:200,headers:{"Content-Type":"application/json"}});
    }
  });
  const answer=await service(input);
  const body=JSON.parse(request.options.body);
  assert.equal(request.url,"https://api.openai.com/v1/responses");
  assert.equal(request.options.headers.Authorization,"Bearer test-secret");
  assert.equal(body.store,false);
  assert.equal(body.model,"gpt-6-luna");
  assert.equal(answer,"Prueba una opción casera.");
  const context=JSON.parse(body.input);
  assert.equal(context.expenseAmount,28000);
  assert.equal(Object.hasOwn(context,"expenseName"),false);
});
test("sin clave funciona en modo de prueba sin llamar a OpenAI",async()=>{
  let called=false;
  const service=createSuggestionService({apiKey:"",fetchImpl:async()=>{called=true;}});
  const answer=await service(input);
  assert.match(answer,/opción casera sencilla/i);
  assert.doesNotMatch(answer,/valor de ejemplo|\$\s?8\.000/i);
  assert.equal(called,false);
});
