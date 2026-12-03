import { CreateMLCEngine } from "https://esm.run/@mlc-ai/web-llm";

const MODEL_ID = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
const $ = (id) => document.getElementById(id);
const messagesEl = $("messages"), promptEl = $("prompt"), sendBtn = $("send");
const statusEl = $("engineStatus"), loadBtn = $("loadModel");
const fileInput = $("fileInput"), fileChips = $("fileChips");
let engine = null, loadingPromise = null, uploadedFiles = [], history = [], busy = false;

function addMessage(role, text) {
  $("welcome")?.remove();
  const row = document.createElement("div");
  row.className = `message ${role}`;
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "assistant" ? "✦" : "You";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  row.append(avatar, bubble);
  messagesEl.append(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return bubble;
}
async function ensureModel() {
  if (engine) return engine;
  if (loadingPromise) return loadingPromise;
  if (!("gpu" in navigator)) throw new Error("WebGPU isn't supported in this browser. Try a recent Chrome or Edge browser on a compatible device.");
  loadingPromise = (async () => {
    statusEl.textContent = "Downloading AI model…";
    loadBtn.disabled = true; loadBtn.textContent = "Loading…";
    try {
      engine = await CreateMLCEngine(MODEL_ID, { initProgressCallback: r => {
        const pct = Math.round((r.progress || 0) * 100);
        statusEl.textContent = r.text || `Loading model ${pct}%`;
        loadBtn.textContent = `${pct}%`;
      }});
      statusEl.textContent = "AI ready";
      document.querySelector(".dot")?.classList.add("ready");
      loadBtn.textContent = "AI ready";
      return engine;
    } catch (e) {
      engine = null; statusEl.textContent = "Could not load AI"; loadBtn.textContent = "Retry loading";
      throw new Error(`Couldn't load the AI model: ${e.message || e}`);
    } finally { loadingPromise = null; loadBtn.disabled = false; }
  })();
  return loadingPromise;
}
async function searchWikipedia(query) {
  const api = "https://en.wikipedia.org/w/api.php";
  const sr = await fetch(`${api}?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*&srlimit=4`);
  if (!sr.ok) throw new Error("Wikipedia search failed");
  const hits = (await sr.json()).query?.search || [];
  if (!hits.length) return [];
  const ids = hits.map(x => x.pageid).join("|");
  const pr = await fetch(`${api}?action=query&pageids=${ids}&prop=extracts&explaintext=1&exintro=1&format=json&origin=*`);
  if (!pr.ok) throw new Error("Wikipedia page lookup failed");
  const pages = (await pr.json()).query?.pages || {};
  return hits.map(h => ({ title: h.title, url: `https://en.wikipedia.org/?curid=${h.pageid}`, text: (pages[h.pageid]?.extract || h.snippet || "").slice(0, 3000) }));
}
async function readFile(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (file.size > 8 * 1024 * 1024) throw new Error("File is over the 8 MB limit.");
  if (["txt","md","csv","json"].includes(ext)) return file.text();
  if (ext === "pdf") {
    const pdfjs = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs";
    const pdf = await pdfjs.getDocument({data: await file.arrayBuffer()}).promise;
    let out = "";
    for (let i=1; i<=Math.min(pdf.numPages,30); i++) {
      const page = await pdf.getPage(i), content = await page.getTextContent();
      out += content.items.map(x => x.str).join(" ") + "\n";
    }
    return out;
  }
  if (ext === "docx") {
    const mammoth = await import("https://cdn.jsdelivr.net/npm/mammoth@1.8.0/+esm");
    return (await mammoth.extractRawText({arrayBuffer: await file.arrayBuffer()})).value;
  }
  throw new Error("Supported files: TXT, MD, CSV, JSON, PDF and DOCX.");
}
function renderChips() {
  fileChips.replaceChildren();
  uploadedFiles.forEach((f,i) => {
    const chip = document.createElement("span"); chip.className="file-chip"; chip.textContent=f.name;
    const b=document.createElement("button"); b.className="chip-remove"; b.type="button"; b.setAttribute("aria-label",`Remove ${f.name}`); b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; b.onclick=()=>{uploadedFiles.splice(i,1);renderChips();};
    chip.append(b); fileChips.append(chip);
  });
}
fileInput.addEventListener("change", async () => {
  for (const f of fileInput.files) {
    try { uploadedFiles.push({name:f.name,text:(await readFile(f)).slice(0,14000)}); }
    catch(e) { addMessage("assistant",`Couldn't read ${f.name}: ${e.message}`); }
  }
  renderChips(); fileInput.value="";
});
async function sendMessage() {
  const q=promptEl.value.trim(); if(!q||busy)return;
  busy=true; sendBtn.disabled=true; promptEl.value=""; addMessage("user",q);
  const bubble=addMessage("assistant","Preparing NERIAI…");
  try {
    const model=await ensureModel();
    let sources=[], webText="";
    if($("webToggle").checked) {
      bubble.textContent="Looking up Wikipedia sources…";
      try {
        sources=await searchWikipedia(q);
        webText=sources.map((s,i)=>`[${i+1}] ${s.title}\n${s.text}\n${s.url}`).join("\n\n");
      } catch(e) { webText=`Web lookup failed (${e.message}). Be transparent about this.`; }
    }
    const files=uploadedFiles.map(f=>`FILE: ${f.name}\n${f.text}`).join("\n\n");
    const system="You are NERIAI, a helpful general-purpose AI assistant. Answer varied questions naturally; do not use fixed canned replies. Help with explanations, writing, ideas, and code. Use provided uploaded file text when relevant. Use web lookup excerpts when available and cite them as [1], [2]. The web lookup in this app searches Wikipedia only, not the entire internet. Do not invent facts or pretend to have read material that was not provided. Be honest about uncertainty.";
    const content=[webText?`WIKIPEDIA RESULTS:\n${webText}`:"",files?`UPLOADED FILES:\n${files}`:"",`USER QUESTION:\n${q}`].filter(Boolean).join("\n\n");
    bubble.textContent="Thinking…";
    const result=await model.chat.completions.create({messages:[{role:"system",content:system},...history.slice(-8),{role:"user",content}],temperature:.7,max_tokens:650});
    const answer=result.choices?.[0]?.message?.content?.trim()||"I couldn't generate an answer. Try asking another way.";
    bubble.textContent=answer;
    if(sources.length) {
      const ol=document.createElement("ol");ol.className="source-list";
      sources.forEach((s,i)=>{const li=document.createElement("li"),a=document.createElement("a");a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=`[${i+1}] ${s.title}`;li.append(a);ol.append(li);});
      bubble.append(ol);
    }
    history.push({role:"user",content:q},{role:"assistant",content:answer});history=history.slice(-16);
  } catch(e) { bubble.textContent=e.message||"Something went wrong.";bubble.classList.add("error"); }
  finally {busy=false;sendBtn.disabled=false;promptEl.focus();messagesEl.scrollTop=messagesEl.scrollHeight;}
}
sendBtn.addEventListener("click",sendMessage);
promptEl.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();}});
loadBtn.addEventListener("click",async()=>{try{await ensureModel();addMessage("assistant","NERIAI is ready. Ask me anything.");}catch(e){addMessage("assistant",e.message);}});
$("newChat").addEventListener("click",()=>{history=[];uploadedFiles=[];renderChips();messagesEl.replaceChildren();const w=document.createElement("div");w.className="welcome";w.id="welcome";w.innerHTML='<div class="welcome-icon">✦</div><h1>What can I help with?</h1><p>Ask a question, attach a document, or turn on web lookup.</p>';messagesEl.append(w);});
document.querySelectorAll(".suggestion").forEach(b=>b.addEventListener("click",()=>{promptEl.value=b.textContent;sendMessage();}));
