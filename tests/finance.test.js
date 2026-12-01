import {test} from "node:test";
import assert from "node:assert/strict";
import {INITIAL_STATE,MAX_MONEY,addExpense,classifyExpense,currentBudgetPeriod,evaluatePurchase,formatCOP,sanitizeState,summarize} from "../finance.js";

const budgetState={income:2000,essentialsBudget:900,savingsTarget:200,emergencyFund:0,emergencyGoalMonths:3,expenses:[
  {id:"a",name:"Renta",category:"Vivienda",amount:500,priority:"essential",date:"Hoy"},
  {id:"b",name:"Servicios",category:"Servicios",amount:200,priority:"essential",date:"Hoy"},
  {id:"c",name:"Mercado",category:"Alimentación",amount:100,priority:"essential",date:"Hoy"},
  {id:"d",name:"Bus",category:"Movilidad",amount:100,priority:"essential",date:"Hoy"},
  {id:"e",name:"Gusto",category:"Gustos",amount:60,priority:"flexible",date:"Hoy"},
  {id:"f",name:"Café",category:"Gustos",amount:40,priority:"flexible",date:"Hoy"}
]};

test("la app empieza sin datos precargados",()=>{
  assert.deepEqual(INITIAL_STATE,{income:0,essentialsBudget:0,savingsTarget:0,emergencyFund:0,emergencyGoalMonths:3,expenses:[]});
  assert.equal(summarize(INITIAL_STATE).emergencyProgress,0);
});
test("protege los gastos esenciales y calcula disponible",()=>{
  const x=summarize(structuredClone(budgetState));
  assert.equal(x.essentialSpent,900); assert.equal(x.flexibleSpent,100); assert.equal(x.available,800);
});
test("el saldo mensual omite movimientos de meses anteriores",()=>{
  const oldPeriod=currentBudgetPeriod(new Date(Date.now()-45*24*60*60*1000));
  const s={...budgetState,expenses:[...budgetState.expenses,{id:"old",name:"Gasto anterior",amount:700,priority:"flexible",period:oldPeriod}]};
  assert.equal(summarize(s).available,800);
});
test("estima saldo restante y ahorro de alternativa",()=>{
  const x=evaluatePurchase(budgetState,30,10);
  assert.equal(x.canAfford,true); assert.equal(x.remaining,770); assert.equal(x.potentialSavings,20);
});
test("detecta una compra que excede el saldo",()=>{
  const x=evaluatePurchase(budgetState,850,10);
  assert.equal(x.canAfford,false); assert.equal(x.exceedsBy,50);
});
test("un nuevo gasto esencial reduce el disponible",()=>{
  const s=addExpense(budgetState,{name:"Medicamento",amount:50,priority:"essential"});
  assert.equal(summarize(s).available,750);
});
test("rechaza gastos inválidos",()=>{
  assert.throws(()=>addExpense(INITIAL_STATE,{name:"",amount:1000}),/nombre/);
  assert.throws(()=>addExpense(INITIAL_STATE,{name:"Café",amount:0}),/mayor que cero/);
});
test("acepta gastos en pesos enteros sin saltos de cien",()=>{
  const s=addExpense(INITIAL_STATE,{name:"Café",amount:5001});
  assert.equal(s.expenses[0].amount,5001);
  assert.throws(()=>addExpense(INITIAL_STATE,{name:"Café",amount:5001.5}),/entero/);
  assert.throws(()=>addExpense(INITIAL_STATE,{name:"Café",amount:MAX_MONEY+1}),/máximo/);
});
test("clasifica servicios automáticamente como esenciales",()=>{
  assert.deepEqual(classifyExpense("Factura de energía"),{category:"Servicios",priority:"essential",health:null});
});
test("clasifica por palabras completas y no confunde comida con servicios",()=>{
  assert.equal(classifyExpense("Aguacate").priority,"flexible");
  assert.equal(classifyExpense("Gaseosa").priority,"flexible");
  assert.equal(classifyExpense("Gas domiciliario").category,"Servicios");
});
test("reconoce comida rápida y activa una pausa amable",()=>{
  assert.equal(classifyExpense("Hamburguesa").health,"fast-food");
  assert.equal(addExpense(INITIAL_STATE,{name:"Pizza",amount:32000,priority:"auto"}).expenses[0].priority,"flexible");
});
test("sanea datos corruptos",()=>{
  const s=sanitizeState({income:-1,essentialsBudget:"infinito",expenses:[{name:"x",amount:-5}]});
  assert.equal(s.income,0); assert.equal(s.essentialsBudget,0); assert.equal(s.expenses.length,0);
});
test("ajustes aceptan cualquier entero entre cero y diez billones",()=>{
  const s=sanitizeState({income:1,essentialsBudget:MAX_MONEY,savingsTarget:9999999999999});
  assert.equal(s.income,1); assert.equal(s.essentialsBudget,MAX_MONEY); assert.equal(s.savingsTarget,9999999999999);
  assert.equal(sanitizeState({income:1.5}).income,0);
  assert.equal(sanitizeState({income:MAX_MONEY+1}).income,0);
});
test("formatea moneda colombiana",()=>{
  assert.equal(formatCOP(28000).includes("$"),true); assert.equal(formatCOP(28000).includes("28"),true);
});
