import { createFileRoute } from "@tanstack/react-router";
import { getConfiguredGeminiApiKeys, RetryableGeminiKeyError, withGeminiKeyRotation } from "@/lib/gemini-key-rotation";

type Q = {sourceNumber:number;unit:number;level:"easy"|"medium"|"hard";lesson:string;text:string;options:string[];answer:number;diagrams:[]};
const REVIEW_SCHEMA = {
  type:"object",
  properties:{issues:{type:"array",items:{type:"object",properties:{
    n:{type:"integer"},options:{type:"array",items:{type:"string"},minItems:4,maxItems:4},answer:{type:"integer"},reason:{type:"string"}
  },required:["n","options","answer","reason"]}}},
  required:["issues"]
};
async function reviewAnswers(questions:Q[]) {
  const keys=getConfiguredGeminiApiKeys(process.env);
  if(!keys.length)throw new Error("Gemini API keys unavailable");
  const model=(process.env["GEMINI_MODEL"]||process.env["AI_CHAT_MODEL"]||"gemini-flash-latest").trim();
  const compact=questions.map(q=>({n:q.sourceNumber,u:q.unit,l:q.level,q:q.text,o:q.options,markedAnswer:q.answer}));
  const prompt=[
    "أنت مراجع رياضيات خبير للصف الثالث الإعدادي المصري.",
    "راجع كل سؤال من الأسئلة الـ599 في JSON بصورة مستقلة. لا تعتمد على markedAnswer؛ حل المسألة بنفسك أولًا.",
    "أرجع فقط الأسئلة التي إجاباتها المحددة خطأ أو التي لا تحتوي على اختيار صحيح.",
    "إذا كان الاختيار الصحيح موجودًا، أعد الاختيارات نفسها وحدد فهرس الاختيار الصحيح من 0 إلى 3.",
    "إذا لم يوجد اختيار صحيح، استبدل اختيارًا واحدًا خاطئًا فقط بالقيمة الصحيحة الدقيقة، ثم أعد الاختيارات الأربعة والفهرس الصحيح.",
    "لا تغير نص السؤال أو تصنيفه. راعِ المجال والجذور والمقامات والافتراضات الرياضية المعتادة.",
    "إذا كان السؤال ملتبسًا ولا يمكن حسمه، أدرجه في issues مع سبب الالتباس وأبقِ الاختيارات كما هي.",
    "JSON فقط: {issues:[{n,options:[أربعة اختيارات],answer:0,reason:سبب مختصر}]}. أعد {issues:[]} إذا كانت الإجابات كلها صحيحة.",
    JSON.stringify(compact)
  ].join("\n");
  const raw=await withGeminiKeyRotation(keys,async key=>{
    const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent",{
      method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{responseMimeType:"application/json",responseJsonSchema:REVIEW_SCHEMA,maxOutputTokens:12000,thinkingConfig:{thinkingLevel:"LOW"}}}),
      signal:AbortSignal.timeout(180000)
    });
    const body=await response.text();
    if(!response.ok){
      if([401,403,429,500,502,503,504].includes(response.status))throw new RetryableGeminiKeyError("Gemini review failed: "+response.status);
      throw new Error("Gemini review failed: "+response.status+" "+body.slice(0,200));
    }
    const p=JSON.parse(body),c=p?.candidates?.[0];
    if(c?.finishReason==="MAX_TOKENS")throw new Error("Gemini review exceeded output limit.");
    const t=(c?.content?.parts??[]).filter((x:any)=>x?.thought!==true&&typeof x?.text==="string").map((x:any)=>x.text).join("\n");
    if(!t)throw new Error("Gemini review returned an empty response.");
    return t;
  });
  const a=raw.indexOf("{"),b=raw.lastIndexOf("}");
  if(a<0||b<=a)throw new Error("Invalid Gemini review JSON.");
  const result=JSON.parse(raw.slice(a,b+1));
  if(!Array.isArray(result.issues))throw new Error("Incomplete Gemini review result.");
  return result.issues as {n:number;options:string[];answer:number;reason:string}[];
}
export const Route=createFileRoute("/api/import-questions-599")({
  server:{handlers:{GET:async({request})=>{
    const token=new URL(request.url).searchParams.get("token")??"";
    try{const {verifyToken}=await import("@/lib/teacher-auth.server");verifyToken(token,process.env["TEACHER_TOKEN_SECRET"]);}catch{return new Response("Unauthorized",{status:401});}
    const {QUESTIONS}=await import("@/lib/teacher-questions-599.server");
    if(QUESTIONS.length!==599)return Response.json({error:"Expected 599 questions."},{status:500});
    const issues=await reviewAnswers(QUESTIONS);
    const byNumber=new Map(QUESTIONS.map(q=>[q.sourceNumber,{...q,options:[...q.options]}]));
    for(const issue of issues){
      const q=byNumber.get(issue.n);
      if(!q||!Array.isArray(issue.options)||issue.options.length!==4||issue.options.some(x=>typeof x!=="string"||!x.trim())||!Number.isInteger(issue.answer)||issue.answer<0||issue.answer>3)
        throw new Error("Invalid correction for source question "+issue.n);
      q.options=issue.options;q.answer=issue.answer;
    }
    const rows=QUESTIONS.map(orig=>{const q=byNumber.get(orig.sourceNumber)!;return {unit:q.unit,level:q.level,lesson:q.lesson,text:q.text,options:q.options,answer:q.answer,diagrams:[]};});
    const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
    const {data:saved,error}=await supabaseAdmin.from("teacher_questions").insert(rows).select("id");
    if(error||!saved||saved.length!==599){console.error("Bulk import failed",error?.message,saved?.length);return Response.json({error:"Bulk insert was not confirmed.",inserted:saved?.length??0},{status:500});}
    const ids=saved.map(r=>r.id);
    const {data:readBack,error:readError}=await supabaseAdmin.from("teacher_questions").select("id,unit,level,lesson,text,options,answer,diagrams").in("id",ids);
    if(readError||!readBack||readBack.length!==599)return Response.json({error:"Read-back verification failed.",inserted:saved.length,verified:readBack?.length??0},{status:500});
    const grouped:Record<string,number>={};
    for(const row of readBack){const k=row.unit+"/"+row.level;grouped[k]=(grouped[k]??0)+1;}
    const malformed=readBack.filter(row=>!row.text||!Array.isArray(row.options)||row.options.length!==4||row.answer<0||row.answer>3||!row.lesson);
    if(malformed.length)return Response.json({error:"Saved rows failed shape validation.",malformed:malformed.length},{status:500});
    return Response.json({inserted:saved.length,verified:readBack.length,allQuestionsReadable:true,grouped,corrections:issues.map(x=>({question:x.n,correctChoice:x.answer,options:x.options,reason:x.reason})),duplicatesPreserved:saved.length===599});
  }}}
});
