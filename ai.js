export class SuggestionError extends Error {
  constructor(status,message){super(message);this.status=status;}
}

const MAX_MONEY=10_000_000_000_000;

const categories=new Set(["Comida rápida","Gustos","Alimentación","Servicios","Vivienda","Movilidad","Otro"]);

export function validateSuggestionInput(raw){
  if(!raw||typeof raw!=="object")throw new SuggestionError(400,"La consulta no tiene el formato esperado.");
  const money=(name,max=MAX_MONEY)=>{
    const n=Number(raw[name]);
    if(!Number.isSafeInteger(n)||n<0||n>max)throw new SuggestionError(400,"Revisa los valores enteros del presupuesto (máximo $10.000.000.000.000).");
    return n;
  };
  const amount=money("amount");
  if(amount===0)throw new SuggestionError(400,"El valor de la compra debe ser mayor que cero.");
  if(!categories.has(raw.category))throw new SuggestionError(400,"Elige una categoría válida.");
  return {
    category:raw.category,
    amount,
    available:money("available"),
    essentialsBudget:money("essentialsBudget"),
    savingsTarget:money("savingsTarget"),
    alreadyRecorded:raw.alreadyRecorded===true
  };
}

function extractText(payload){
  const parts=[];
  for(const item of payload.output||[]){
    if(item.type!=="message")continue;
    for(const content of item.content||[])if(content.type==="output_text"&&content.text)parts.push(content.text);
  }
  return parts.join("\n").trim();
}

export function createSuggestionService({apiKey,model="gpt-6-luna",fetchImpl=globalThis.fetch}={}){
  return async function suggest(raw){
    const data=validateSuggestionInput(raw);
    if(!apiKey){
      const money=value=>new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0}).format(value);
      const impact=data.alreadyRecorded?"Ese gasto ya está incluido en tu presupuesto.":"Si haces esta compra, tu saldo libre bajaría de "+money(data.available)+" a "+money(Math.max(0,data.available-data.amount))+".";
      const food=data.category==="Comida rápida"?"Para otra ocasión, compara con una opción casera sencilla que se ajuste a tus preferencias.":"Compara con una alternativa que cubra la misma necesidad por un menor costo.";
      const priority=data.available<data.amount?"Tu saldo libre no alcanza para esta compra; prioriza tus cuentas esenciales y el ahorro planeado.":"Revisa si este gasto sigue siendo conveniente después de separar tus prioridades.";
      return impact+" "+food+" "+priority;
    }
    const input={
      expenseCategory:data.category,
      expenseAmount:data.amount,
      availableBudget:data.available,
      essentialBudget:data.essentialsBudget,
      plannedMonthlySavings:data.savingsTarget,
      purchaseAlreadyRecorded:data.alreadyRecorded
    };
    const response=await fetchImpl("https://api.openai.com/v1/responses",{
      method:"POST",
      headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},
      body:JSON.stringify({
        model,
        store:false,
        max_output_tokens:400,
        instructions:"Eres el copiloto de gastos de Plata Clara en Colombia. Responde en español claro y amable, máximo 110 palabras, sin juzgar. Usa la categoría y montos dados para explicar el impacto en el presupuesto (no vuelvas a descontar un gasto ya registrado). Ofrece dos alternativas concretas: una más económica y, si aplica, una opción de comida casera variada y razonable; presenta los precios como estimaciones, nunca como hechos del mercado. No diagnostiques ni prometas beneficios de salud. No recomiendes inversiones específicas, rendimientos ni productos como confiables. Si hay tensión presupuestaria, prioriza cuentas esenciales y el ahorro planeado. No solicites datos personales, bancarios ni credenciales.",
        input:JSON.stringify(input)
      }),
      signal:AbortSignal.timeout(20000)
    });
    if(!response.ok){
      if(response.status===429)throw new SuggestionError(429,"La API está ocupada o alcanzó su límite. Espera un momento y vuelve a intentar.");
      throw new SuggestionError(502,"ChatGPT no pudo responder ahora. Intenta de nuevo más tarde.");
    }
    const payload=await response.json();
    const text=extractText(payload);
    if(!text)throw new SuggestionError(502,"ChatGPT devolvió una respuesta vacía. Intenta de nuevo.");
    return text.slice(0,1800);
  };
}
