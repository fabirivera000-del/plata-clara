export const MAX_MONEY = 10_000_000_000_000;

export const INITIAL_STATE = {
  income: 0, essentialsBudget: 0, savingsTarget: 0,
  emergencyFund: 0, emergencyGoalMonths: 3,
  expenses: []
};

export function sanitizeState(raw) {
  if (!raw || typeof raw !== "object") return structuredClone(INITIAL_STATE);
  const money = (v, fallback) => Number.isSafeInteger(Number(v)) && Number(v) >= 0 && Number(v) <= MAX_MONEY ? Number(v) : fallback;
  const expenses = Array.isArray(raw.expenses) ? raw.expenses.filter(x => x && typeof x.name === "string" && Number.isSafeInteger(Number(x.amount)) && Number(x.amount) > 0 && Number(x.amount) <= MAX_MONEY).map(x => ({
    id:String(x.id || crypto.randomUUID()), name:x.name.slice(0,60), category:String(x.category || "Gustos").slice(0,40),
    amount:Number(x.amount), priority:x.priority === "essential" ? "essential" : "flexible",
    date:String(x.date || "Hoy").slice(0,20), health:x.health === "fast-food" ? "fast-food" : null
  })) : structuredClone(INITIAL_STATE.expenses);
  return {
    income:money(raw.income,INITIAL_STATE.income), essentialsBudget:money(raw.essentialsBudget,INITIAL_STATE.essentialsBudget),
    savingsTarget:money(raw.savingsTarget,INITIAL_STATE.savingsTarget), emergencyFund:money(raw.emergencyFund,INITIAL_STATE.emergencyFund),
    emergencyGoalMonths:Math.min(12,Math.max(1,money(raw.emergencyGoalMonths,3))), expenses
  };
}
export function summarize(s) {
  const essentialSpent=s.expenses.filter(x=>x.priority==="essential").reduce((n,x)=>n+x.amount,0);
  const flexibleSpent=s.expenses.filter(x=>x.priority!=="essential").reduce((n,x)=>n+x.amount,0);
  const emergencyTarget=s.essentialsBudget*s.emergencyGoalMonths;
  return {
    essentialSpent, flexibleSpent, reservedEssentials:Math.max(s.essentialsBudget,essentialSpent),
    pendingEssentials:Math.max(0,s.essentialsBudget-essentialSpent),
    available:Math.max(0,s.income-Math.max(s.essentialsBudget,essentialSpent)-s.savingsTarget-flexibleSpent),
    emergencyTarget, emergencyProgress:emergencyTarget?Math.min(100,Math.round(s.emergencyFund/emergencyTarget*100)):0
  };
}
export function evaluatePurchase(s,amount,alternativeAmount=8000) {
  const available=summarize(s).available, impact=Math.max(0,Math.round(Number(amount)||0)), alternative=Math.max(0,Math.round(Number(alternativeAmount)||0));
  return {canAfford:impact<=available,impact,remaining:Math.max(0,available-impact),exceedsBy:Math.max(0,impact-available),alternative,potentialSavings:Math.max(0,impact-alternative)};
}
export function classifyExpense(name,fastFoodMarked=false) {
  const text=String(name||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  if(fastFoodMarked||/(comida rapida|hamburguesa|pizza|perro caliente|papas fritas|chatarreria)/.test(text))
    return {category:"Gustos",priority:"flexible",health:"fast-food"};
  const rules=[
    [/(arriendo|alquiler|hipoteca|vivienda)/,"Vivienda"],
    [/(servicio|agua|luz|energia|gas|internet|telefonia)/,"Servicios"],
    [/(mercado|supermercado|frutas?|verduras?)/,"Alimentación"],
    [/(transporte|bus|taxi|gasolina|metro|transmi)/,"Movilidad"]
  ];
  const match=rules.find(([pattern])=>pattern.test(text));
  return match?{category:match[1],priority:"essential",health:null}:{category:"Gustos",priority:"flexible",health:null};
}
export function addExpense(s,e) {
  const amount=Number(e.amount);
  if(!Number.isSafeInteger(amount)||amount<=0||amount>MAX_MONEY) throw new Error("El valor debe ser un entero mayor que cero y máximo de 10.000.000.000.000.");
  if(!String(e.name||"").trim()) throw new Error("Escribe el nombre del gasto.");
  const suggestion=classifyExpense(e.name,e.health==="fast-food");
  const priority=e.priority==="auto"||!e.priority?suggestion.priority:e.priority==="essential"?"essential":"flexible";
  const category=e.priority==="auto"||!e.priority?suggestion.category:priority==="essential"?"Esencial":"Gustos";
  return sanitizeState({...s,expenses:[{
    id:crypto.randomUUID(), name:String(e.name).trim().slice(0,60), category, amount, priority, date:"Hoy",
    health:suggestion.health
  },...s.expenses]});
}
export function formatCOP(value) {
  return new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(Math.round(Number(value)||0));
}
