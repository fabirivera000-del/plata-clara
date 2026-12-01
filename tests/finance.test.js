import {test} from "node:test";
import assert from "node:assert/strict";
import {INITIAL_STATE,addExpense,classifyExpense,evaluatePurchase,formatCOP,sanitizeState,summarize} from "../finance.js";

test("protege los gastos esenciales y calcula disponible",()=>{
  const x=summarize(structuredClone(INITIAL_STATE));
  assert.equal(x.essentialSpent,1720000); assert.equal(x.flexibleSpent,146000); assert.equal(x.available,684000);
});
test("estima saldo restante y ahorro de alternativa",()=>{
  const x=evaluatePurchase(INITIAL_STATE,28000,8000);
  assert.equal(x.canAfford,true); assert.equal(x.remaining,656000); assert.equal(x.potentialSavings,20000);
});
test("detecta una compra que excede el saldo",()=>{
  const x=evaluatePurchase(INITIAL_STATE,700000,8000);
  assert.equal(x.canAfford,false); assert.equal(x.exceedsBy,16000);
});
test("un nuevo gasto esencial reduce el disponible",()=>{
  const s=addExpense(INITIAL_STATE,{name:"Medicamento",amount:50000,priority:"essential"});
  assert.equal(summarize(s).available,634000);
});
test("rechaza gastos inválidos",()=>{
  assert.throws(()=>addExpense(INITIAL_STATE,{name:"",amount:1000}),/nombre/);
  assert.throws(()=>addExpense(INITIAL_STATE,{name:"Café",amount:0}),/mayor que cero/);
});
test("clasifica servicios automáticamente como esenciales",()=>{
  assert.deepEqual(classifyExpense("Factura de energía"),{category:"Servicios",priority:"essential",health:null});
});
test("reconoce comida rápida y activa una pausa amable",()=>{
  assert.equal(classifyExpense("Hamburguesa").health,"fast-food");
  assert.equal(addExpense(INITIAL_STATE,{name:"Pizza",amount:32000,priority:"auto"}).expenses[0].priority,"flexible");
});
test("sanea datos corruptos",()=>{
  const s=sanitizeState({income:-1,essentialsBudget:"infinito",expenses:[{name:"x",amount:-5}]});
  assert.equal(s.income,INITIAL_STATE.income); assert.equal(s.essentialsBudget,INITIAL_STATE.essentialsBudget); assert.equal(s.expenses.length,0);
});
test("formatea moneda colombiana",()=>{
  assert.equal(formatCOP(28000).includes("$"),true); assert.equal(formatCOP(28000).includes("28"),true);
});
